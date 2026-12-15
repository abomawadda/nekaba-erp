-- 246: إشعارات مخصّصة حسب اهتمام العضو — جمهور «شريحة» يُحسب على الخادم لحظة الإرسال
alter table core.ntf_batches add column if not exists segment text;
alter table core.ntf_batches drop constraint if exists ntf_batches_audience_check;
alter table core.ntf_batches add constraint ntf_batches_audience_check check (audience in ('all','persons','segment'));

create or replace function api.ntf_segments() returns table(key text, label text, hint text)
language sql immutable set search_path = core, public, pg_temp as $$
  values ('school','أولياء أمور طلاب المدارس','له ابن في رياض الأطفال حتى الثانوي، أو حجز كتباً من قبل'),
         ('uni','أولياء أمور طلاب الجامعات','له ابن في المرحلة الجامعية'),
         ('parents','من لهم أبناء','له ابن/ابنة مسجّل في ملفه'),
         ('trips','المشاركون في الرحلات والأنشطة','حجز نشاطاً (غير الكتب) خلال آخر سنتين'),
         ('women','العضوات','الأعضاء الإناث'),
         ('men','الأعضاء الذكور','الأعضاء الذكور'),
         ('eligible','المستحقون للدعم اليوم','حالته اليوم تستحق دعم النقابة'),
         ('retired','أصحاب المعاش','غير مستحق للدعم اليوم (معاش/غيره)')
$$;

create or replace function api.ntf_segment_persons(p_key text) returns uuid[]
language sql stable set search_path = core, public, pg_temp as $$
  select coalesce(array_agg(distinct p.id), '{}') from core.persons p
  where exists (select 1 from core.users u where u.person_id = p.id and u.active)
    and case p_key
      when 'school' then exists (select 1 from core.family_members f where f.person_id = p.id and f.active and f.edu_stage in ('رياض أطفال','ابتدائي','إعدادي','ثانوي'))
                      or exists (select 1 from activities.bookings k join activities.activities a on a.id = k.activity_id
                                 where k.person_id = p.id and a.title like 'مبادرة الكتب%' and k.status <> 'ملغى')
      when 'uni' then exists (select 1 from core.family_members f where f.person_id = p.id and f.active and f.edu_stage = 'جامعي')
      when 'parents' then exists (select 1 from core.family_members f where f.person_id = p.id and f.active and f.relation in ('ابن','ابنة'))
      when 'trips' then exists (select 1 from activities.bookings k join activities.activities a on a.id = k.activity_id
                                where k.person_id = p.id and a.title not like 'مبادرة الكتب%' and k.status <> 'ملغى' and k.created_at > now() - interval '2 years')
      when 'women' then p.gender = 'أنثى'
      when 'men' then p.gender = 'ذكر'
      when 'eligible' then core.is_union_beneficiary(p.id, current_date)
      when 'retired' then not core.is_union_beneficiary(p.id, current_date)
      else false end
$$;

create or replace function api.ntf_batch_item(b core.ntf_batches) returns jsonb
language sql stable set search_path = core, public, pg_temp as $$
  select jsonb_build_object('id', b.id, 'kind', b.kind, 'title', b.title, 'body', b.body, 'link', b.link,
    'audience', b.audience, 'active', b.active, 'at', b.created_at, 'updatedAt', b.updated_at,
    'segment', (select s.label from api.ntf_segments() s where s.key = b.segment),
    'by', (select coalesce(p.full_name, u.username) from core.users u left join core.persons p on p.id = u.person_id where u.id = b.created_by),
    'total', case when b.audience = 'all' then (select count(*) from core.users u where u.active and u.person_id is not null) else b.sent_count end,
    'read', case when b.audience = 'all'
                 then (select count(*) from core.users u where u.active and u.person_id is not null and u.notif_seen_at >= b.created_at)
                 else (select count(*) from core.notifications n where n.batch_id = b.id and n.read_at is not null) end,
    'names', case when b.audience = 'persons' then (select coalesce(jsonb_agg(p.full_name order by p.full_name), '[]') from (select full_name from core.persons where id = any(b.persons) limit 6) p) end)
$$;

select core.patch_function('api.handle_ntf_admin(text,jsonb,uuid)'::regprocedure,
  $a$    if v_aud not in ('all','persons') then return api.err('الجمهور غير معروف.'); end if;$a$,
  $a$    if v_aud not in ('all','persons','segment') then return api.err('الجمهور غير معروف.'); end if;
    if v_aud = 'segment' then
      if not exists (select 1 from api.ntf_segments() s where s.key = r->>'segment') then return api.err('الشريحة غير معروفة.'); end if;
      v_ps := api.ntf_segment_persons(r->>'segment');
      if coalesce(array_length(v_ps, 1), 0) = 0 then return api.err('لا يوجد أعضاء في هذه الشريحة حالياً.'); end if;
    end if;$a$);
select core.patch_function('api.handle_ntf_admin(text,jsonb,uuid)'::regprocedure,
  $a$if p_action = 'NTF_ADM_HIDE' then$a$,
  $a$if p_action = 'NTF_ADM_SEGMENTS' then
    return api.ok(jsonb_build_object('items', (select coalesce(jsonb_agg(jsonb_build_object('key', s.key, 'label', s.label, 'hint', s.hint,
      'count', coalesce(array_length(api.ntf_segment_persons(s.key), 1), 0))), '[]') from api.ntf_segments() s)));
  end if;
  if p_action = 'NTF_ADM_HIDE' then$a$);
select core.patch_function('api.handle_ntf_admin(text,jsonb,uuid)'::regprocedure,
  $a$returning id into v_id;$a$,
  $a$returning id into v_id;
    if v_aud = 'segment' then update core.ntf_batches set segment = r->>'segment' where id = v_id; end if;$a$);

revoke all on all functions in schema api from public, anon, authenticated;

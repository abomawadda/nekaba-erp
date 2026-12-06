-- الأولوية 5 (مراجعة 6 ديسمبر): إشعارات الاعتماد وقائمة مراجعة المعاش
-- (1) العضو يصله إشعار عند البت في طلب تعديل بياناته (أو بيانات أسرته) وعند اعتماد/رفض صورته — مشغّلات على الجداول نفسها،
--     فلا يتأثر أي معالج، وتعمل لأي مسار يغيّر الحالة.
-- (2) مهام الموظفين: صور بانتظار الاعتماد، وأعضاء بلغوا/يقتربون من سن المعاش (90 يوماً).
-- (3) قائمة مراجعة المعاش: بدل التحويل الجماعي، المسؤول يراجع كل عضو: «إحالة للمعاش» (حركة بتاريخ المعاش القانوني)
--     أو «تأجيل» بسبب حتى تاريخ (مثلاً مد خدمة بقرار)؛ كل ذلك مسجّل. RETIRE_SYNC الجماعي يبقى للمدير كما هو.

create table if not exists core.retire_holds (
  person_id uuid primary key references core.persons(id),
  until_date date not null,
  reason text not null,
  created_by text, created_at timestamptz not null default now()
);
alter table core.retire_holds enable row level security;

-- ───── (1) الإشعارات ─────
create or replace function core.trg_notify_change_request()
returns trigger language plpgsql
set search_path to 'core', 'public' as $$
begin
  if old.status = 'معلّق' and new.status in ('معتمد','مرفوض') then
    perform core.notify(new.person_id, 'طلب تعديل',
      case when new.status = 'معتمد' then '✅ اعتُمد طلب تعديل ' else '❌ رُفض طلب تعديل ' end
        || case when new.entity = 'family' then 'بيانات فرد من الأسرة' else 'بياناتك' end,
      coalesce(new.new_value, '') || case when new.decision_note is not null then ' — ' || new.decision_note else '' end,
      '#/me');
  end if;
  return new;
end $$;
drop trigger if exists notify_decision on core.change_requests;
create trigger notify_decision after update of status on core.change_requests
  for each row execute function core.trg_notify_change_request();

create or replace function core.trg_notify_photo()
returns trigger language plpgsql
set search_path to 'core', 'public' as $$
begin
  if old.status = 'معلّق' and new.status in ('معتمدة','مرفوضة') then
    perform core.notify(new.person_id, 'الصورة الشخصية',
      case when new.status = 'معتمدة' then '✅ اعتُمدت صورتك الشخصية' else '❌ رُفضت صورتك الشخصية' end,
      case when new.status = 'معتمدة' then 'تظهر الآن في ملفك وعلى بطاقة العضوية.' else coalesce(new.note, '') || ' — ارفع صورة أخرى من «ملفي».' end,
      '#/me');
  end if;
  return new;
end $$;
drop trigger if exists notify_decision on core.person_photos;
create trigger notify_decision after update of status on core.person_photos
  for each row execute function core.trg_notify_photo();

-- ───── (3) قائمة المعاش ─────
create or replace function core.retire_queue(p_days int default 90)
returns jsonb language sql stable
set search_path to 'core', 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'job_id', job_id, 'full_name', full_name, 'workplace', workplace,
      'state', st, 'birth_date', birth_date, 'ret_date', rd, 'due', rd <= current_date,
      'hold_until', h.until_date, 'hold_reason', h.reason) order by rd, job_id), '[]')
  from (select p.id, p.job_id, p.full_name, p.birth_date, core.state_at(p.id, 'workplace') workplace,
          coalesce(p.retirement_date, core.legal_retirement_date(p.birth_date, p.national_id)) rd,
          core.state_at(p.id, 'member_state') st
        from core.persons p) x
  left join core.retire_holds h on h.person_id = x.id and h.until_date >= current_date
  where rd <= current_date + p_days and st in ('نشط','موقوف','إجازة بدون أجر');
$$;

-- handle_profile_admin مكتوبة كاملة (قرار 8 ديسمبر: لا تعديل جراحي)
create or replace function api.handle_profile_admin(p_action text, p jsonb, uid uuid)
returns jsonb language plpgsql security definer
set search_path = core, public, extensions, pg_temp as $$
declare info jsonb; v_id uuid; v_rd date; v_st text; r record;
begin
  if p_action = 'PADM_COMPLETENESS' then
    if not core.can(uid, 'profile.view') then return api.err('غير مسموح.'); end if;
    return api.ok((
      with c as (
        select pc.id, pc.job_id, pc.full_name, pc.workplace, pc.member_state, core.profile_completeness(pc.id) cp
        from core.person_current pc
        where coalesce(api.t(p,'workplace'), pc.workplace) is not distinct from pc.workplace
          and coalesce(pc.member_state,'') not in ('متوفى','انتهاء')),
      m as (select c.id, x->>'field' f, x->>'label' l from c, jsonb_array_elements(c.cp->'missing') x)
      select jsonb_build_object(
        'total', (select count(*) from c),
        'avg', (select round(avg((cp->>'pct')::int)) from c),
        'bands', (select jsonb_build_object(
            'full', count(*) filter (where (cp->>'pct')::int = 100),
            'high', count(*) filter (where (cp->>'pct')::int between 75 and 99),
            'mid',  count(*) filter (where (cp->>'pct')::int between 50 and 74),
            'low',  count(*) filter (where (cp->>'pct')::int < 50)) from c),
        'fields', coalesce((select jsonb_agg(jsonb_build_object('field', f, 'label', l, 'missing', n) order by n desc)
            from (select f, l, count(*) n from m group by f, l) z), '[]'),
        'workplaces', coalesce((select jsonb_agg(jsonb_build_object('workplace', w, 'count', n, 'avg', a) order by a)
            from (select coalesce(workplace,'—') w, count(*) n, round(avg((cp->>'pct')::int)) a from c group by 1) z), '[]'),
        'lowest', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'job_id', job_id, 'full_name', full_name, 'workplace', workplace,
            'pct', (cp->>'pct')::int, 'missing', (select string_agg(x->>'label', '، ') from jsonb_array_elements(cp->'missing') x)) order by (cp->>'pct')::int, job_id)
            from (select * from c order by (cp->>'pct')::int, job_id limit 300) z), '[]'))));

  elsif p_action = 'PADM_NID_ISSUES' then
    if not core.can(uid, 'profile.view') then return api.err('غير مسموح.'); end if;
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(r order by r->>'kind', r->>'job_id') from (
      select jsonb_build_object('kind', 'member', 'id', x.id, 'person_id', x.id, 'job_id', x.job_id, 'full_name', x.full_name,
        'national_id', x.national_id, 'birth_date', x.birth_date, 'gender', x.gender,
        'nid_birth', i->>'birthDate', 'nid_gender', i->>'gender', 'valid', (i->>'valid')::boolean, 'error', i->>'error') r
      from core.persons x, lateral core.natid_info(x.national_id) i
      where x.national_id is not null and (not (i->>'valid')::boolean
        or x.birth_date is distinct from (i->>'birthDate')::date or x.gender is distinct from i->>'gender')
      union all
      select jsonb_build_object('kind', 'family', 'id', f.id, 'person_id', x.id, 'job_id', x.job_id,
        'full_name', f.full_name || ' (' || f.relation || ' ' || x.full_name || ')',
        'national_id', f.national_id, 'birth_date', f.birth_date, 'gender', f.gender,
        'nid_birth', i->>'birthDate', 'nid_gender', i->>'gender', 'valid', (i->>'valid')::boolean, 'error', i->>'error')
      from core.family_members f join core.persons x on x.id = f.person_id, lateral core.natid_info(f.national_id) i
      where f.active and f.national_id is not null and (not (i->>'valid')::boolean
        or f.birth_date is distinct from (i->>'birthDate')::date or f.gender is distinct from i->>'gender')
    ) q), '[]')));

  elsif p_action = 'PADM_NID_FIX' then   -- {kind, id, reason}
    if not core.can(uid, 'profile.edit') then return api.err('غير مسموح.'); end if;
    if api.t(p,'reason') is null then return api.err('السبب مطلوب.'); end if;
    perform set_config('erp.reason', api.t(p,'reason'), true);
    v_id := (p->>'id')::uuid;
    if p->>'kind' = 'family' then
      select core.natid_info(national_id) into info from core.family_members where id = v_id;
    else
      select core.natid_info(national_id) into info from core.persons where id = v_id;
    end if;
    if info is null or not (info->>'valid')::boolean then return api.err('الرقم القومي غير صالح — صحّحه من ملف العضو أولاً.'); end if;
    if p->>'kind' = 'family' then
      update core.family_members set birth_date = (info->>'birthDate')::date, gender = info->>'gender' where id = v_id;
    else
      update core.persons set birth_date = (info->>'birthDate')::date, gender = info->>'gender' where id = v_id;
    end if;
    return api.ok();

  elsif p_action = 'PADM_RETIRE_QUEUE' then   -- {days?}
    if not core.can(uid, 'profile.movement') then return api.err('غير مسموح.'); end if;
    return api.ok(jsonb_build_object('items', core.retire_queue(least(greatest(coalesce((p->>'days')::int, 90), 0), 365))));

  elsif p_action = 'PADM_RETIRE_ONE' then   -- {personId} ⇒ حركة «إحالة للمعاش» بتاريخ المعاش القانوني
    if not core.can(uid, 'profile.movement') then return api.err('غير مسموح.'); end if;
    v_id := (p->>'personId')::uuid;
    select coalesce(retirement_date, core.legal_retirement_date(birth_date, national_id)) into v_rd from core.persons where id = v_id;
    if v_rd is null then return api.err('لا يوجد تاريخ ميلاد/رقم قومي لحساب تاريخ المعاش.'); end if;
    if v_rd > current_date then return api.err('لم يبلغ سن المعاش بعد (' || v_rd || ').'); end if;
    v_st := core.state_at(v_id, 'member_state');
    if v_st not in ('نشط','موقوف','إجازة بدون أجر') then return api.err('حالته الحالية «' || coalesce(v_st,'—') || '».'); end if;
    insert into core.person_movements(person_id, kind, field, from_value, to_value, effective_date, notes, created_by)
    values (v_id, 'إحالة للمعاش', 'member_state', v_st, 'معاش', v_rd, 'إحالة بعد مراجعة قائمة المعاش (قانون 148 لسنة 2019)', uid::text);
    delete from core.retire_holds where person_id = v_id;
    for r in select id from core.users where person_id = v_id loop perform api.sync_member_role(r.id, v_id); end loop;
    return api.ok();

  elsif p_action = 'PADM_RETIRE_HOLD' then   -- {personId, until, reason} ⇒ تأجيل (مد خدمة/قرار)؛ until فارغ = إلغاء التأجيل
    if not core.can(uid, 'profile.movement') then return api.err('غير مسموح.'); end if;
    v_id := (p->>'personId')::uuid;
    if api.t(p,'until') is null then
      delete from core.retire_holds where person_id = v_id; return api.ok();
    end if;
    if length(coalesce(api.t(p,'reason'),'')) < 5 then return api.err('اكتب سبب التأجيل (رقم القرار مثلاً).'); end if;
    if (api.t(p,'until'))::date <= current_date then return api.err('تاريخ التأجيل لازم يكون في المستقبل.'); end if;
    insert into core.retire_holds(person_id, until_date, reason, created_by) values (v_id, (api.t(p,'until'))::date, api.t(p,'reason'), uid::text)
    on conflict (person_id) do update set until_date = excluded.until_date, reason = excluded.reason, created_by = excluded.created_by, created_at = now();
    insert into audit.log(at, actor, entity, entity_id, action, before, after, reason)
    values (now(), uid::text, 'core.retire_holds', v_id::text, 'RETIRE_HOLD', null, jsonb_build_object('until', api.t(p,'until')), api.t(p,'reason'));
    return api.ok();
  end if;
  return api.err('عملية غير معروفة.');
end $$;

-- ───── (2) مهام الموظفين ─────
do $$
begin
  if position('صور شخصية بانتظار الاعتماد' in pg_get_functiondef('api.staff_tasks(uuid)'::regprocedure)) = 0 then
    perform core.patch_function('api.staff_tasks(uuid)'::regprocedure,
      $a$'link','#/requests') where core.can(uid,'profile.change.approve')$a$,
      $b$'link','#/requests') where core.can(uid,'profile.change.approve')
    union all select jsonb_build_object('title','صور شخصية بانتظار الاعتماد','count',(select count(*) from core.person_photos where status = 'معلّقة'),'link','#/requests') where core.can(uid,'profile.change.approve')
    union all select jsonb_build_object('title','👴 أعضاء بلغوا سن المعاش وحالتهم نشط','count',(select count(*) from jsonb_array_elements(core.retire_queue(0)) x where x->>'hold_until' is null),'link','#/profadmin/retire','level','warn') where core.can(uid,'profile.movement')$b$);
  end if;
end $$;

revoke all on all functions in schema core, api from public, anon, authenticated;
revoke all on core.retire_holds from public, anon, authenticated;

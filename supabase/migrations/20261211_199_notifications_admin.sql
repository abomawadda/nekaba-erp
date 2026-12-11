-- 199 — إدارة الإشعارات: إرسال إشعار/إعلان من الإدارة (للكل أو لأعضاء محددين) + تعديله وإخفاؤه + نسبة القراءة
-- الصلاحية: news.manage (نفس مسئول الأخبار). الإرسال الفوري (Push) يتم تلقائياً عبر trigger push_enqueue الموجود.
-- طُبّقت على أجزاء: 199a جداول/أعمدة · 199b دوال · 199c ربط NTF_ADM_ وتصفية المخفي في api.notifications

-- ═══ 199a ═══
alter table core.notifications add column if not exists batch_id uuid;
alter table core.notifications add column if not exists hidden boolean not null default false;
create index if not exists notifications_batch_idx on core.notifications(batch_id) where batch_id is not null;
create table if not exists core.ntf_batches (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'إعلان',
  title text not null,
  body text,
  link text,
  audience text not null default 'all' check (audience in ('all','persons')),
  persons uuid[] not null default '{}',
  sent_count int not null default 0,
  active boolean not null default true,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);

-- ═══ 199b ═══
create or replace function api.ntf_batch_item(b core.ntf_batches) returns jsonb
language sql stable set search_path to 'core','public','pg_temp' as $$
  select jsonb_build_object('id', b.id, 'kind', b.kind, 'title', b.title, 'body', b.body, 'link', b.link,
    'audience', b.audience, 'active', b.active, 'at', b.created_at, 'updatedAt', b.updated_at,
    'by', (select coalesce(p.full_name, u.username) from core.users u left join core.persons p on p.id = u.person_id where u.id = b.created_by),
    'total', case when b.audience = 'all' then (select count(*) from core.users u where u.active and u.person_id is not null) else b.sent_count end,
    'read', case when b.audience = 'all'
                 then (select count(*) from core.users u where u.active and u.person_id is not null and u.notif_seen_at >= b.created_at)
                 else (select count(*) from core.notifications n where n.batch_id = b.id and n.read_at is not null) end,
    'names', case when b.audience = 'persons' then (select coalesce(jsonb_agg(p.full_name order by p.full_name), '[]') from (select full_name from core.persons where id = any(b.persons) limit 6) p) end)
$$;

create or replace function api.handle_ntf_admin(p_action text, p jsonb, uid uuid) returns jsonb
language plpgsql set search_path to 'core','public','extensions','pg_temp' as $$
declare r jsonb := coalesce(p->'ntf', p); v_id uuid; v_b core.ntf_batches; v_kind text; v_title text; v_body text; v_link text; v_aud text; v_ps uuid[]; v_n int;
begin
  if not core.can(uid, 'news.manage') then return api.err('غير مسموح.'); end if;
  if p_action = 'NTF_ADM_LIST' then
    return api.ok(jsonb_build_object(
      'items', coalesce((select jsonb_agg(api.ntf_batch_item(b) order by b.created_at desc) from (select * from core.ntf_batches order by created_at desc limit 100) b), '[]'),
      'members', (select count(*) from core.users u where u.active and u.person_id is not null),
      'pushSubs', (select count(distinct person_id) from core.push_subs)));
  end if;
  if p_action = 'NTF_ADM_SAVE' then
    v_kind := coalesce(api.t(r, 'kind'), 'إعلان');
    if v_kind not in ('إعلان','تنبيه','تذكير','تهنئة','عاجل','منحة','رحلة') then return api.err('نوع الإشعار غير معروف.'); end if;
    v_title := api.t(r, 'title'); v_body := api.t(r, 'body'); v_link := api.t(r, 'link');
    if v_title is null then return api.err('عنوان الإشعار مطلوب.'); end if;
    if length(v_title) > 120 then return api.err('العنوان طويل (120 حرفاً كحد أقصى).'); end if;
    if length(coalesce(v_body, '')) > 500 then return api.err('النص طويل (500 حرف كحد أقصى).'); end if;
    if v_link is not null and v_link !~ '^#/[A-Za-z0-9/_-]*$' then return api.err('الرابط لازم يكون صفحة داخل المنصة (يبدأ بـ #/).'); end if;
    if nullif(r->>'id', '') is not null then   -- تعديل: يتغير النص في المنصة (الإشعار الفوري المرسل لا يُسترجع)
      v_id := (r->>'id')::uuid;
      update core.ntf_batches set kind = v_kind, title = v_title, body = v_body, link = v_link, updated_at = now() where id = v_id returning * into v_b;
      if v_b.id is null then return api.err('الإشعار غير موجود.'); end if;
      update core.notifications set kind = v_kind, title = v_title, body = v_body, link = coalesce(v_link, '#/notifications') where batch_id = v_id;
      return api.ok(jsonb_build_object('item', api.ntf_batch_item(v_b)));
    end if;
    v_aud := coalesce(api.t(r, 'audience'), 'all');
    if v_aud not in ('all','persons') then return api.err('الجمهور غير معروف.'); end if;
    if v_aud = 'persons' then
      select coalesce(array_agg(distinct x.id), '{}') into v_ps
      from core.persons x where x.id::text in (select jsonb_array_elements_text(coalesce(r->'persons', '[]')));
      if coalesce(array_length(v_ps, 1), 0) = 0 then return api.err('اختار عضو واحد على الأقل.'); end if;
      if array_length(v_ps, 1) > 500 then return api.err('الحد الأقصى 500 عضو في المرة.'); end if;
    end if;
    insert into core.ntf_batches(kind, title, body, link, audience, persons, created_by)
    values (v_kind, v_title, v_body, v_link, v_aud, coalesce(v_ps, '{}'), uid) returning id into v_id;
    if v_aud = 'all' then
      insert into core.notifications(person_id, kind, title, body, link, batch_id) values (null, v_kind, v_title, v_body, coalesce(v_link, '#/notifications'), v_id);
      v_n := 1;
    else
      insert into core.notifications(person_id, kind, title, body, link, batch_id)
      select x, v_kind, v_title, v_body, coalesce(v_link, '#/notifications'), v_id from unnest(v_ps) x;
      get diagnostics v_n = row_count;
    end if;
    update core.ntf_batches set sent_count = v_n where id = v_id returning * into v_b;
    return api.ok(jsonb_build_object('item', api.ntf_batch_item(v_b)));
  end if;
  if p_action = 'NTF_ADM_HIDE' then   -- إخفاء/إظهار (قابل للتراجع، بلا حذف)
    update core.ntf_batches set active = coalesce((p->>'show')::boolean, false), updated_at = now() where id = (p->>'id')::uuid returning * into v_b;
    if v_b.id is null then return api.err('الإشعار غير موجود.'); end if;
    update core.notifications set hidden = not v_b.active where batch_id = v_b.id;
    return api.ok(jsonb_build_object('item', api.ntf_batch_item(v_b)));
  end if;
  return api.err('عملية غير معروفة: ' || p_action);
end $$;

-- ═══ 199c ═══
select core.patch_function('api.handle_notifications(text,jsonb,uuid,uuid)'::regprocedure,
  $a$begin
  if p_action = 'NTF_LIST' then$a$,
  $a$begin
  if p_action like 'NTF\_ADM\_%' then return api.handle_ntf_admin(p_action, p, uid); end if;
  if p_action = 'NTF_LIST' then$a$);
select core.patch_function('api.notifications(uuid,uuid)'::regprocedure,
  $a$where (person_id = pid and pid is not null) or (person_id is null and created_at > now() - interval '60 days')$a$,
  $a$where not hidden and ((person_id = pid and pid is not null) or (person_id is null and created_at > now() - interval '60 days'))$a$);
-- (تعديل عدّاد غير المقروء في patch واحد صالح بمفرده)
select core.patch_function('api.notifications(uuid,uuid)'::regprocedure,
  $a$where (n.person_id = pid and pid is not null and n.read_at is null)
               or (n.person_id is null and n.created_at > greatest(coalesce(u.notif_seen_at, '-infinity'), now() - interval '60 days'))),$a$,
  $a$where not n.hidden and ((n.person_id = pid and pid is not null and n.read_at is null)
               or (n.person_id is null and n.created_at > greatest(coalesce(u.notif_seen_at, '-infinity'), now() - interval '60 days')))),$a$);

-- 199d
revoke all on all functions in schema api from public, anon, authenticated;

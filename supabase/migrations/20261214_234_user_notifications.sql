-- 234: إشعارات لحسابات الإدارة غير المربوطة بعضو (user_id) — كانت الإشعارات تُربط بـ person_id فقط فلا تصل لحساب admin.
alter table core.notifications add column if not exists user_id uuid references core.users(id) on delete cascade;
create index if not exists notifications_user_id_idx on core.notifications (user_id) where user_id is not null;

-- إشعار لمستخدم: عبر ملف العضو إن وُجد، وإلا عبر الحساب نفسه
create or replace function core.notify_user(p_uid uuid, p_kind text, p_title text, p_body text, p_link text default null) returns void
language sql set search_path to 'core','public','pg_temp' as $$
  insert into core.notifications(person_id, user_id, kind, title, body, link)
  select u.person_id, case when u.person_id is null then u.id end, p_kind, p_title, p_body, p_link
  from core.users u where u.id = p_uid and u.active $$;

-- القراءة: البث العام (person_id و user_id فارغان) + الخاص بالعضو + الخاص بالحساب
select core.patch_function('api.notifications(uuid,uuid)'::regprocedure,
  $a$where not hidden and ((person_id = pid and pid is not null) or (person_id is null and created_at > now() - interval '60 days'))$a$,
  $b$where not hidden and ((person_id = pid and pid is not null) or user_id = uid or (person_id is null and user_id is null and created_at > now() - interval '60 days'))$b$);
select core.patch_function('api.notifications(uuid,uuid)'::regprocedure,
  $a$'unread', case when n.person_id is null then$a$,
  $b$'unread', case when n.person_id is null and n.user_id is null then$b$);
select core.patch_function('api.notifications(uuid,uuid)'::regprocedure,
  $a$((n.person_id = pid and pid is not null and n.read_at is null)
               or (n.person_id is null and n.created_at$a$,
  $b$((n.person_id = pid and pid is not null and n.read_at is null) or (n.user_id = uid and n.read_at is null)
               or (n.person_id is null and n.user_id is null and n.created_at$b$);
select core.patch_function('api.notifications_read(uuid,uuid)'::regprocedure,
  $a$update core.notifications set read_at = now() where person_id = pid and read_at is null;$a$,
  $b$update core.notifications set read_at = now() where (person_id = pid or user_id = uid) and read_at is null;$b$);

-- تنبيهات الأمان للمدير: تشمل الحسابات غير المربوطة
create or replace function core.notify_admins(p_title text, p_body text, p_link text default '#/users') returns void
language sql set search_path to 'core','public' as $$
  insert into core.security_alerts(title, body) values (p_title, p_body);
  select core.notify_user(x.id, 'أمان', p_title, p_body, p_link) from (
    select distinct u.id from core.user_roles ur join core.users u on u.id = ur.user_id
    where ur.role = 'SYS_ADMIN' and u.active and (ur.expires_at is null or ur.expires_at > now())) x $$;

-- الملخص الأسبوعي: للمدير وأمين الصندوق بما فيهم غير المربوطين
select core.patch_function('core.weekly_digest(boolean)'::regprocedure,
  $a$    for r in select distinct u.person_id from core.user_roles ur join core.users u on u.id = ur.user_id
             where u.active and u.person_id is not null and ur.role in ('SYS_ADMIN','TREASURER')$a$,
  $b$    for r in select distinct u.id from core.user_roles ur join core.users u on u.id = ur.user_id
             where u.active and ur.role in ('SYS_ADMIN','TREASURER')$b$);
select core.patch_function('core.weekly_digest(boolean)'::regprocedure,
  $a$perform core.notify(r.person_id, 'تقارير',$a$,
  $b$perform core.notify_user(r.id, 'تقارير',$b$);
revoke all on all functions in schema core from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;

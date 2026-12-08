-- 133: سجل تنبيهات الأمان (يظهر في صفحة المستخدمين؛ حساب المدير غير مربوط بعضو فلا تصله إشعارات الأعضاء)
create table if not exists core.security_alerts (id bigserial primary key, at timestamptz not null default now(), title text not null, body text, seen_by text, seen_at timestamptz);
revoke all on core.security_alerts from public, anon, authenticated;
create or replace function core.notify_admins(p_title text, p_body text, p_link text default '#/users') returns void
language sql set search_path to 'core','public' as $$
  insert into core.security_alerts(title, body) values (p_title, p_body);
  insert into core.notifications(person_id, kind, title, body, link)
  select distinct u.person_id, 'أمان', p_title, p_body, p_link from core.user_roles ur join core.users u on u.id = ur.user_id
  where ur.role = 'SYS_ADMIN' and u.active and u.person_id is not null and (ur.expires_at is null or ur.expires_at > now()) $$;
revoke all on function core.notify_admins(text,text,text) from public, anon, authenticated;

select core.patch_function('api.handle_system(text,jsonb,uuid)'::regprocedure,
  $a$'lastReview', (select$a$,
  $b$'alerts', coalesce((select jsonb_agg(x) from (select id, at, title, body, seen_at is not null seen from core.security_alerts order by id desc limit 20) x), '[]'), 'lastReview', (select$b$);
select core.patch_function('api.handle_system(text,jsonb,uuid)'::regprocedure,
  $a$  elsif p_action = 'SYS_REVIEW_DONE' then$a$,
  $b$  elsif p_action = 'SYS_ALERTS_SEEN' then
    if not core.can(uid,'users.manage') then return api.err('غير مسموح.'); end if;
    update core.security_alerts set seen_by = v_user, seen_at = now() where seen_at is null;
    return api.ok('{}'::jsonb);
  elsif p_action = 'SYS_REVIEW_DONE' then$b$);
revoke all on all functions in schema api from public, anon, authenticated;

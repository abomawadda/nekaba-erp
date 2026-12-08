-- 132: المستخدمون والصلاحيات — المرحلة د: ملف المستخدم، المراجعة الدورية، تنبيهات المدير
create table if not exists core.access_reviews (id bigserial primary key, at timestamptz not null default now(), by_user text, note text);
revoke all on core.access_reviews from public, anon, authenticated;

-- تنبيه لمديري المنظومة (إشعار داخل المنظومة لكل مدير مربوط بعضو)
create or replace function core.notify_admins(p_title text, p_body text, p_link text default '#/users') returns void
language sql set search_path to 'core','public' as $$
  insert into core.notifications(person_id, kind, title, body, link)
  select distinct u.person_id, 'أمان', p_title, p_body, p_link from core.user_roles ur join core.users u on u.id = ur.user_id
  where ur.role = 'SYS_ADMIN' and u.active and u.person_id is not null and (ur.expires_at is null or ur.expires_at > now()) $$;

-- (1) إسناد دور 🔐 (دائم أو مؤقت) ⇒ تنبيه
create or replace function core.trg_role_alert() returns trigger language plpgsql set search_path to 'core','public' as $$
begin
  if exists (select 1 from core.roles where code = new.role and mfa_required) then
    perform core.notify_admins('🔐 إسناد دور مالي/إداري',
      format('أُسند دور «%s» للمستخدم %s%s بواسطة %s.', (select name from core.roles where code = new.role),
        coalesce((select username from core.users where id = new.user_id), '؟'),
        case when new.expires_at is not null then ' حتى ' || to_char(new.expires_at at time zone 'Africa/Cairo', 'YYYY-MM-DD') else '' end,
        coalesce(new.granted_by, 'النظام')));
  end if;
  return new;
end $$;
drop trigger if exists role_alert on core.user_roles;
create trigger role_alert after insert on core.user_roles for each row execute function core.trg_role_alert();

-- (2) دخول من جهاز جديد لصاحب دور 🔐 ⇒ تنبيه
create or replace function core.trg_login_alert() returns trigger language plpgsql set search_path to 'core','public' as $$
begin
  if new.ok and new.new_device and exists (select 1 from core.user_roles ur join core.roles r on r.code = ur.role and r.mfa_required where ur.user_id = new.user_id) then
    perform core.notify_admins('📱 دخول من جهاز جديد', format('دخل المستخدم %s من جهاز جديد (%s).', new.account, left(coalesce(new.device, '—'), 80)));
  end if;
  return new;
end $$;
drop trigger if exists login_alert on core.login_log;
create trigger login_alert after insert on core.login_log for each row execute function core.trg_login_alert();
revoke all on function core.notify_admins(text,text,text), core.trg_role_alert(), core.trg_login_alert() from public, anon, authenticated;

-- SYS_USERS: تاريخ آخر مراجعة للصلاحيات
select core.patch_function('api.handle_system(text,jsonb,uuid)'::regprocedure,
  $a$      'me', uid));$a$,
  $b$      'me', uid, 'lastReview', (select jsonb_build_object('at', at, 'by', by_user) from core.access_reviews order by at desc limit 1)));$b$);

-- SYS_USER_DETAIL: ملف المستخدم / SYS_REVIEW_DONE: تسجيل مراجعة دورية
select core.patch_function('api.handle_system(text,jsonb,uuid)'::regprocedure,
  $a$  elsif p_action = 'SYS_ROLE_DELETE' then$a$,
  $b$  elsif p_action = 'SYS_USER_DETAIL' then
    if not core.can(uid,'users.manage') then return api.err('غير مسموح.'); end if;
    declare v_u core.users := (select u from core.users u where username = lower(api.t(p,'username')));
    begin
      if v_u.id is null then return api.err('المستخدم غير موجود.'); end if;
      return api.ok(jsonb_build_object(
        'grants', coalesce((select jsonb_agg(jsonb_build_object('role', ur.role, 'name', r.name, 'by', ur.granted_by, 'at', ur.granted_at, 'until', ur.expires_at, 'note', ur.note,
                    'live', ur.expires_at is null or ur.expires_at > now()) order by ur.granted_at desc)
                  from core.user_roles ur join core.roles r on r.code = ur.role where ur.user_id = v_u.id and ur.role not in ('MEMBER','NON_MEMBER')), '[]'),
        'logins', coalesce((select jsonb_agg(x) from (select at, ok, note, ip, left(device, 90) device, new_device from core.login_log where user_id = v_u.id order by at desc limit 10) x), '[]'),
        'actions', coalesce((select jsonb_agg(x) from (select at, action, entity, reason from audit.log where actor = v_u.username order by id desc limit 25) x), '[]'),
        'actionsCount', (select count(*) from audit.log where actor = v_u.username and at > now() - interval '90 days'),
        'effective', api.perms(v_u.id),
        'totp', v_u.totp_enabled, 'mfaNeeded', core.mfa_needed(v_u.id), 'mfaOk', core.mfa_ok(v_u.id)));
    end;
  elsif p_action = 'SYS_REVIEW_DONE' then
    if not core.can(uid,'users.manage') then return api.err('غير مسموح.'); end if;
    insert into core.access_reviews(by_user, note) values (v_user, api.t(p,'note'));
    return api.ok('{}'::jsonb);
  elsif p_action = 'SYS_ROLE_DELETE' then$b$);
revoke all on all functions in schema api from public, anon, authenticated;

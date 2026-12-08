-- 131: المستخدمون والصلاحيات — المرحلة ج: أدوار مؤقتة وبدلاء + تنبيه تعارض الصلاحيات
alter table core.user_roles add column if not exists expires_at timestamptz;
alter table core.user_roles add column if not exists note text;
alter table core.user_roles add column if not exists acting_for uuid references core.users(id) on delete set null;

-- الدور المنتهي لا يمنح شيئاً
create or replace function core.is_admin(p_user uuid) returns boolean language sql stable
set search_path to 'core','public','extensions','pg_temp' as $function$
  select exists (select 1 from core.user_roles ur join core.users u on u.id = ur.user_id and u.active
                 where ur.user_id = p_user and ur.role = 'SYS_ADMIN' and (ur.expires_at is null or ur.expires_at > now()))
     and core.mfa_ok(p_user)
$function$;
create or replace function core.can(p_user uuid, p_perm text, p_amount numeric default null::numeric) returns boolean language sql stable
set search_path to 'core','public','extensions','pg_temp' as $function$
  select core.is_admin(p_user) or exists (
    select 1 from core.user_roles ur
    join core.users u on u.id = ur.user_id and u.active
    join core.roles r on r.code = ur.role
    join core.role_permissions rp on rp.role = ur.role and rp.permission = p_perm
    where ur.user_id = p_user
      and (ur.expires_at is null or ur.expires_at > now())
      and (not r.mfa_required or core.mfa_ok(p_user))
      and (p_amount is null or rp.max_amount is null or p_amount <= rp.max_amount))
$function$;
create or replace function core.mfa_needed(p_user uuid) returns boolean language sql stable set search_path to 'core','public' as $$
  select exists (select 1 from core.user_roles ur join core.roles r on r.code = ur.role and r.mfa_required
                 where ur.user_id = p_user and (ur.expires_at is null or ur.expires_at > now()))
     and not coalesce((select totp_enabled from core.users where id = p_user), false) $$;
revoke all on function core.mfa_needed(uuid) from public, anon, authenticated;

-- SYS_USER_SAVE يدير الأدوار الدائمة فقط ولا يمس المؤقتة
select core.patch_function('api.handle_system(text,jsonb,uuid)'::regprocedure,
  $a$       or exists (select 1 from core.user_roles where user_id = v_id and role not in ('MEMBER','NON_MEMBER') and role <> all(coalesce(v_roles,'{}'))) then$a$,
  $b$       or exists (select 1 from core.user_roles where user_id = v_id and expires_at is null and role not in ('MEMBER','NON_MEMBER') and role <> all(coalesce(v_roles,'{}'))) then$b$);
select core.patch_function('api.handle_system(text,jsonb,uuid)'::regprocedure,
  $a$    delete from core.user_roles where user_id = v_id and role not in ('MEMBER','NON_MEMBER') and role <> all(coalesce(v_roles,'{}'));$a$,
  $b$    delete from core.user_roles where user_id = v_id and expires_at is null and role not in ('MEMBER','NON_MEMBER') and role <> all(coalesce(v_roles,'{}'));$b$);
-- القائمة: الأدوار الدائمة كما هي + المؤقتة السارية منفصلة
select core.patch_function('api.handle_system(text,jsonb,uuid)'::regprocedure,
  $a$'roles', coalesce((select jsonb_agg(ur.role order by ur.role) from core.user_roles ur where ur.user_id = u.id and ur.role not in ('MEMBER','NON_MEMBER')), '[]'))$a$,
  $b$'roles', coalesce((select jsonb_agg(ur.role order by ur.role) from core.user_roles ur where ur.user_id = u.id and ur.expires_at is null and ur.role not in ('MEMBER','NON_MEMBER')), '[]'),
          'temp', coalesce((select jsonb_agg(jsonb_build_object('role', ur.role, 'until', ur.expires_at, 'note', ur.note, 'for', (select username from core.users f where f.id = ur.acting_for)) order by ur.expires_at)
                   from core.user_roles ur where ur.user_id = u.id and ur.expires_at > now()), '[]'))$b$);

-- SYS_ROLE_TEMP: إسناد دور مؤقت (تكليف أو بديل عن مستخدم في إجازة) / SYS_ROLE_TEMP_END: إنهاؤه مبكراً
select core.patch_function('api.handle_system(text,jsonb,uuid)'::regprocedure,
  $a$  elsif p_action = 'SYS_ROLE_DELETE' then$a$,
  $b$  elsif p_action = 'SYS_ROLE_TEMP' then
    if not core.can(uid,'users.manage') then return api.err('غير مسموح.'); end if;
    declare v_u uuid := (select id from core.users where username = lower(api.t(p,'username')) and active);
            v_f uuid := (select id from core.users where username = lower(api.t(p,'actingFor')));
            v_until timestamptz := ((api.t(p,'until'))::date + 1)::timestamp at time zone 'Africa/Cairo';
    begin
      if v_u is null then return api.err('المستخدم غير موجود أو موقوف.'); end if;
      if not exists (select 1 from core.roles where code = api.t(p,'role') and kind in ('staff','admin')) then return api.err('دور غير صالح.'); end if;
      if api.t(p,'role') = 'SYS_ADMIN' then return api.err('دور مدير المنظومة لا يُسند مؤقتاً.'); end if;
      if v_until is null or v_until <= now() or v_until > now() + interval '366 days' then return api.err('تاريخ الانتهاء: من الغد وحتى سنة.'); end if;
      if api.t(p,'actingFor') is not null and v_f is null then return api.err('المستخدم الأصلي غير موجود.'); end if;
      if v_f = v_u then return api.err('لا يكون المستخدم بديلاً عن نفسه.'); end if;
      if exists (select 1 from core.user_roles where user_id = v_u and role = api.t(p,'role') and expires_at is null) then return api.err('الدور مسند له بشكل دائم.'); end if;
      insert into core.user_roles(user_id, role, granted_by, expires_at, note, acting_for)
      values (v_u, api.t(p,'role'), v_user, v_until, api.t(p,'note'), v_f)
      on conflict (user_id, role) do update set expires_at = excluded.expires_at, note = excluded.note, acting_for = excluded.acting_for, granted_by = excluded.granted_by, granted_at = now();
      return api.ok(jsonb_build_object('until', v_until));
    end;
  elsif p_action = 'SYS_ROLE_TEMP_END' then
    if not core.can(uid,'users.manage') then return api.err('غير مسموح.'); end if;
    delete from core.user_roles where user_id = (select id from core.users where username = lower(api.t(p,'username'))) and role = api.t(p,'role') and expires_at is not null;
    update core.users set session_ver = session_ver + 1 where username = lower(api.t(p,'username'));
    return api.ok('{}'::jsonb);
  elsif p_action = 'SYS_ROLE_DELETE' then$b$);

-- قائمة الصلاحيات للواجهة تطابق core.can (تستبعد المنتهي، وأدوار 🔐 المعطّلة)
create or replace function api.perms(p_user uuid) returns jsonb language sql stable
set search_path to 'core','public','extensions','pg_temp' as $function$
  with live as (select ur.role from core.user_roles ur join core.roles r on r.code = ur.role
                where ur.user_id = p_user and (ur.expires_at is null or ur.expires_at > now()) and (not r.mfa_required or core.mfa_ok(p_user)))
  select jsonb_build_object(
    'roles', coalesce((select jsonb_agg(role) from live), '[]'),
    'perms', case when core.is_admin(p_user)
      then coalesce((select jsonb_object_agg(code, null) from core.permissions), '{}')
      else coalesce((select jsonb_object_agg(permission, mx) from (
             select rp.permission, case when bool_or(rp.max_amount is null) then null else max(rp.max_amount) end mx
             from live join core.role_permissions rp on rp.role = live.role group by rp.permission) q), '{}') end)
$function$;
revoke all on all functions in schema api from public, anon, authenticated;

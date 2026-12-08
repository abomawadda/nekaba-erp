-- 130: المستخدمون والصلاحيات — المرحلة ب (الحماية)
-- (1) إلزام التحقق بخطوتين لأصحاب أدوار mfa_required بعد مهلة حتى 15 ديسمبر 2026؛ بعدها تتعطّل صلاحيات الدور (يبقى عضواً) حتى يفعّله.
-- (2) قفل الدخول 15 دقيقة بعد 5 محاولات خاطئة خلال 15 دقيقة لنفس الحساب.
-- (3) إنهاء جلسات المستخدم عند إعادة ضبط كلمة مروره أو إيقافه أو سحب دور منه من شاشة المستخدمين.
create or replace function core.mfa_deadline() returns timestamptz language sql immutable as $$ select timestamptz '2026-12-15 00:00:00+02' $$;
create or replace function core.mfa_needed(p_user uuid) returns boolean language sql stable set search_path to 'core','public' as $$
  select exists (select 1 from core.user_roles ur join core.roles r on r.code = ur.role and r.mfa_required where ur.user_id = p_user)
     and not coalesce((select totp_enabled from core.users where id = p_user), false) $$;
create or replace function core.mfa_ok(p_user uuid) returns boolean language sql stable set search_path to 'core','public' as $$
  select now() < core.mfa_deadline() or not core.mfa_needed(p_user) $$;

create or replace function core.is_admin(p_user uuid) returns boolean language sql stable
set search_path to 'core','public','extensions','pg_temp' as $function$
  select exists (select 1 from core.user_roles ur join core.users u on u.id = ur.user_id and u.active where ur.user_id = p_user and ur.role = 'SYS_ADMIN')
     and core.mfa_ok(p_user)
$function$;
create or replace function core.can(p_user uuid, p_perm text, p_amount numeric default null::numeric) returns boolean language sql stable
set search_path to 'core','public','extensions','pg_temp' as $function$
  select core.is_admin(p_user) or (exists (
    select 1 from core.user_roles ur
    join core.users u on u.id = ur.user_id and u.active
    join core.role_permissions rp on rp.role = ur.role and rp.permission = p_perm
    where ur.user_id = p_user
      and (p_amount is null or rp.max_amount is null or p_amount <= rp.max_amount))
    and core.mfa_ok(p_user))
$function$;

-- القفل بعد المحاولات الخاطئة
select core.patch_function('api.login_admin(jsonb)'::regprocedure,
  $a$  select * into u from core.users where lower(username) = lower(api.t(p,'username'));
$a$,
  $b$  select * into u from core.users where lower(username) = lower(api.t(p,'username'));
  if (select count(*) from core.login_log l where l.account = lower(api.t(p,'username')) and not l.ok and l.at > now() - interval '15 minutes'
        and l.at > coalesce((select max(at) from core.login_log k where k.account = lower(api.t(p,'username')) and k.ok), '-infinity')) >= 5 then
    return api.err('تم إيقاف الدخول مؤقتاً بعد 5 محاولات خاطئة — حاول بعد 15 دقيقة.');
  end if;
$b$);
-- مؤشر الإلزام في استجابة الدخول
select core.patch_function('api.login_admin(jsonb)'::regprocedure,
  $a$'need2faSetup', not u.totp_enabled and (core.is_admin(u.id) or core.can(u.id,'users.manage') or core.can(u.id,'finance.journal') or core.can(u.id,'treasury.cheque.issue'))$a$,
  $b$'need2faSetup', core.mfa_needed(u.id), 'mfaDeadline', core.mfa_deadline(), 'mfaBlocked', not core.mfa_ok(u.id)$b$);

-- إنهاء الجلسات عند تغيير المدير لكلمة المرور أو الإيقاف أو سحب دور
select core.patch_function('api.handle_system(text,jsonb,uuid)'::regprocedure,
  $a$    delete from core.user_roles where user_id = v_id and role not in ('MEMBER','NON_MEMBER') and role <> all(coalesce(v_roles,'{}'));$a$,
  $b$    if p ? 'password' or not coalesce((p->>'active')::boolean, true)
       or exists (select 1 from core.user_roles where user_id = v_id and role not in ('MEMBER','NON_MEMBER') and role <> all(coalesce(v_roles,'{}'))) then
      update core.users set session_ver = session_ver + 1 where id = v_id;
    end if;
    delete from core.user_roles where user_id = v_id and role not in ('MEMBER','NON_MEMBER') and role <> all(coalesce(v_roles,'{}'));$b$);
-- عرض حالة التحقق في قائمة المستخدمين
select core.patch_function('api.handle_system(text,jsonb,uuid)'::regprocedure,
  $a$'active', u.active, 'must_change', u.must_change,$a$,
  $b$'active', u.active, 'must_change', u.must_change, 'totp', u.totp_enabled, 'mfa_needed', core.mfa_needed(u.id),$b$);
revoke all on all functions in schema api from public, anon, authenticated;

-- 130b: الصلاحيات المعطّلة تخص أدوار 🔐 فقط (صلاحيات العضوية والأدوار الأخرى تبقى)
create or replace function core.can(p_user uuid, p_perm text, p_amount numeric default null::numeric) returns boolean language sql stable
set search_path to 'core','public','extensions','pg_temp' as $function$
  select core.is_admin(p_user) or exists (
    select 1 from core.user_roles ur
    join core.users u on u.id = ur.user_id and u.active
    join core.roles r on r.code = ur.role
    join core.role_permissions rp on rp.role = ur.role and rp.permission = p_perm
    where ur.user_id = p_user
      and (not r.mfa_required or core.mfa_ok(p_user))
      and (p_amount is null or rp.max_amount is null or p_amount <= rp.max_amount))
$function$;
-- «مطلوب لحسابك» في شاشة الأمان = يملك دوراً 🔐
select core.patch_function('api.handle_security(text,jsonb,uuid)'::regprocedure,
  $a$'recommended', core.is_admin(uid) or core.can(uid,'users.manage') or core.can(uid,'finance.journal') or core.can(uid,'treasury.cheque.issue'),$a$,
  $b$'recommended', exists (select 1 from core.user_roles ur join core.roles r on r.code = ur.role and r.mfa_required where ur.user_id = uid),$b$);
revoke all on all functions in schema api from public, anon, authenticated;
revoke all on function core.mfa_deadline(), core.mfa_needed(uuid), core.mfa_ok(uuid) from public, anon, authenticated;

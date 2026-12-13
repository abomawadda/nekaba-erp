-- 218: أدوات مدير المنظومة للحسابات + مدّ مهلة التحقق بخطوتين أسبوعاً (قرار المستخدم 13-12-2026)
--  • SEC_2FA_SETUP متاح لكل من يملك دوراً يتطلب التحقق بخطوتين (كان لحسابات اسم المستخدم فقط ⇒ أمين الصندوق الداخل برقمه لم يكن يستطيع التفعيل)
--  • SEC_2FA_ADMIN_SETUP / SEC_2FA_ADMIN_ENABLE: المدير يعرض رمز QR لمستخدم آخر ويؤكد بالرمز من موبايله (ربط حضوري)
--  • SEC_2FA_RESET يقبل userId، وقائمة التحقق تشمل كل أصحاب الأدوار الإدارية
--  • SYS_USER_RESET: كلمة مرور مؤقتة جديدة يولّدها الخادم + فك القفل + إغلاق الجلسات
--  • SYS_USER_DELETE: حذف حساب إداري (أو أرشفته إن كان له أثر مرتبط)

create or replace function core.mfa_deadline() returns timestamptz language sql immutable
  set search_path to 'core','public','extensions','pg_temp' as $f$ select timestamptz '2026-12-22 00:00:00+02' $f$;

-- (1) السماح بالإعداد الذاتي لأصحاب أدوار 🔐 حتى لو دخلوا بالرقم الوظيفي
select core.patch_function('api.handle_security(text,jsonb,uuid)',
$a$    if u.username is null then return api.err('متاح لحسابات الإدارة فقط.'); end if;
    sec := core.b32_encode(extensions.gen_random_bytes(20));$a$,
$b$    if u.username is null and not exists (select 1 from core.user_roles ur join core.roles r on r.code = ur.role and r.kind in ('staff','admin') where ur.user_id = uid) then
      return api.err('متاح لحسابات الإدارة فقط.'); end if;
    sec := core.b32_encode(extensions.gen_random_bytes(20));$b$);
select core.patch_function('api.handle_security(text,jsonb,uuid)',
$a$'otpauth://totp/' || replace('نقابتي', ' ', '%20') || ':' || u.username || '?secret='$a$,
$b$'otpauth://totp/' || replace('نقابتي', ' ', '%20') || ':' || coalesce(u.username, (select job_id from core.persons where id = u.person_id), 'user') || '?secret='$b$);

-- (2) قائمة التحقق بخطوتين: كل أصحاب الأدوار الإدارية (بالاسم أو بالرقم الوظيفي)
select core.patch_function('api.handle_security(text,jsonb,uuid)',
$a$      'users2fa', case when core.can(uid,'users.manage') then coalesce((select jsonb_agg(jsonb_build_object('username', username, 'totp', totp_enabled, 'last', last_login) order by username)
          from core.users where username is not null and active), '[]') end));$a$,
$b$      'users2fa', case when core.can(uid,'users.manage') then coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'username', coalesce(x.username, pp.job_id), 'name', pp.full_name,
            'totp', x.totp_enabled, 'last', x.last_login, 'need', core.mfa_needed(x.id)) order by x.username nulls last, pp.full_name)
          from core.users x left join core.persons pp on pp.id = x.person_id
          where x.active and (x.username is not null or exists (select 1 from core.user_roles ur join core.roles r on r.code = ur.role and r.kind in ('staff','admin')
                                                                where ur.user_id = x.id and (ur.expires_at is null or ur.expires_at > now())))), '[]') end));$b$);

-- (3) إعادة الضبط بالمعرّف + الربط الحضوري بواسطة المدير
select core.patch_function('api.handle_security(text,jsonb,uuid)',
$a$  elsif p_action = 'SEC_2FA_RESET' then
    if not core.can(uid,'users.manage') then return api.err('غير مسموح.'); end if;
    update core.users set totp_enabled = false, totp_secret = null, totp_pending = null, session_ver = session_ver + 1 where lower(username) = lower(api.t(p,'username'));$a$,
$b$  elsif p_action in ('SEC_2FA_ADMIN_SETUP','SEC_2FA_ADMIN_ENABLE') then
    if not core.can(uid,'users.manage') then return api.err('غير مسموح.'); end if;
    declare t core.users; lbl text;
    begin
      select * into t from core.users where id = (nullif(p->>'userId',''))::uuid;
      if t.id is null or not t.active then return api.err('المستخدم غير موجود أو موقوف.'); end if;
      lbl := coalesce(t.username, (select job_id from core.persons where id = t.person_id), 'user');
      if p_action = 'SEC_2FA_ADMIN_SETUP' then
        sec := core.b32_encode(extensions.gen_random_bytes(20));
        update core.users set totp_pending = sec where id = t.id;
        return api.ok(jsonb_build_object('secret', sec, 'label', lbl,
          'uri', 'otpauth://totp/' || replace('نقابتي', ' ', '%20') || ':' || lbl || '?secret=' || sec || '&issuer=Nekabaty&digits=6&period=30'));
      end if;
      if t.totp_pending is null then return api.err('اعرض رمز QR أولاً.'); end if;
      st := core.totp_check(t.totp_pending, p->>'code', null);
      if st is null then return api.err('الرمز غير صحيح — تأكد أن وقت موبايل المستخدم مضبوط تلقائياً.'); end if;
      update core.users set totp_secret = totp_pending, totp_pending = null, totp_enabled = true, totp_last_step = st, session_ver = session_ver + 1 where id = t.id;
      insert into core.login_log(user_id, account, kind, ok, note) values (t.id, lbl, 'staff', true, 'ربط التحقق بخطوتين حضورياً بواسطة ' || coalesce(u.username, 'المدير'));
      return api.ok();
    end;
  elsif p_action = 'SEC_2FA_RESET' then
    if not core.can(uid,'users.manage') then return api.err('غير مسموح.'); end if;
    update core.users set totp_enabled = false, totp_secret = null, totp_pending = null, session_ver = session_ver + 1
     where (p ? 'userId' and id = (nullif(p->>'userId',''))::uuid) or (not p ? 'userId' and lower(username) = lower(api.t(p,'username')));$b$);

-- (4) إعادة تعيين الحساب وحذفه
create or replace function api.sys_account(p_action text, p jsonb, uid uuid) returns jsonb
language plpgsql security definer set search_path to 'core','public','extensions','pg_temp' as $$
declare t core.users; me core.users; pw text; lbl text;
begin
  if not core.can(uid,'users.manage') then return api.err('غير مسموح.'); end if;
  select * into me from core.users where id = uid;
  select * into t from core.users where id = (nullif(p->>'userId',''))::uuid
    or (nullif(p->>'userId','') is null and username = lower(api.t(p,'username')));
  if t.id is null then return api.err('المستخدم غير موجود.'); end if;
  if t.id = uid then return api.err('لا يمكنك تنفيذ ذلك على حسابك.'); end if;
  lbl := coalesce(t.username, (select job_id from core.persons where id = t.person_id), t.id::text);
  if p_action = 'SYS_USER_RESET' then
    -- كلمة مرور مؤقتة يولّدها الخادم وتظهر للمدير مرة واحدة؛ يُلزم المستخدم بتغييرها
    pw := translate(encode(extensions.gen_random_bytes(9), 'base64'), '+/=lIO0', 'xyzkmpq');
    update core.users set password_hash = case when username is not null then extensions.crypt(pw, extensions.gen_salt('bf', 10)) else password_hash end,
      must_change = (username is not null), session_ver = session_ver + 1,
      totp_enabled = case when coalesce((p->>'reset2fa')::boolean, false) then false else totp_enabled end,
      totp_secret = case when coalesce((p->>'reset2fa')::boolean, false) then null else totp_secret end,
      totp_pending = null
    where id = t.id;
    delete from core.auth_fails where k in ('ADM:' || coalesce(t.username, ''), 'MEM:' || coalesce((select job_id from core.persons where id = t.person_id), ''));
    insert into core.login_log(user_id, account, kind, ok, note) values (t.id, lbl, 'staff', true,
      'إعادة تعيين الحساب بواسطة ' || coalesce(me.username, 'المدير') || case when coalesce((p->>'reset2fa')::boolean, false) then ' (مع التحقق بخطوتين)' else '' end);
    return api.ok(jsonb_build_object('password', case when t.username is not null then pw end, 'username', t.username));
  elsif p_action = 'SYS_USER_DELETE' then
    if t.username is null then return api.err('حساب العضو لا يُحذف من هنا — اسحب أدواره الإدارية من «تعديل».'); end if;
    if length(coalesce(api.t(p,'reason'),'')) < 5 then return api.err('اكتب سبب الحذف.'); end if;
    if exists (select 1 from core.user_roles where user_id = t.id and role = 'SYS_ADMIN')
       and (select count(distinct ur.user_id) from core.user_roles ur join core.users x on x.id = ur.user_id where ur.role = 'SYS_ADMIN' and x.active) <= 1 then
      return api.err('لا يمكن حذف آخر مدير منظومة.'); end if;
    insert into audit.log(actor, action, entity, entity_id, before, reason)
    values (coalesce(me.username, uid::text), 'DELETE', 'core.users', t.id::text,
      to_jsonb(t) - 'password_hash' - 'totp_secret' - 'totp_pending' || jsonb_build_object('roles', (select jsonb_agg(role) from core.user_roles where user_id = t.id)), api.t(p,'reason'));
    begin
      delete from core.push_subs where user_id = t.id;
      delete from core.user_roles where user_id = t.id or acting_for = t.id;
      delete from core.users where id = t.id;
      return api.ok(jsonb_build_object('deleted', true));
    exception when foreign_key_violation then
      -- له أثر مرتبط (سجل دخول/عمليات) ⇒ أرشفة: إيقاف نهائي وسحب كل الأدوار وكلمة مرور عشوائية
      update core.users set active = false, totp_enabled = false, totp_secret = null, totp_pending = null, session_ver = session_ver + 1,
        password_hash = extensions.crypt(encode(extensions.gen_random_bytes(24), 'hex'), extensions.gen_salt('bf', 10)), person_id = null
      where id = t.id;
      delete from core.user_roles where user_id = t.id;
      return api.ok(jsonb_build_object('deleted', false, 'archived', true));
    end;
  end if;
  return api.err('إجراء غير معروف.');
end $$;

select core.patch_function('api.handle_system(text,jsonb,uuid)',
$a$  elsif p_action = 'SYS_USER_SAVE' then$a$,
$b$  elsif p_action in ('SYS_USER_RESET','SYS_USER_DELETE') then
    return api.sys_account(p_action, p, uid);

  elsif p_action = 'SYS_USER_SAVE' then$b$);

revoke all on all functions in schema api from public, anon, authenticated;

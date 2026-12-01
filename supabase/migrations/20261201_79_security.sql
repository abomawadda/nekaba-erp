-- الأمان: تحقق بخطوتين (TOTP مجاني — Google Authenticator / Microsoft Authenticator / Aegis) · إبطال الجلسات · سجل الدخول وتنبيه الجهاز الجديد
alter table core.users add column if not exists session_ver int not null default 1,
  add column if not exists totp_secret text, add column if not exists totp_enabled boolean not null default false,
  add column if not exists totp_last_step bigint, add column if not exists totp_pending text;

create table if not exists core.login_log (
  id bigserial primary key, user_id uuid references core.users(id) on delete set null, account text, kind text not null,
  ok boolean not null, note text, ip text, device text, device_hash text, new_device boolean not null default false, at timestamptz not null default now());
create index if not exists login_log_user_at on core.login_log(user_id, at desc);
alter table core.login_log enable row level security;

-- Base32 (RFC 4648) ترميز وفك
create or replace function core.b32_encode(b bytea) returns text language plpgsql immutable as $f$
declare a text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; bits text := ''; o text := ''; i int;
begin
  for i in 0..length(b)-1 loop bits := bits || lpad(get_byte(b,i)::bit(8)::text, 8, '0'); end loop;
  while length(bits) % 5 <> 0 loop bits := bits || '0'; end loop;
  for i in 0..length(bits)/5-1 loop o := o || substr(a, substr(bits, i*5+1, 5)::bit(5)::int + 1, 1); end loop;
  return o;
end $f$;
create or replace function core.b32_decode(t text) returns bytea language plpgsql immutable as $f$
declare a text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; s text := upper(regexp_replace(coalesce(t,''), '[\s=]', '', 'g')); bits text := ''; o bytea := ''; i int; v int;
begin
  for i in 1..length(s) loop v := strpos(a, substr(s,i,1)) - 1; if v < 0 then return null; end if; bits := bits || v::bit(5)::text; end loop;
  for i in 0..length(bits)/8-1 loop o := o || set_byte('\x00'::bytea, 0, substr(bits, i*8+1, 8)::bit(8)::int); end loop;
  return o;
end $f$;
-- رمز TOTP (RFC 6238: SHA1، 30 ثانية، 6 أرقام)
create or replace function core.totp_code(key bytea, step bigint) returns text language plpgsql immutable set search_path = extensions, public as $f$
declare h bytea := extensions.hmac(int8send(step), key, 'sha1'); o int; v bigint;
begin
  o := get_byte(h, 19) & 15;
  v := ((get_byte(h,o) & 127)::bigint << 24) | (get_byte(h,o+1)::bigint << 16) | (get_byte(h,o+2)::bigint << 8) | get_byte(h,o+3)::bigint;
  return lpad((v % 1000000)::text, 6, '0');
end $f$;
-- يتحقق من الرمز (±30 ثانية) ويمنع إعادة استخدامه؛ يرجع الخطوة المقبولة أو null
create or replace function core.totp_check(secret text, code text, last_step bigint) returns bigint language plpgsql stable as $f$
declare k bytea := core.b32_decode(secret); st bigint := floor(extract(epoch from now()) / 30)::bigint; d int; c text := regexp_replace(coalesce(code,''), '\D', '', 'g');
begin
  if k is null or length(c) <> 6 then return null; end if;
  for d in -1..1 loop
    if core.totp_code(k, st + d) = c and (last_step is null or st + d > last_step) then return st + d; end if;
  end loop;
  return null;
end $f$;

-- الجلسة تحمل رقم إصدار؛ تغيير كلمة المرور / الإيقاف / «خروج من كل الأجهزة» يرفع الرقم فتسقط الجلسات القديمة
create or replace function api."session_user"(s jsonb) returns uuid language plpgsql set search_path = core, public, extensions, pg_temp as $f$
declare uid uuid := (s->>'uid')::uuid;
begin
  if uid is null or not exists (select 1 from core.users where id = uid and active and session_ver = coalesce((s->>'sv')::int, 1)) then return null; end if;
  perform set_config('erp.actor', uid::text, true);
  return uid;
end $f$;
select core.patch_function('api.handle_core(text,jsonb,jsonb)'::regprocedure,
  $a$if u.id is null or not u.active then return api.err('انتهت الجلسة. سجّل الدخول مرة أخرى.') || '{"expired":true}'; end if;$a$,
  $b$if u.id is null or not u.active or u.session_ver <> coalesce((s->>'sv')::int, 1) then return api.err('انتهت الجلسة. سجّل الدخول مرة أخرى.') || '{"expired":true}'; end if;$b$);
-- تغيير كلمة المرور يُسقط الجلسات الأخرى ويُصدر جلسة جديدة للجهاز الحالي
select core.patch_function('api.handle_core(text,jsonb,jsonb)'::regprocedure,
  $a$update core.users set password_hash = extensions.crypt(p->>'newPassword', extensions.gen_salt('bf', 10)), must_change = false where id = uid;
    return api.ok();$a$,
  $b$update core.users set password_hash = extensions.crypt(p->>'newPassword', extensions.gen_salt('bf', 10)), must_change = false, session_ver = session_ver + 1 where id = uid returning * into u;
    insert into core.login_log(user_id, account, kind, ok, note) values (u.id, u.username, 'staff', true, 'تغيير كلمة المرور — أُغلقت الجلسات الأخرى');
    return api.ok(jsonb_build_object('session', jsonb_build_object('uid', u.id, 'pid', u.person_id, 'kind', 'staff', 'sv', u.session_ver)));$b$);
-- إيقاف حساب أو إعادة تعيين كلمة مروره من الإدارة يُسقط جلساته
select core.patch_function('api.handle_core(text,jsonb,jsonb)'::regprocedure,
  $a$      must_change = case when p ? 'password' then true else core.users.must_change end$a$,
  $b$      must_change = case when p ? 'password' then true else core.users.must_change end,
      session_ver = core.users.session_ver + case when p ? 'password' or (p ? 'active' and not coalesce((p->>'active')::boolean, true)) then 1 else 0 end$b$);

create or replace function api.login_admin(p jsonb) returns jsonb language plpgsql set search_path = core, public, extensions, pg_temp as $f$
declare u core.users; st bigint; dh text := md5(coalesce(p->>'_ua','')); seen boolean; first boolean;
begin
  select * into u from core.users where lower(username) = lower(api.t(p,'username'));
  if u.id is null or u.password_hash is null or u.password_hash <> extensions.crypt(coalesce(p->>'password',''), u.password_hash) then
    insert into core.login_log(user_id, account, kind, ok, note, ip, device) values (u.id, lower(api.t(p,'username')), 'staff', false, 'كلمة مرور خاطئة', p->>'_ip', left(p->>'_ua', 300));
    return api.err('اسم المستخدم أو كلمة المرور غير صحيحة.');
  end if;
  if not u.active then return api.err('الحساب موقوف.'); end if;
  if u.totp_enabled then
    if nullif(p->>'otp','') is null then return jsonb_build_object('success', false, 'need2fa', true, 'message', 'أدخل رمز التحقق من تطبيق المصادقة.'); end if;
    st := core.totp_check(u.totp_secret, p->>'otp', u.totp_last_step);
    if st is null then
      insert into core.login_log(user_id, account, kind, ok, note, ip, device) values (u.id, u.username, 'staff', false, 'رمز تحقق خاطئ', p->>'_ip', left(p->>'_ua', 300));
      return jsonb_build_object('success', false, 'need2fa', true, 'message', 'رمز التحقق غير صحيح أو منتهي.');
    end if;
    update core.users set totp_last_step = st where id = u.id;
  end if;
  select exists (select 1 from core.login_log where user_id = u.id and ok and device_hash = dh), not exists (select 1 from core.login_log where user_id = u.id and ok) into seen, first;
  insert into core.login_log(user_id, account, kind, ok, note, ip, device, device_hash, new_device)
    values (u.id, u.username, 'staff', true, case when u.totp_enabled then 'دخول بخطوتين' else 'دخول' end, p->>'_ip', left(p->>'_ua', 300), dh, not seen and not first);
  update core.users set last_login = now() where id = u.id;
  return api.ok(jsonb_build_object('session', jsonb_build_object('uid', u.id, 'pid', u.person_id, 'kind', 'staff', 'sv', u.session_ver), 'mustChange', u.must_change, 'name', u.username,
    'newDevice', not seen and not first, 'need2faSetup', not u.totp_enabled and (core.is_admin(u.id) or core.can(u.id,'users.manage') or core.can(u.id,'finance.journal') or core.can(u.id,'treasury.cheque.issue'))) || api.perms(u.id));
end $f$;

-- إجراءات الأمان SEC_*
create or replace function api.handle_security(p_action text, p jsonb, uid uuid) returns jsonb language plpgsql security definer set search_path = core, public, extensions, pg_temp as $f$
declare u core.users; sec text; st bigint;
begin
  select * into u from core.users where id = uid;
  if p_action = 'SEC_STATUS' then
    return api.ok(jsonb_build_object('totp', u.totp_enabled, 'username', u.username,
      'recommended', core.is_admin(uid) or core.can(uid,'users.manage') or core.can(uid,'finance.journal') or core.can(uid,'treasury.cheque.issue'),
      'mine', coalesce((select jsonb_agg(jsonb_build_object('at', at, 'ok', ok, 'note', note, 'ip', ip, 'device', device, 'new', new_device) order by at desc)
          from (select * from core.login_log where user_id = uid order by at desc limit 30) x), '[]'),
      'all', case when core.can(uid,'users.manage') or core.can(uid,'audit.view') then coalesce((select jsonb_agg(jsonb_build_object('at', at, 'account', account, 'kind', kind, 'ok', ok, 'note', note, 'ip', ip, 'device', device, 'new', new_device) order by at desc)
          from (select * from core.login_log order by at desc limit 200) x), '[]') end,
      'users2fa', case when core.can(uid,'users.manage') then coalesce((select jsonb_agg(jsonb_build_object('username', username, 'totp', totp_enabled, 'last', last_login) order by username)
          from core.users where username is not null and active), '[]') end));
  elsif p_action = 'SEC_2FA_SETUP' then
    if u.username is null then return api.err('متاح لحسابات الإدارة فقط.'); end if;
    sec := core.b32_encode(extensions.gen_random_bytes(20));
    update core.users set totp_pending = sec where id = uid;
    return api.ok(jsonb_build_object('secret', sec, 'uri', 'otpauth://totp/' || replace('نقابتي', ' ', '%20') || ':' || u.username || '?secret=' || sec || '&issuer=' || 'Nekabaty' || '&digits=6&period=30'));
  elsif p_action = 'SEC_2FA_ENABLE' then
    if u.totp_pending is null then return api.err('ابدأ الإعداد أولاً.'); end if;
    st := core.totp_check(u.totp_pending, p->>'code', null);
    if st is null then return api.err('الرمز غير صحيح — تأكد من ضبط وقت الموبايل تلقائياً وأعد المحاولة.'); end if;
    update core.users set totp_secret = totp_pending, totp_pending = null, totp_enabled = true, totp_last_step = st, session_ver = session_ver + 1 where id = uid returning * into u;
    insert into core.login_log(user_id, account, kind, ok, note) values (uid, u.username, 'staff', true, 'تفعيل التحقق بخطوتين — أُغلقت الجلسات الأخرى');
    return api.ok(jsonb_build_object('session', jsonb_build_object('uid', u.id, 'pid', u.person_id, 'kind', 'staff', 'sv', u.session_ver)));
  elsif p_action = 'SEC_2FA_DISABLE' then
    if u.totp_enabled and core.totp_check(u.totp_secret, p->>'code', u.totp_last_step) is null then return api.err('أدخل رمزاً صحيحاً من التطبيق لإيقاف التحقق بخطوتين.'); end if;
    update core.users set totp_enabled = false, totp_secret = null, totp_pending = null where id = uid;
    insert into core.login_log(user_id, account, kind, ok, note) values (uid, u.username, 'staff', true, 'إيقاف التحقق بخطوتين');
    return api.ok();
  elsif p_action = 'SEC_2FA_RESET' then   -- مدير المستخدمين يعيد ضبط حساب فقد موبايله
    if not core.can(uid,'users.manage') then return api.err('غير مسموح.'); end if;
    update core.users set totp_enabled = false, totp_secret = null, totp_pending = null, session_ver = session_ver + 1 where lower(username) = lower(api.t(p,'username'));
    if not found then return api.err('المستخدم غير موجود.'); end if;
    insert into core.login_log(user_id, account, kind, ok, note) values (uid, lower(api.t(p,'username')), 'staff', true, 'إعادة ضبط التحقق بخطوتين بواسطة ' || u.username);
    return api.ok();
  elsif p_action = 'SEC_LOGOUT_ALL' then
    if u.username is null then return api.err('متاح لحسابات الإدارة.'); end if;
    update core.users set session_ver = session_ver + 1 where id = uid returning * into u;
    insert into core.login_log(user_id, account, kind, ok, note) values (uid, coalesce(u.username, 'عضو'), coalesce(nullif(p->>'kind',''), 'staff'), true, 'خروج من كل الأجهزة الأخرى');
    return api.ok(jsonb_build_object('session', jsonb_build_object('uid', u.id, 'pid', u.person_id, 'kind', case when u.username is null then 'member' else 'staff' end, 'sv', u.session_ver)));
  end if;
  return api.err('إجراء غير معروف.');
end $f$;

select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$or p_action like 'ELEC\_%' or p_action like 'GST\_%' then$a$, $b$or p_action like 'ELEC\_%' or p_action like 'GST\_%' or p_action like 'SEC\_%' then$b$);
select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$    elsif p_action like 'GST\_%' then return api.handle_guests$a$,
  $b$    elsif p_action like 'SEC\_%' then return api.handle_security(p_action, p, uid);
    elsif p_action like 'GST\_%' then return api.handle_guests$b$);

revoke all on all functions in schema api from public, anon, authenticated;

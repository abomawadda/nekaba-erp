-- 178: تحديد المختصين — تفعيل صلاحيات المسئول على رقمه الوظيفي بدون حساب جديد
-- • SYS_OFFICERS قائمة المختصين · SYS_OFFICER_SAVE إسناد/سحب أدوار بالرقم الوظيفي · SYS_MY_ROLES صفتي في المنظومة
-- • دخول العضو برقمه الوظيفي: لو له أدوار إدارية تُفتح له جلسة إدارة، ويُطلب رمز التحقق بخطوتين إن كان مفعّلاً
create or replace function api.sys_officers(p_action text, p jsonb, uid uuid)
returns jsonb language plpgsql set search_path to 'core','public','extensions','pg_temp' as $f$
declare v_pid uuid; v_uid uuid; v_roles text[]; v_old text[]; v_by text; v_names text;
begin
  if p_action = 'SYS_MY_ROLES' then
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object('code', r.code, 'name', r.name, 'description', r.description,
        'mfa', r.mfa_required, 'until', ur.expires_at, 'at', ur.granted_at) order by r.name)
      from core.user_roles ur join core.roles r on r.code = ur.role
      where ur.user_id = uid and r.kind in ('staff','admin') and (ur.expires_at is null or ur.expires_at > now())), '[]'),
      'totp', (select totp_enabled from core.users where id = uid), 'mfaNeeded', core.mfa_needed(uid), 'mfaOk', core.mfa_ok(uid), 'mfaDeadline', core.mfa_deadline()));
  end if;
  if not core.can(uid,'users.manage') then return api.err('غير مسموح.'); end if;
  if p_action = 'SYS_OFFICERS' then
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(x order by x->>'full_name') from (
      select jsonb_build_object('user_id', u.id, 'person_id', pe.id, 'full_name', pe.full_name, 'job_id', pe.job_id,
        'workplace', core.state_at(pe.id,'workplace'), 'username', u.username, 'active', u.active,
        'roles', (select jsonb_agg(ur.role order by ur.role) from core.user_roles ur join core.roles r on r.code = ur.role
                  where ur.user_id = u.id and r.kind in ('staff','admin') and ur.expires_at is null),
        'totp', u.totp_enabled, 'mfa_needed', core.mfa_needed(u.id), 'last_login', u.last_login) x
      from core.users u join core.persons pe on pe.id = u.person_id
      where exists (select 1 from core.user_roles ur join core.roles r on r.code = ur.role where ur.user_id = u.id and r.kind in ('staff','admin') and ur.expires_at is null)) q), '[]')));
  elsif p_action = 'SYS_OFFICER_SAVE' then
    v_pid := coalesce((select id from core.persons where id = case when p->>'personId' ~* '^[0-9a-f-]{36}$' then (p->>'personId')::uuid end), api.pid_by_job(p->>'jobId'));
    if v_pid is null then return api.err('لا يوجد عضو بهذا الرقم الوظيفي.'); end if;
    select array_agg(x) into v_roles from jsonb_array_elements_text(coalesce(p->'roles','[]')) x;
    if exists (select 1 from unnest(coalesce(v_roles,'{}')) r where not exists (select 1 from core.roles where code = r and kind in ('staff','admin'))) then
      return api.err('دور غير صالح.'); end if;
    v_by := coalesce((select coalesce(username, (select full_name from core.persons where id = person_id)) from core.users where id = uid), 'SYSTEM');
    select id into v_uid from core.users where person_id = v_pid;
    if v_uid = uid then return api.err('لا يمكنك تعديل صلاحياتك بنفسك.'); end if;
    if v_uid is null then
      if coalesce(array_length(v_roles,1),0) = 0 then return api.ok(jsonb_build_object('changed', false)); end if;
      insert into core.users(person_id, must_change) values (v_pid, false) returning id into v_uid;
      perform api.sync_member_role(v_uid, v_pid);
    end if;
    select array_agg(ur.role order by ur.role) into v_old from core.user_roles ur join core.roles r on r.code = ur.role
      where ur.user_id = v_uid and r.kind in ('staff','admin') and ur.expires_at is null;
    delete from core.user_roles ur using core.roles r where r.code = ur.role and ur.user_id = v_uid and r.kind in ('staff','admin')
      and ur.expires_at is null and ur.role <> all(coalesce(v_roles,'{}'));
    insert into core.user_roles(user_id, role, granted_by, note) select v_uid, r, v_by, api.t(p,'note') from unnest(coalesce(v_roles,'{}')) r on conflict do nothing;
    if coalesce(v_old,'{}') is distinct from coalesce((select array_agg(x order by x) from unnest(v_roles) x),'{}') then
      update core.users set session_ver = session_ver + 1 where id = v_uid;   -- يعيد الدخول لتُطبَّق الصفة الجديدة
      select string_agg(name, '، ') into v_names from core.roles where code = any(coalesce(v_roles,'{}'));
      perform core.notify(v_pid, 'system',
        case when v_names is null then 'تم سحب الصفة الإدارية من حسابك' else 'تم إسنادك صفة: ' || v_names end,
        case when v_names is null then 'لم تعد لك صلاحيات إدارية في المنظومة.'
             else 'ادخل برقمك الوظيفي كالمعتاد لتظهر لك لوحة المهام. مهم: فعّل التحقق بخطوتين من «حسابي ← الأمان» — بدونه تتوقف صلاحياتك بعد المهلة.' end,
        '#/account');
    end if;
    return api.ok(jsonb_build_object('changed', coalesce(v_old,'{}') is distinct from coalesce((select array_agg(x order by x) from unnest(v_roles) x),'{}'), 'userId', v_uid));
  end if;
  return api.err('عملية غير معروفة: ' || p_action);
end $f$;

select core.patch_function('api.handle_system(text,jsonb,uuid)'::regprocedure,
  $a$  elsif p_action = 'SYS_ROLE_SAVE' then$a$,
  $b$  elsif p_action in ('SYS_OFFICERS','SYS_OFFICER_SAVE','SYS_MY_ROLES') then
    return api.sys_officers(p_action, p, uid);

  elsif p_action = 'SYS_ROLE_SAVE' then$b$);

select core.patch_function('api.login_member(jsonb)'::regprocedure,
  $a$  perform api.sync_member_role(u.id, per.id);
  update core.users set last_login = now() where id = u.id;$a$,
  $b$  perform api.sync_member_role(u.id, per.id);
  -- مسئول مُفعَّل على رقمه الوظيفي: جلسة إدارة (+ رمز التحقق بخطوتين إن كان مفعّلاً)
  if exists (select 1 from core.user_roles ur join core.roles r on r.code = ur.role where ur.user_id = u.id and r.kind in ('staff','admin')
             and (ur.expires_at is null or ur.expires_at > now())) then
    declare st bigint;
    begin
      if u.totp_enabled then
        if nullif(p->>'otp','') is null then return jsonb_build_object('success', false, 'need2fa', true, 'message', 'أدخل رمز التحقق من تطبيق المصادقة.'); end if;
        st := core.totp_check(u.totp_secret, p->>'otp', u.totp_last_step);
        if st is null then
          insert into core.login_log(user_id, account, kind, ok, note, ip, device) values (u.id, v_job, 'staff', false, 'رمز تحقق خاطئ', p->>'_ip', left(p->>'_ua', 300));
          return jsonb_build_object('success', false, 'need2fa', true, 'message', 'رمز التحقق غير صحيح أو منتهي.');
        end if;
        update core.users set totp_last_step = st where id = u.id;
      end if;
      insert into core.login_log(user_id, account, kind, ok, note, ip, device) values (u.id, v_job, 'staff', true, case when u.totp_enabled then 'دخول مسئول بخطوتين' else 'دخول مسئول برقمه الوظيفي' end, p->>'_ip', left(p->>'_ua', 300));
      update core.users set last_login = now() where id = u.id;
      return api.ok(jsonb_build_object('session', jsonb_build_object('uid', u.id, 'pid', per.id, 'kind', 'staff', 'sv', u.session_ver), 'kind', 'staff', 'officer', true,
        'name', per.full_name, 'mustChange', false, 'need2faSetup', core.mfa_needed(u.id), 'mfaDeadline', core.mfa_deadline(), 'mfaBlocked', not core.mfa_ok(u.id)) || api.perms(u.id));
    end;
  end if;
  update core.users set last_login = now() where id = u.id;$b$);
revoke all on all functions in schema api from public, anon, authenticated;

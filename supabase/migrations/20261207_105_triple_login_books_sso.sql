-- (1) دخول العضو ثلاثي إلزامي: الرقم الوظيفي + آخر 4 من القومي + الموبايل (11 رقماً)، (القفل بعد 5 محاولات/15 دقيقة موجود في erp-api).
-- (2) BOOKS_SSO: بوابة دخول واحدة — يُصدر الخادم رمز جلسة بصيغة منظومة الكتب (HMAC بمفتاحها) دون أي تعديل على books.
--     القراءة فقط من books.config/books.records. العضو ⇒ EMPLOYEE، مدير النقابة (SYS_ADMIN) ⇒ Admin، أمين الصندوق (TREASURER) ⇒ Coordinator.

create or replace function core.norm_mobile(p text)
returns text language sql immutable as $$
  select case
    when d like '0020%' then '0' || substr(d, 5)
    when d like '20%' and length(d) = 12 then '0' || substr(d, 3)
    when d like '1%' and length(d) = 10 then '0' || d
    else d end
  from (select regexp_replace(translate(coalesce(p,''), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '\D', '', 'g') d) x;
$$;

create or replace function api.login_member(p jsonb)
returns jsonb language plpgsql
set search_path to 'core', 'public', 'extensions', 'pg_temp'
as $function$
declare v_job text := translate(coalesce(api.t(p,'jobId'),''), '٠١٢٣٤٥٦٧٨٩', '0123456789');
        v_nat text := regexp_replace(translate(coalesce(p->>'secret',''), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '\D', '', 'g');
        v_mob text := core.norm_mobile(p->>'mobile');
        per core.persons; u core.users;
        v_bad constant text := 'البيانات غير مطابقة. تأكد من الرقم الوظيفي وآخر 4 أرقام من القومي ورقم الموبايل المسجّل.';
begin
  v_job := regexp_replace(v_job, '\s', '', 'g');
  if v_job = '' or length(v_nat) <> 4 or length(v_mob) <> 11 then
    return api.err('اكتب الرقم الوظيفي وآخر 4 أرقام من القومي ورقم الموبايل (11 رقماً).');
  end if;
  select * into per from core.persons where job_id = v_job;
  if per.id is null or per.national_id is null or per.phone is null
     or right(per.national_id, 4) <> v_nat or core.norm_mobile(per.phone) <> v_mob then
    return api.err(v_bad);
  end if;
  if core.state_at(per.id,'member_state') in ('وفاة') then return api.err('هذا الحساب غير متاح.'); end if;
  insert into core.users(person_id, must_change) values (per.id, false)
    on conflict (person_id) where person_id is not null do update set last_login = now()
    returning * into u;
  if not u.active then return api.err('الحساب موقوف. كلّم المسؤول.'); end if;
  perform api.sync_member_role(u.id, per.id);
  update core.users set last_login = now() where id = u.id;
  return api.ok(jsonb_build_object('session', jsonb_build_object('uid', u.id, 'pid', per.id, 'kind', 'member'), 'name', per.full_name) || api.perms(u.id));
end $function$;

create or replace function core.b64url(b bytea)
returns text language sql immutable as $$
  select rtrim(translate(replace(encode(b, 'base64'), E'\n', ''), '+/', '-_'), '=');
$$;

-- يُصدر رمز جلسة الكتب بنفس صيغة books-api: b64url(JSON{s,exp}) . HMAC-SHA256(b64url)
create or replace function api.books_sso(p_uid uuid, p_pid uuid)
returns jsonb language plpgsql security definer
set search_path to 'core', 'public', 'extensions', 'pg_temp'
as $function$
declare v_role text; adm jsonb; emp jsonb; v_user jsonb; v_body text; v_sec text; v_job text;
        v_jt text; v_ms text; v_es text; v_cat text; v_n4 text; v_g text;
begin
  select value into v_sec from books.config where key = 'session_secret';
  if v_sec is null then return api.err('منظومة الكتب غير متاحة حالياً.'); end if;

  v_role := case when exists (select 1 from core.user_roles where user_id = p_uid and role = 'SYS_ADMIN') then 'Admin'
                 when exists (select 1 from core.user_roles where user_id = p_uid and role = 'TREASURER') then 'Coordinator' end;
  if v_role is not null then
    select data into adm from books.records where tbl = '02_Users_Roles' and data->>'Role' = v_role
      and lower(coalesce(data->>'Is_Active','')) = 'true' order by (data->>'Username' in ('admin','coord')) desc, ord limit 1;
    if adm is null then return api.err('لا يوجد حساب إدارة نشط بهذا الدور في منظومة الكتب.'); end if;
    v_user := jsonb_build_object('userType','ADMIN','userId',adm->>'User_ID','empId',coalesce(adm->>'Emp_ID',''),
      'username',adm->>'Username','fullName',adm->>'Full_Name','role',adm->>'Role','mustChangePassword',false);
  elsif p_pid is not null then
    select job_id into v_job from core.persons where id = p_pid;
    select data into emp from books.records where tbl = '03_Employees' and data->>'Emp_ID' = v_job limit 1;
    if emp is null then return api.err('رقمك الوظيفي غير مسجّل في مبادرة الكتب. راجع مسؤول المبادرة.'); end if;
    v_jt := coalesce(emp->>'Job_Title',''); v_ms := coalesce(emp->>'Member_State',''); v_es := coalesce(emp->>'Employment_Status','');
    if (v_ms || ' ' || v_es) ~ '(موقوف|وفا|متوفى)' then return api.err('حسابك في منظومة الكتب غير متاح. راجع مسؤول المبادرة.'); end if;
    v_cat := case when v_job ~ '^6\d{6}$' or v_jt = 'شركات التعهيد' then 'outsource'
                  when v_job ~ '^7\d{6}$' or v_jt = 'زائر' then 'guest'
                  when v_job ~ '^8\d{6}$' or (v_jt || v_ms || v_es) ~ '(معاش|استقال|مستقيل)' then 'retiree'
                  else 'emp' end;
    v_n4 := lpad(translate(coalesce(emp->>'National_ID_Last4',''), '٠١٢٣٤٥٦٧٨٩', '0123456789'), 4, '0');
    v_g := case when v_n4 ~ '^\d{4}$' then case when substr(v_n4,3,1)::int % 2 = 0 then 'F' else 'M' end else '' end;
    v_user := jsonb_build_object('userType','EMPLOYEE','empId',v_job,'fullName',emp->>'Full_Name','department',emp->>'Department',
      'jobTitle',emp->>'Job_Title','mobile',core.norm_mobile(emp->>'Mobile'),'category',v_cat,'memberState',v_ms,'gender',v_g,
      'installmentAllowed', case when coalesce(emp->>'Installment_Allowed','') = '' then true else lower(emp->>'Installment_Allowed') in ('true','1','yes','نعم') end,
      'maxCreditLimit', coalesce(nullif(regexp_replace(coalesce(emp->>'Max_Credit_Limit',''), '[^0-9.]', '', 'g'), '')::numeric, 0),
      'role','Employee');
  else
    return api.err('حجز الكتب متاح للأعضاء فقط.');
  end if;

  v_body := core.b64url(convert_to(jsonb_build_object('s', v_user, 'exp', floor(extract(epoch from now()))::bigint + 12 * 3600)::text, 'utf8'));
  return api.ok(jsonb_build_object('booksToken', v_body || '.' || core.b64url(extensions.hmac(convert_to(v_body,'utf8'), convert_to(v_sec,'utf8'), 'sha256')),
                                   'user', v_user));
end $function$;

do $$
begin
  if position('BOOKS_SSO' in pg_get_functiondef('api.handle_core(text,jsonb,jsonb)'::regprocedure)) = 0 then
    perform core.patch_function('api.handle_core(text,jsonb,jsonb)'::regprocedure,
      $a$if p_action = 'GET_ME' then$a$,
      $b$if p_action = 'BOOKS_SSO' then return api.books_sso(uid, pid); end if;
  if p_action = 'GET_ME' then$b$);
  end if;
end $$;

revoke all on all functions in schema core, api from public, anon, authenticated;

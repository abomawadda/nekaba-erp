-- الأولوية 3 (مراجعة 6 ديسمبر): إعادة كتابة api.handle_core وتقسيمها
-- كانت دالة واحدة ~17 ألف حرف تراكمت عليها تعديلات جراحية (patch_function) من ترحيلات كثيرة.
-- صارت موجّهاً قصيراً + 3 معالجات بالمجال، كلها مكتوبة كاملة هنا (هذا الملف هو المرجع الآن، لا سلسلة التعديلات):
--   api.handle_core          : الجلسة، GET_ME، القوائم، الرقم القومي، كلمة المرور، والتوجيه
--   api.handle_member_self   : خدمات العضو لنفسه (ملفه، أسرته، طلبات التعديل، اكتماله، سجله)
--   api.handle_persons       : إدارة الأعضاء (بحث، ملف، حفظ، حركات، حذف، طلبات التعديل، أسرة العضو)
--   api.handle_core_admin    : القوائم المرجعية ومستخدمو الموظفين
-- السلوك مطابق حرفياً لما قبله (نفس الصلاحيات والرسائل والنتائج). التعديل المستقبلي: create or replace للمعالج المعني كاملاً.
-- وأيضاً: core.person_current يضيف أعمدة الملف الجديدة (بالإلحاق في آخر العرض حفاظاً على الترتيب القديم).

create or replace view core.person_current as
 select id, job_id, national_id, full_name, gender, birth_date, phone, phone2, email, address, qualification, specialization,
    marital_status, blood_type, special_needs, emergency, insurance_no, hire_date, retirement_date, monthly_dues, person_type,
    legacy_ref, created_at, updated_at,
    core.state_at(id, 'union_org') as union_org, core.state_at(id, 'member_state') as member_state,
    core.state_at(id, 'workplace') as workplace, core.state_at(id, 'job_title') as job_title, core.state_at(id, 'grade') as grade,
    birth_gov, gov, district, whatsapp, university, grad_year, chronic, languages, courses, photo_path, photo_status
 from core.persons p;

-- ───────────── خدمات العضو لنفسه ─────────────
create or replace function api.handle_member_self(p_action text, p jsonb, uid uuid, pid uuid)
returns jsonb language plpgsql security definer
set search_path to 'core', 'public' as $$
declare v_id uuid; v jsonb; k text;
begin
  if p_action = 'MY_COMPLETENESS' then
    if pid is null then return api.err('غير متاح لهذا الحساب.'); end if;
    return api.ok(core.profile_completeness(pid));

  elsif p_action = 'MY_HISTORY' then
    if (p->>'personId') is not null then
      if not core.can(uid, 'profile.view') then return api.err('غير مسموح.'); end if;
      return api.ok(jsonb_build_object('items', core.person_history((p->>'personId')::uuid)));
    end if;
    if pid is null then return api.err('غير مسموح.'); end if;
    return api.ok(jsonb_build_object('items', core.person_history(pid)));

  elsif p_action = 'UPDATE_MY_PROFILE' then
    if pid is null or not core.can(uid,'profile.self.edit') then return api.err('غير مسموح.'); end if;
    for k in select jsonb_object_keys(coalesce(p->'fields','{}')) loop
      if not (k = any(api.self_fields())) then return api.err('الحقل «' || k || '» يتعدّل بطلب للمسؤول.'); end if;
      perform api.set_person_field(pid, k, case when k = 'emergency' then (p->'fields'->k)::text else nullif(trim(p->'fields'->>k),'') end);
    end loop;
    return api.ok(jsonb_build_object('profile', api.profile(pid)));

  elsif p_action = 'SAVE_MY_FAMILY_MEMBER' or p_action = 'SAVE_FAMILY_MEMBER' then
    if p_action = 'SAVE_FAMILY_MEMBER' then
      if not core.can(uid,'profile.edit') then return api.err('غير مسموح.'); end if;
      pid := (p->>'personId')::uuid;
    elsif pid is null or not core.can(uid,'profile.self.edit') then return api.err('غير مسموح.'); end if;
    v := p->'member';
    if api.t(v,'full_name') is null or api.t(v,'relation') is null then return api.err('اكتب الاسم وصلة القرابة.'); end if;
    v := core.family_prepare(v, pid, p_action = 'SAVE_MY_FAMILY_MEMBER');
    if (v->>'id') is not null then
      update core.family_members set full_name = api.t(v,'full_name'), relation = api.t(v,'relation'),
        relation_note = api.t(v,'relation_note'), gender = api.t(v,'gender'), birth_date = (api.t(v,'birth_date'))::date,
        national_id = api.t(v,'national_id'), edu_stage = api.t(v,'edu_stage'), edu_grade = api.t(v,'edu_grade'),
        school_type = api.t(v,'school_type'), edu_track = api.t(v,'edu_track'),
        special_needs = coalesce((v->>'special_needs')::boolean, false), notes = api.t(v,'notes')
      where id = (v->>'id')::uuid and person_id = pid and active returning id into v_id;
      if v_id is null then return api.err('الفرد غير موجود.'); end if;
    else
      insert into core.family_members(person_id, full_name, relation, relation_note, gender, birth_date, national_id,
        edu_stage, edu_grade, school_type, edu_track, special_needs, notes)
      values (pid, api.t(v,'full_name'), api.t(v,'relation'), api.t(v,'relation_note'), api.t(v,'gender'),
        (api.t(v,'birth_date'))::date, api.t(v,'national_id'), api.t(v,'edu_stage'), api.t(v,'edu_grade'),
        api.t(v,'school_type'), api.t(v,'edu_track'), coalesce((v->>'special_needs')::boolean, false), api.t(v,'notes'))
      returning id into v_id;
    end if;
    return api.ok(jsonb_build_object('id', v_id, 'pending', coalesce((v->>'_req')::boolean, false), 'profile', api.profile(pid)));

  elsif p_action = 'REMOVE_MY_FAMILY_MEMBER' then
    if pid is null or not core.can(uid,'profile.self.edit') then return api.err('غير مسموح.'); end if;
    update core.family_members set active = false where id = (p->>'id')::uuid and person_id = pid and active;
    if not found then return api.err('الفرد غير موجود.'); end if;
    return api.ok(jsonb_build_object('profile', api.profile(pid)));

  elsif p_action = 'REQUEST_CHANGE' then
    if pid is null then return api.err('غير مسموح.'); end if;
    k := api.t(p,'field');
    if not (k = any(api.admin_fields() || api.movement_fields())) then return api.err('حقل غير معروف.'); end if;
    if api.t(p,'newValue') is null then return api.err('اكتب القيمة الجديدة.'); end if;
    if exists (select 1 from core.change_requests where person_id = pid and field = k and status = 'معلّق') then return api.err('فيه طلب معلّق لنفس البيان.'); end if;
    insert into core.change_requests(person_id, field, old_value, new_value, reason)
    values (pid, k, case when k = any(api.movement_fields()) then core.state_at(pid,k) else (select to_jsonb(x)->>k from core.persons x where x.id = pid) end,
            api.t(p,'newValue'), api.t(p,'reason'));
    return api.ok();
  end if;
  return api.err('عملية غير معروفة: ' || p_action);
end $$;

-- ───────────── إدارة الأعضاء ─────────────
create or replace function api.handle_persons(p_action text, p jsonb, uid uuid)
returns jsonb language plpgsql security definer
set search_path to 'core', 'public' as $$
declare v_id uuid; r record; v jsonb; k text; v_refs text[];
begin
  if p_action = 'SEARCH_PERSONS' then
    if not core.can(uid,'profile.view') then return api.err('غير مسموح.'); end if;
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(x) from (
      select id, job_id, full_name, phone, union_org, member_state, workplace, job_title, grade, email from core.person_current
      where api.t(p,'q') is null
         or job_id ilike '%' || api.t(p,'q') || '%'
         or coalesce((select bool_and(core.norm_ar(full_name) like '%' || core.norm_ar(tok) || '%')
                      from unnest(regexp_split_to_array(btrim(api.t(p,'q')), '[[:space:]]+')) tok where tok <> ''), false)
         or phone = api.t(p,'q')
         or national_id = api.t(p,'q')
      order by full_name limit least(coalesce((p->>'limit')::int, 50), 200)) x), '[]')));

  elsif p_action = 'GET_PERSON' then
    if not core.can(uid,'profile.view') then return api.err('غير مسموح.'); end if;
    v := api.profile((p->>'id')::uuid);
    if v is null then return api.err('غير موجود.'); end if;
    return api.ok(jsonb_build_object('profile', v));

  elsif p_action = 'SAVE_PERSON' then
    if not core.can(uid,'profile.edit') then return api.err('غير مسموح.'); end if;
    v_id := (p->>'id')::uuid;
    if v_id is null then
      if api.t(p->'fields','full_name') is null then return api.err('الاسم مطلوب.'); end if;
      insert into core.persons(full_name) values (api.t(p->'fields','full_name')) returning id into v_id;
    end if;
    for k in select jsonb_object_keys(coalesce(p->'fields','{}')) loop
      if k = any(api.movement_fields()) then return api.err('«' || k || '» يتغير بتسجيل حركة.'); end if;
      perform api.set_person_field(v_id, k, case when k = 'emergency' then (p->'fields'->k)::text else nullif(trim(p->'fields'->>k),'') end);
    end loop;
    return api.ok(jsonb_build_object('profile', api.profile(v_id)));

  elsif p_action = 'RETIRE_SYNC' then
    if not core.can(uid,'profile.movement') then return api.err('غير مسموح.'); end if;
    return api.ok(core.sync_legal_retirements(uid::text));

  elsif p_action = 'ADD_MOVEMENT' then
    if not core.can(uid,'profile.movement') then return api.err('غير مسموح.'); end if;
    v_id := (p->>'personId')::uuid; k := coalesce((core.movement_target(api.t(p,'kind'))).field, api.t(p,'field'));
    if (core.movement_target(api.t(p,'kind'))).value is not null then p := p || jsonb_build_object('toValue', (core.movement_target(api.t(p,'kind'))).value); end if;
    if k is null then return api.err('حدد البُعد الذي تغيّره الحركة.'); end if;
    if api.t(p,'toValue') is null or api.t(p,'effectiveDate') is null then return api.err('القيمة الجديدة وتاريخ السريان مطلوبان.'); end if;
    if (api.t(p,'effectiveDate'))::date > current_date + 365 then return api.err('تاريخ السريان بعيد جداً.'); end if;
    insert into core.person_movements(person_id, kind, field, from_value, to_value, effective_date, expected_return, decision_ref, decision_date, notes, created_by)
    values (v_id, coalesce(api.t(p,'kind'),'أخرى'), k, core.state_at(v_id, k, (api.t(p,'effectiveDate'))::date),
      api.t(p,'toValue'), (api.t(p,'effectiveDate'))::date, (api.t(p,'expectedReturn'))::date,
      api.t(p,'decisionRef'), (api.t(p,'decisionDate'))::date, api.t(p,'notes'), uid::text);
    for r in select id from core.users where person_id = v_id loop perform api.sync_member_role(r.id, v_id); end loop;
    return api.ok(jsonb_build_object('profile', api.profile(v_id)));

  elsif p_action = 'PERSON_DELETE' then
    if not (core.is_admin(uid) or core.can(uid,'profile.edit')) then return api.err('غير مسموح.'); end if;
    v_id := (p->>'id')::uuid;
    if not exists (select 1 from core.persons where id = v_id) then return api.err('الشخص غير موجود.'); end if;
    v_refs := array_remove(array[
      case when exists (select 1 from finance.lines where person_id = v_id) then 'قيود مالية' end,
      case when exists (select 1 from treasury.cheques where payee_person_id = v_id) or exists (select 1 from treasury.payment_requests where payee_person_id = v_id) then 'شيكات/طلبات صرف' end,
      case when exists (select 1 from treasury.receipts where person_id = v_id) then 'سندات قبض' end,
      case when exists (select 1 from benefits.ledger where person_id = v_id) then 'سجل المزايا' end,
      case when exists (select 1 from activities.bookings where person_id = v_id) or exists (select 1 from activities.summer_applications where person_id = v_id)
             or exists (select 1 from activities.dev_orders where person_id = v_id) or exists (select 1 from activities.supervisors where person_id = v_id) then 'أنشطة/مصايف/أجهزة' end,
      case when exists (select 1 from grants.requests where person_id = v_id) then 'طلبات منح' end,
      case when exists (select 1 from governance.board_seats where person_id = v_id) or exists (select 1 from governance.candidates where person_id = v_id)
             or exists (select 1 from governance.attendance where person_id = v_id) or exists (select 1 from governance.decisions where assignee_id = v_id) then 'المجلس والحوكمة' end,
      case when exists (select 1 from core.users where person_id = v_id) then 'حساب مستخدم' end,
      case when exists (select 1 from core.family_members where linked_person_id = v_id) then 'مسجّل كفرد أسرة لعضو آخر' end], null);
    if cardinality(v_refs) > 0 then
      return api.err('لا يمكن الحذف لوجود: ' || array_to_string(v_refs, '، ') || ' — غيّر حالته (استقالة/معاش/نقل…) من «+ حركة» بدلاً من الحذف.');
    end if;
    delete from core.family_members where person_id = v_id;
    delete from core.change_requests where person_id = v_id;
    delete from core.person_movements where person_id = v_id;
    delete from core.persons where id = v_id;
    return api.ok(jsonb_build_object('deleted', v_id));

  elsif p_action = 'DELETE_MOVEMENT' then
    if not core.is_admin(uid) then return api.err('غير مسموح — يتطلب صلاحية المدير.'); end if;
    select person_id into v_id from core.person_movements where id = (p->>'id')::uuid;
    if v_id is null then return api.err('الحركة غير موجودة.'); end if;
    delete from core.person_movements where id = (p->>'id')::uuid;
    for r in select id from core.users where person_id = v_id loop perform api.sync_member_role(r.id, v_id); end loop;
    return api.ok(jsonb_build_object('profile', api.profile(v_id)));

  elsif p_action = 'LIST_CHANGE_REQUESTS' then
    if not core.can(uid,'profile.change.approve') then return api.err('غير مسموح.'); end if;
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(to_jsonb(cr) || jsonb_build_object('job_id', pe.job_id, 'full_name', pe.full_name) order by cr.created_at)
      from core.change_requests cr join core.persons pe on pe.id = cr.person_id where cr.status = coalesce(api.t(p,'status'),'معلّق')), '[]')));

  elsif p_action = 'DECIDE_CHANGE_REQUEST' then
    if not core.can(uid,'profile.change.approve') then return api.err('غير مسموح.'); end if;
    select * into r from core.change_requests where id = (p->>'id')::uuid and status = 'معلّق' for update;
    if r.id is null then return api.err('الطلب غير موجود أو اتحسم.'); end if;
    if (p->>'approve')::boolean then
      if r.entity = 'family' then
        perform core.family_apply_request(r.entity_id, r.payload);
      elsif r.field = any(api.movement_fields()) then
        insert into core.person_movements(person_id, kind, field, from_value, to_value, effective_date, notes, created_by)
        values (r.person_id, 'طلب تعديل معتمد', r.field, r.old_value, r.new_value, coalesce((api.t(p,'effectiveDate'))::date, current_date), r.reason, uid::text);
        for v_id in select id from core.users where person_id = r.person_id loop perform api.sync_member_role(v_id, r.person_id); end loop;
      else
        perform api.set_person_field(r.person_id, r.field, r.new_value);
      end if;
    elsif api.t(p,'note') is null then return api.err('سبب الرفض مطلوب.');
    end if;
    update core.change_requests set status = case when (p->>'approve')::boolean then 'معتمد' else 'مرفوض' end,
      decided_by = uid::text, decided_at = now(), decision_note = api.t(p,'note') where id = r.id;
    return api.ok();
  end if;
  return api.err('عملية غير معروفة: ' || p_action);
end $$;

-- ───────────── القوائم والمستخدمون ─────────────
create or replace function api.handle_core_admin(p_action text, p jsonb, uid uuid)
returns jsonb language plpgsql security definer
set search_path to 'core', 'public' as $$
declare v_id uuid;
begin
  if p_action = 'SAVE_LIST_ITEM' then
    if not core.can(uid,'lists.manage') then return api.err('غير مسموح.'); end if;
    insert into core.ref_lists(list_key, value, parent, sort, active)
    values (api.t(p,'listKey'), api.t(p,'value'), api.t(p,'parent'), coalesce((p->>'sort')::int,0), coalesce((p->>'active')::boolean,true))
    on conflict (list_key, value) do update set parent = excluded.parent, sort = excluded.sort, active = excluded.active;
    return api.ok();

  elsif p_action = 'SAVE_STAFF_USER' then
    if not core.can(uid,'users.manage') then return api.err('غير مسموح.'); end if;
    if api.t(p,'username') is null then return api.err('اسم المستخدم مطلوب.'); end if;
    insert into core.users(username, person_id, password_hash, must_change, active)
    values (lower(api.t(p,'username')), (api.t(p,'personId'))::uuid, extensions.crypt(p->>'password', extensions.gen_salt('bf', 10)), true, true)
    on conflict (username) do update set active = coalesce((p->>'active')::boolean, core.users.active),
      password_hash = case when p ? 'password' then extensions.crypt(p->>'password', extensions.gen_salt('bf', 10)) else core.users.password_hash end,
      must_change = case when p ? 'password' then true else core.users.must_change end,
      session_ver = core.users.session_ver + case when p ? 'password' or (p ? 'active' and not coalesce((p->>'active')::boolean, true)) then 1 else 0 end
    returning id into v_id;
    if p ? 'roles' then
      delete from core.user_roles where user_id = v_id and role not in ('MEMBER','NON_MEMBER');
      insert into core.user_roles(user_id, role, granted_by) select v_id, x, uid::text from jsonb_array_elements_text(p->'roles') x where x not in ('MEMBER','NON_MEMBER');
    end if;
    return api.ok(jsonb_build_object('id', v_id));
  end if;
  return api.err('عملية غير معروفة: ' || p_action);
end $$;

-- ───────────── الموجّه ─────────────
create or replace function api.handle_core(p_action text, p jsonb, s jsonb)
returns jsonb language plpgsql security definer
set search_path to 'core', 'public' as $$
declare uid uuid := (s->>'uid')::uuid; pid uuid := (s->>'pid')::uuid; u core.users;
begin
  if p_action = 'LOGIN_MEMBER' then return api.login_member(p); end if;
  if p_action = 'LOGIN_ADMIN'  then return api.login_admin(p); end if;
  select * into u from core.users where id = uid;
  if u.id is null or not u.active or u.session_ver <> coalesce((s->>'sv')::int, 1) then return api.err('انتهت الجلسة. سجّل الدخول مرة أخرى.') || '{"expired":true}'; end if;
  perform set_config('erp.actor', uid::text, true);
  perform set_config('erp.reason', coalesce(p->>'reason',''), true);

  if p_action in ('MY_COMPLETENESS','MY_HISTORY','UPDATE_MY_PROFILE','SAVE_MY_FAMILY_MEMBER','SAVE_FAMILY_MEMBER',
                  'REMOVE_MY_FAMILY_MEMBER','REQUEST_CHANGE') then
    return api.handle_member_self(p_action, p, uid, pid);
  elsif p_action in ('SEARCH_PERSONS','GET_PERSON','SAVE_PERSON','RETIRE_SYNC','ADD_MOVEMENT','PERSON_DELETE',
                     'DELETE_MOVEMENT','LIST_CHANGE_REQUESTS','DECIDE_CHANGE_REQUEST') then
    return api.handle_persons(p_action, p, uid);
  elsif p_action in ('SAVE_LIST_ITEM','SAVE_STAFF_USER') then
    return api.handle_core_admin(p_action, p, uid);
  elsif p_action like 'PADM\_%' then
    return api.handle_profile_admin(p_action, p, uid);
  elsif p_action like 'PHOTO\_%' then
    return api.handle_photos(p_action, p, uid, pid);

  elsif p_action = 'BOOKS_SSO' then
    return api.books_sso(uid, pid);
  elsif p_action = 'GET_ME' then
    return api.ok(jsonb_build_object('profile', case when pid is not null then api.profile(pid) end, 'username', u.username, 'mustChange', u.must_change) || api.perms(uid));
  elsif p_action = 'NATID_INFO' then
    return api.ok(core.natid_info(api.t(p,'nid')));
  elsif p_action = 'GET_LISTS' then
    return api.ok(jsonb_build_object('lists', (select jsonb_object_agg(list_key, vals) from
      (select list_key, jsonb_agg(jsonb_build_object('value', value, 'parent', parent) order by sort, value) vals
       from core.ref_lists where active group by list_key) x)));
  elsif p_action = 'CHANGE_PASSWORD' then
    if u.username is null then return api.err('غير متاح لهذا الحساب.'); end if;
    if length(coalesce(p->>'newPassword','')) < 8 then return api.err('كلمة المرور 8 أحرف على الأقل.'); end if;
    if u.password_hash <> extensions.crypt(coalesce(p->>'oldPassword',''), u.password_hash) then return api.err('كلمة المرور الحالية غير صحيحة.'); end if;
    update core.users set password_hash = extensions.crypt(p->>'newPassword', extensions.gen_salt('bf', 10)), must_change = false, session_ver = session_ver + 1 where id = uid returning * into u;
    insert into core.login_log(user_id, account, kind, ok, note) values (u.id, u.username, 'staff', true, 'تغيير كلمة المرور — أُغلقت الجلسات الأخرى');
    return api.ok(jsonb_build_object('session', jsonb_build_object('uid', u.id, 'pid', u.person_id, 'kind', 'staff', 'sv', u.session_ver)));
  end if;

  return api.err('عملية غير معروفة: ' || p_action);
exception
  when check_violation then return api.err('قيمة غير صحيحة: ' || coalesce(nullif(sqlerrm,''),'تحقق من البيانات'));
  when unique_violation then return api.err('القيمة مسجّلة من قبل لشخص آخر.');
  when invalid_datetime_format or datetime_field_overflow then return api.err('تاريخ غير صحيح (yyyy-mm-dd).');
  when invalid_text_representation then return api.err('قيمة غير صحيحة.');
end $$;

revoke all on all functions in schema core, api from public, anon, authenticated;

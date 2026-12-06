-- ملف العضو — المرحلة 3: الأسرة والأبناء
-- • التحقق من القوائم (صلة القرابة، المرحلة، الصف حسب المرحلة، نوع المدرسة، الشعبة)
-- • الرقم القومي للفرد: صحته، ومنه تاريخ الميلاد والنوع، وتوافق النوع مع صلة القرابة، وعدم التكرار
-- • بعد تسجيل الرقم القومي: تغيير الاسم أو الرقم القومي أو صلة القرابة من العضو يصبح «طلب تعديل» يعتمده المسؤول
-- • لا مساس بمزامنة الكتب: نفس جدول core.family_members ونفس المشغّلات

insert into core.ref_lists(list_key, value, sort, active) values
  ('relation','أخ',7,true),('relation','أخت',8,true),('relation','حفيد',9,true),('relation','حفيدة',10,true),('relation','أخرى',11,true)
on conflict (list_key, value) do nothing;

create or replace function core.family_prepare(v jsonb, p_pid uuid, p_self boolean)
returns jsonb language plpgsql
set search_path = core, public, extensions, pg_temp as $$
declare o core.family_members; info jsonb; nid text; g text; k text; val text; locked boolean := false;
        want text;
begin
  if (v->>'id') is not null then
    select * into o from core.family_members where id = (v->>'id')::uuid and person_id = p_pid and active;
  end if;
  -- الرقم القومي ⇒ الميلاد والنوع
  nid := nullif(regexp_replace(translate(coalesce(v->>'national_id',''), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '\D', '', 'g'), '');
  if nid is not null then
    info := core.natid_info(nid);
    if not (info->>'valid')::boolean then raise exception '%', 'الرقم القومي للفرد: ' || (info->>'error'); end if;
    if exists (select 1 from core.persons where id = p_pid and national_id = nid) then
      raise exception 'هذا رقمك القومي أنت — اكتب الرقم القومي لفرد الأسرة.'; end if;
    if exists (select 1 from core.family_members where person_id = p_pid and active and national_id = nid
               and id is distinct from o.id) then
      raise exception 'هذا الرقم القومي مسجّل لفرد آخر في أسرتك.'; end if;
    v := v || jsonb_build_object('national_id', nid, 'birth_date', info->>'birthDate', 'gender', info->>'gender');
  else
    v := v || '{"national_id":null}';
  end if;
  -- النوع وصلة القرابة
  want := case v->>'relation' when 'ابن' then 'ذكر' when 'زوج' then 'ذكر' when 'أب' then 'ذكر' when 'أخ' then 'ذكر' when 'حفيد' then 'ذكر'
                              when 'ابنة' then 'أنثى' when 'زوجة' then 'أنثى' when 'أم' then 'أنثى' when 'أخت' then 'أنثى' when 'حفيدة' then 'أنثى' end;
  g := nullif(v->>'gender','');
  if g is null then v := v || jsonb_build_object('gender', want);
  elsif want is not null and g <> want then
    raise exception 'صلة القرابة «%» لا تتفق مع النوع «%»%.', v->>'relation', g, case when nid is not null then ' المستنتج من الرقم القومي' else '' end;
  end if;
  if nullif(v->>'birth_date','') is not null and (v->>'birth_date')::date > current_date then
    raise exception 'تاريخ الميلاد في المستقبل.'; end if;
  -- القوائم (القيمة القديمة المحفوظة مقبولة كما هي)
  for k in select unnest(array['relation','edu_stage','edu_grade','school_type','edu_track']) loop
    val := nullif(v->>k, '');
    if val is null or val is not distinct from (to_jsonb(o)->>k) then continue; end if;
    if not exists (select 1 from core.ref_lists where list_key = k and value = val and active
                   and (k <> 'edu_grade' or parent = nullif(v->>'edu_stage',''))) then
      raise exception 'القيمة «%» غير موجودة في القائمة.', val; end if;
  end loop;
  -- القفل: فرد له رقم قومي مسجّل ⇒ الاسم/الرقم/الصلة بطلب تعديل
  if p_self and o.id is not null and o.national_id is not null and (
       v->>'full_name' is distinct from o.full_name or v->>'national_id' is distinct from o.national_id
       or v->>'relation' is distinct from o.relation) then
    if exists (select 1 from core.change_requests where entity = 'family' and entity_id = o.id and status = 'معلّق') then
      raise exception 'يوجد طلب تعديل معلّق لبيانات «%» — انتظر قرار النقابة.', o.full_name; end if;
    insert into core.change_requests(person_id, entity, entity_id, field, old_value, new_value, reason, payload)
    values (p_pid, 'family', o.id, 'family',
      o.full_name || ' · ' || o.relation || ' · ' || o.national_id,
      (v->>'full_name') || ' · ' || (v->>'relation') || ' · ' || coalesce(v->>'national_id','بدون رقم قومي'),
      nullif(v->>'reason',''),
      jsonb_build_object('full_name', v->>'full_name', 'relation', v->>'relation', 'national_id', v->>'national_id',
                         'birth_date', v->>'birth_date', 'gender', v->>'gender'));
    locked := true;
    v := v || jsonb_build_object('full_name', o.full_name, 'relation', o.relation, 'national_id', o.national_id,
                                 'birth_date', o.birth_date, 'gender', o.gender);
  end if;
  return v || jsonb_build_object('_req', locked);
end $$;

create or replace function core.family_apply_request(p_id uuid, x jsonb)
returns void language plpgsql
set search_path = core, public, extensions, pg_temp as $$
begin
  update core.family_members set full_name = coalesce(x->>'full_name', full_name), relation = coalesce(x->>'relation', relation),
    national_id = x->>'national_id', birth_date = coalesce((x->>'birth_date')::date, birth_date), gender = coalesce(x->>'gender', gender)
  where id = p_id and active;
  if not found then raise exception 'فرد الأسرة لم يعد موجوداً.'; end if;
end $$;

do $$
declare f regprocedure := 'api.handle_core(text,jsonb,jsonb)'::regprocedure;
begin
  if position('core.family_prepare' in pg_get_functiondef(f)) = 0 then
    perform core.patch_function(f,
      $a$return api.err('اكتب الاسم وصلة القرابة.'); end if;$a$,
      $b$return api.err('اكتب الاسم وصلة القرابة.'); end if;
    v := core.family_prepare(v, pid, p_action = 'SAVE_MY_FAMILY_MEMBER');$b$);
    perform core.patch_function(f,
      $a$return api.ok(jsonb_build_object('id', v_id, 'profile', api.profile(pid)));$a$,
      $b$return api.ok(jsonb_build_object('id', v_id, 'pending', coalesce((v->>'_req')::boolean, false), 'profile', api.profile(pid)));$b$);
    perform core.patch_function(f,
      $a$if r.field = any(api.movement_fields()) then$a$,
      $b$if r.entity = 'family' then
        perform core.family_apply_request(r.entity_id, r.payload);
      elsif r.field = any(api.movement_fields()) then$b$);
  end if;
  if position('fam_pending' in pg_get_functiondef('api.profile(uuid)'::regprocedure)) = 0 then
    perform core.patch_function('api.profile(uuid)'::regprocedure,
      $a$'pcomp', core.profile_completeness(p_id))$a$,
      $b$'pcomp', core.profile_completeness(p_id),
    'fam_pending', coalesce((select jsonb_agg(entity_id) from core.change_requests where person_id = p_id and entity = 'family' and status = 'معلّق'), '[]'))$b$);
  end if;
end $$;

revoke all on all functions in schema core, api from public, anon, authenticated;

-- المؤهل والدراسة: الجامعات والمعاهد المصرية ثم الكليات/الأقسام حسبها (للعضو والأسرة)، ونوع المدرسة للمؤهلات/المراحل المدرسية
-- • core.ref_lists 'university' (parent = النوع: حكومية/الأزهر/أهلية/خاصة/معهد عالٍ/معهد فني فوق متوسط/أخرى)
-- • core.uni_faculties (university, faculty): الكلية/القسم حسب الجامعة — تظهر في GET_LISTS كقائمة 'faculty' أبها الجامعة
--   (جدول منفصل لأن مفتاح ref_lists (list_key, value) لا يسمح بتكرار «كلية التجارة» لكل جامعة)
-- • أعمدة جديدة: core.persons(faculty, school_type) و core.family_members(university, faculty)
-- • التحقق على الخادم: الجامعة من القائمة، والكلية لازم تتبع الجامعة المختارة، ونوع المدرسة من القائمة
-- • المعالجات المعدّلة مكتوبة كاملة (قرار 8 ديسمبر): handle_core (GET_LISTS)، handle_member_self، handle_persons (ترتيب الحقول: الجامعة قبل الكلية)

alter table core.persons add column if not exists faculty text, add column if not exists school_type text;
alter table core.family_members add column if not exists university text, add column if not exists faculty text;

create table if not exists core.uni_faculties (
  university text not null, faculty text not null, sort int not null default 0,
  primary key (university, faculty));
alter table core.uni_faculties enable row level security;

with c(cat, ord, unis, facs) as (values
  ('جامعة حكومية', 1, array['جامعة القاهرة','جامعة الإسكندرية','جامعة عين شمس','جامعة المنصورة','جامعة الزقازيق','جامعة طنطا','جامعة أسيوط','جامعة حلوان','جامعة المنوفية','جامعة بنها','جامعة قناة السويس','جامعة كفر الشيخ','جامعة دمياط','جامعة بورسعيد','جامعة السويس','جامعة الفيوم','جامعة بني سويف','جامعة المنيا','جامعة سوهاج','جامعة جنوب الوادي','جامعة أسوان','جامعة الأقصر','جامعة دمنهور','جامعة مدينة السادات','جامعة العريش','جامعة مطروح','جامعة الوادي الجديد','جامعة الغردقة','الجامعة المصرية اليابانية للعلوم والتكنولوجيا'],
   array['كلية التجارة','كلية الحقوق','كلية الآداب','كلية العلوم','كلية الهندسة','كلية الحاسبات والمعلومات','كلية الطب','كلية طب الأسنان','كلية الصيدلة','كلية التمريض','كلية الطب البيطري','كلية الزراعة','كلية التربية','كلية التربية النوعية','كلية التربية الرياضية','كلية التربية للطفولة المبكرة','كلية الخدمة الاجتماعية','كلية السياحة والفنادق','كلية الآثار','كلية الإعلام','كلية الاقتصاد والعلوم السياسية','كلية دار العلوم','كلية الألسن','كلية الفنون الجميلة','كلية الفنون التطبيقية','كلية التخطيط العمراني','كلية العلاج الطبيعي','كلية الهندسة الإلكترونية','كلية التكنولوجيا والتعليم','أخرى']),
  ('جامعة الأزهر', 2, array['جامعة الأزهر'],
   array['كلية الشريعة والقانون','كلية أصول الدين','كلية اللغة العربية','كلية الدراسات الإسلامية والعربية','كلية الدعوة الإسلامية','كلية التجارة','كلية الهندسة','كلية الطب','كلية طب الأسنان','كلية الصيدلة','كلية الزراعة','كلية العلوم','كلية التربية','كلية اللغات والترجمة','كلية الإعلام','كلية الدراسات الإنسانية (بنات)','أخرى']),
  ('جامعة أهلية', 3, array['جامعة المنصورة الأهلية','جامعة المنصورة الجديدة','جامعة القاهرة الأهلية','جامعة عين شمس الأهلية','جامعة الإسكندرية الأهلية','جامعة الزقازيق الأهلية','جامعة طنطا الأهلية','جامعة الجلالة','جامعة الملك سلمان الدولية','جامعة العلمين الدولية'],
   array['كلية إدارة الأعمال','كلية الهندسة','كلية الحاسبات والذكاء الاصطناعي','كلية الطب','كلية طب الأسنان','كلية الصيدلة','كلية العلاج الطبيعي','كلية الإعلام','كلية اللغات والترجمة','كلية الاقتصاد والعلوم السياسية','كلية الفنون والتصميم','كلية الحقوق','كلية التمريض','كلية التكنولوجيا الحيوية','أخرى']),
  ('جامعة خاصة', 4, array['الجامعة الأمريكية بالقاهرة','الجامعة الألمانية بالقاهرة','الجامعة البريطانية في مصر','جامعة مصر للعلوم والتكنولوجيا','جامعة مصر الدولية','جامعة 6 أكتوبر','جامعة المستقبل','جامعة النيل','جامعة الدلتا للعلوم والتكنولوجيا','جامعة حورس','جامعة سيناء','جامعة فاروس','الأكاديمية العربية للعلوم والتكنولوجيا والنقل البحري','أكاديمية الشروق','أكاديمية طيبة'],
   array['كلية إدارة الأعمال','كلية الهندسة','كلية الحاسبات والذكاء الاصطناعي','كلية الطب','كلية طب الأسنان','كلية الصيدلة','كلية العلاج الطبيعي','كلية الإعلام','كلية اللغات والترجمة','كلية الاقتصاد والعلوم السياسية','كلية الفنون والتصميم','كلية الحقوق','كلية التمريض','كلية التكنولوجيا الحيوية','أخرى']),
  ('معهد عالٍ', 5, array['المعهد العالي للهندسة والتكنولوجيا بالمنصورة','معهد الدلتا العالي للهندسة والتكنولوجيا بالمنصورة','المعهد العالي للحاسبات ونظم المعلومات','المعهد العالي للخدمة الاجتماعية بالمنصورة','المعهد العالي للعلوم الإدارية','المعهد العالي للسياحة والفنادق','معهد عالٍ آخر'],
   array['هندسة الاتصالات والإلكترونيات','هندسة الحاسبات','الهندسة الكهربية','الهندسة المدنية','الهندسة الميكانيكية','العمارة','نظم المعلومات','علوم الحاسب','المحاسبة','إدارة الأعمال','الخدمة الاجتماعية','السياحة والفنادق','أخرى']),
  ('معهد فني فوق متوسط', 6, array['المعهد الفني للاتصالات'], array['اتصالات','إلكترونيات','حاسبات وشبكات','أخرى']),
  ('معهد فني فوق متوسط', 7, array['المعهد الفني الصناعي'], array['كهرباء','إلكترونيات','ميكانيكا','تبريد وتكييف','حاسبات','أخرى']),
  ('معهد فني فوق متوسط', 8, array['المعهد الفني التجاري'], array['محاسبة','إدارة','سكرتارية','حاسب آلي','أخرى']),
  ('معهد فني فوق متوسط', 9, array['المعهد الفني الصحي'], array['معامل','أشعة','صيدلة','أخرى']),
  ('معهد فني فوق متوسط', 10, array['المعهد الفني للتمريض'], array['تمريض']),
  ('معهد فني فوق متوسط', 11, array['معهد فني فوق متوسط آخر'], array['أخرى']),
  ('أخرى', 12, array['جامعة/معهد خارج مصر','أخرى'], array['أخرى'])),
u as (insert into core.ref_lists(list_key, value, parent, sort, active)
      select 'university', x.u, c.cat, c.ord * 100 + x.i, true from c, unnest(c.unis) with ordinality x(u, i)
      on conflict (list_key, value) do update set parent = excluded.parent, sort = excluded.sort, active = true returning 1)
insert into core.uni_faculties(university, faculty, sort)
select x.u, f.f, f.i from c, unnest(c.unis) x(u), unnest(c.facs) with ordinality f(f, i)
on conflict (university, faculty) do update set sort = excluded.sort;

-- العرض يشمل الأعمدة الجديدة (بالإلحاق)
create or replace view core.person_current as
 select id, job_id, national_id, full_name, gender, birth_date, phone, phone2, email, address, qualification, specialization,
    marital_status, blood_type, special_needs, emergency, insurance_no, hire_date, retirement_date, monthly_dues, person_type,
    legacy_ref, created_at, updated_at,
    core.state_at(id, 'union_org') as union_org, core.state_at(id, 'member_state') as member_state,
    core.state_at(id, 'workplace') as workplace, core.state_at(id, 'job_title') as job_title, core.state_at(id, 'grade') as grade,
    birth_gov, gov, district, whatsapp, university, grad_year, chronic, languages, courses, photo_path, photo_status,
    faculty, school_type
 from core.persons p;

create or replace function api.self_fields()
returns text[] language sql immutable
set search_path to 'core', 'public', 'extensions', 'pg_temp' as $$
  select array['phone','phone2','email','address','qualification','specialization','marital_status','blood_type','special_needs','emergency',
               'gov','district','whatsapp','university','faculty','school_type','grad_year','chronic','languages','courses'] $$;

create or replace function core.field_list(p_field text)
returns text language sql immutable as $$
  select case p_field
    when 'marital_status' then 'marital_status' when 'blood_type' then 'blood_type'
    when 'qualification' then 'qualification' when 'gov' then 'governorate' when 'district' then 'district'
    when 'special_needs' then 'special_need' when 'chronic' then 'chronic'
    when 'university' then 'university' when 'school_type' then 'school_type' when 'faculty' then 'faculty' end;
$$;

-- p_parent: المحافظة للمركز، والجامعة للكلية
create or replace function core.list_check(p_field text, p_value text, p_parent text default null)
returns void language plpgsql stable
set search_path to 'core', 'public', 'extensions', 'pg_temp' as $$
declare k text := core.field_list(p_field); v text;
begin
  if k is null or coalesce(p_value,'') = '' then return; end if;
  if k = 'chronic' then
    for v in select jsonb_array_elements_text(p_value::jsonb) loop
      if not exists (select 1 from core.ref_lists where list_key = k and value = v and active) then
        raise exception 'القيمة «%» غير موجودة في القائمة.', v; end if;
    end loop; return;
  end if;
  if k = 'faculty' then
    if not exists (select 1 from core.uni_faculties where university = p_parent and faculty = p_value) then
      raise exception 'الكلية «%» غير موجودة في «%» — اختر الجامعة ثم الكلية.', p_value, coalesce(p_parent, 'بدون جامعة'); end if;
    return;
  end if;
  if k = 'district' and not exists (select 1 from core.ref_lists where list_key = 'district' and parent = p_parent and active) then return; end if;
  if not exists (select 1 from core.ref_lists where list_key = k and value = p_value and active
                 and (k <> 'district' or parent = p_parent)) then
    raise exception 'القيمة «%» غير موجودة في القائمة.', p_value;
  end if;
end $$;

create or replace function api.set_person_field(p_id uuid, p_field text, p_value text)
returns void language plpgsql
set search_path to 'core', 'public', 'extensions', 'pg_temp' as $$
begin
  if not (p_field = any(api.self_fields() || api.admin_fields())) then raise exception 'حقل غير مسموح: %', p_field; end if;
  perform core.list_check(p_field, p_value,
    (select case when p_field = 'faculty' then university else gov end from core.persons where id = p_id));
  if p_field in ('emergency','chronic','languages','courses') then
    execute format('update core.persons set %I = coalesce(nullif($1,''''), %L)::jsonb where id = $2', p_field,
                   case when p_field = 'emergency' then '{}' else '[]' end) using p_value, p_id;
  elsif p_field in ('hire_date','retirement_date') then
    execute format('update core.persons set %I = $1::date where id = $2', p_field) using p_value, p_id;
  elsif p_field = 'monthly_dues' then
    execute 'update core.persons set monthly_dues = $1::numeric where id = $2' using p_value, p_id;
  elsif p_field = 'grad_year' then
    if coalesce(p_value,'') <> '' and (p_value !~ '^\d{4}$' or p_value::int not between 1950 and extract(year from current_date)::int) then
      raise exception 'سنة التخرج غير صحيحة.'; end if;
    update core.persons set grad_year = nullif(p_value,'')::int where id = p_id;
  elsif p_field = 'gov' then
    update core.persons set gov = nullif(p_value,''), district = null where id = p_id;
  elsif p_field = 'university' then
    -- تغيير الجامعة يمسح الكلية إن لم تعد تتبعها
    update core.persons set university = nullif(p_value,''),
      faculty = case when exists (select 1 from core.uni_faculties where university = nullif(p_value,'') and faculty = core.persons.faculty) then faculty end
    where id = p_id;
  elsif p_field in ('phone','phone2','whatsapp') then
    if coalesce(p_value,'') <> '' and length(core.norm_mobile(p_value)) <> 11 then raise exception 'رقم الموبايل 11 رقماً.'; end if;
    execute format('update core.persons set %I = $1 where id = $2', p_field) using nullif(core.norm_mobile(p_value),''), p_id;
  else
    execute format('update core.persons set %I = $1 where id = $2', p_field) using p_value, p_id;
  end if;
end $$;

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
  -- الجامعة والكلية للمرحلة الجامعية/الخريج فقط، ونوع المدرسة والشعبة للمراحل المدرسية فقط
  if coalesce(v->>'edu_stage','') in ('جامعي','خريج') then
    v := v || '{"school_type":null,"edu_track":null}';
  else
    v := v || '{"university":null,"faculty":null}';
  end if;
  if nullif(v->>'faculty','') is not null and not exists (select 1 from core.uni_faculties
       where university = nullif(v->>'university','') and faculty = v->>'faculty') then
    raise exception 'الكلية «%» لا تتبع «%» — اختر الجامعة ثم الكلية.', v->>'faculty', coalesce(nullif(v->>'university',''), 'بدون جامعة'); end if;
  for k in select unnest(array['relation','edu_stage','edu_grade','school_type','edu_track','university']) loop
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
    for k in select x from jsonb_object_keys(coalesce(p->'fields','{}')) x order by x <> 'university', x loop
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
        university = api.t(v,'university'), faculty = api.t(v,'faculty'),
        special_needs = coalesce((v->>'special_needs')::boolean, false), notes = api.t(v,'notes')
      where id = (v->>'id')::uuid and person_id = pid and active returning id into v_id;
      if v_id is null then return api.err('الفرد غير موجود.'); end if;
    else
      insert into core.family_members(person_id, full_name, relation, relation_note, gender, birth_date, national_id,
        edu_stage, edu_grade, school_type, edu_track, university, faculty, special_needs, notes)
      values (pid, api.t(v,'full_name'), api.t(v,'relation'), api.t(v,'relation_note'), api.t(v,'gender'),
        (api.t(v,'birth_date'))::date, api.t(v,'national_id'), api.t(v,'edu_stage'), api.t(v,'edu_grade'),
        api.t(v,'school_type'), api.t(v,'edu_track'), api.t(v,'university'), api.t(v,'faculty'), coalesce((v->>'special_needs')::boolean, false), api.t(v,'notes'))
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
    for k in select x from jsonb_object_keys(coalesce(p->'fields','{}')) x order by x <> 'university', x loop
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
       from (select list_key, value, parent, sort from core.ref_lists where active
             union all select 'faculty', faculty, university, sort from core.uni_faculties) l group by list_key) x)));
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
revoke all on core.uni_faculties from public, anon, authenticated;

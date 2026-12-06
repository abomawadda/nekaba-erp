-- ملف العضو — المرحلة 1: القوائم الموحدة، استنتاج البيانات من الرقم القومي، أعمدة الملف الجديدة،
-- التحقق من القيم على الخادم، توسيع طلبات التعديل للأسرة، ونسبة اكتمال الملف. (بلا ديانة بقرار المستخدم)

-- (1) أكواد المحافظات في الرقم القومي
create table if not exists core.nid_governorates (code text primary key, name text not null);
insert into core.nid_governorates(code, name) values
 ('01','القاهرة'),('02','الإسكندرية'),('03','بورسعيد'),('04','السويس'),('11','دمياط'),('12','الدقهلية'),
 ('13','الشرقية'),('14','القليوبية'),('15','كفر الشيخ'),('16','الغربية'),('17','المنوفية'),('18','البحيرة'),
 ('19','الإسماعيلية'),('21','الجيزة'),('22','بني سويف'),('23','الفيوم'),('24','المنيا'),('25','أسيوط'),
 ('26','سوهاج'),('27','قنا'),('28','أسوان'),('29','الأقصر'),('31','البحر الأحمر'),('32','الوادي الجديد'),
 ('33','مطروح'),('34','شمال سيناء'),('35','جنوب سيناء'),('88','خارج الجمهورية')
on conflict (code) do update set name = excluded.name;

-- (2) استنتاج البيانات من الرقم القومي (القرن + الميلاد + المحافظة + النوع) مع التحقق
create or replace function core.natid_info(p_nid text)
returns jsonb language plpgsql stable
set search_path to 'core', 'public', 'extensions', 'pg_temp'
as $function$
declare d text := regexp_replace(translate(coalesce(p_nid,''), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '\D', '', 'g');
        cent int; bd date; gname text;
begin
  if length(d) <> 14 then return jsonb_build_object('valid', false, 'error', 'الرقم القومي 14 رقماً.'); end if;
  cent := case left(d,1) when '2' then 1900 when '3' then 2000 end;
  if cent is null then return jsonb_build_object('valid', false, 'error', 'أول رقم في الرقم القومي يكون 2 أو 3.'); end if;
  begin
    bd := make_date(cent + substr(d,2,2)::int, substr(d,4,2)::int, substr(d,6,2)::int);
  exception when others then
    return jsonb_build_object('valid', false, 'error', 'تاريخ الميلاد داخل الرقم القومي غير صحيح.');
  end;
  if bd > current_date then return jsonb_build_object('valid', false, 'error', 'تاريخ الميلاد داخل الرقم القومي في المستقبل.'); end if;
  select name into gname from core.nid_governorates where code = substr(d,8,2);
  if gname is null then return jsonb_build_object('valid', false, 'error', 'كود المحافظة داخل الرقم القومي غير معروف.'); end if;
  return jsonb_build_object('valid', true, 'nid', d, 'birthDate', bd,
    'age', extract(year from age(current_date, bd))::int,
    'gender', case when substr(d,13,1)::int % 2 = 1 then 'ذكر' else 'أنثى' end,
    'govCode', substr(d,8,2), 'govName', gname);
end $function$;

-- (3) أعمدة الملف الجديدة
alter table core.persons
  add column if not exists birth_gov text,
  add column if not exists gov text,
  add column if not exists district text,
  add column if not exists whatsapp text,
  add column if not exists university text,
  add column if not exists grad_year int,
  add column if not exists chronic jsonb not null default '[]'::jsonb,
  add column if not exists languages jsonb not null default '[]'::jsonb,
  add column if not exists courses jsonb not null default '[]'::jsonb,
  add column if not exists photo_path text,
  add column if not exists photo_status text;

-- (4) القوائم الموحدة (core.ref_lists القائمة أصلاً: list_key, value, parent, sort)
insert into core.ref_lists(list_key, value, parent, sort, active)
select k, v, p, s, true from (values
 ('marital_status','أعزب',null,1),('marital_status','متزوج',null,2),('marital_status','مطلق',null,3),('marital_status','أرمل',null,4),
 ('blood_type','A+',null,1),('blood_type','A-',null,2),('blood_type','B+',null,3),('blood_type','B-',null,4),
 ('blood_type','AB+',null,5),('blood_type','AB-',null,6),('blood_type','O+',null,7),('blood_type','O-',null,8),
 ('relation','زوج',null,1),('relation','زوجة',null,2),('relation','ابن',null,3),('relation','ابنة',null,4),('relation','أب',null,5),('relation','أم',null,6),
 ('emergency_relation','زوج/زوجة',null,1),('emergency_relation','أب',null,2),('emergency_relation','أم',null,3),('emergency_relation','ابن/ابنة',null,4),
 ('emergency_relation','أخ',null,5),('emergency_relation','أخت',null,6),('emergency_relation','قريب',null,7),('emergency_relation','صديق',null,8),
 ('chronic','لا يوجد',null,0),('chronic','سكر',null,1),('chronic','ضغط',null,2),('chronic','أمراض القلب',null,3),('chronic','ربو/حساسية صدر',null,4),
 ('chronic','أمراض الكلى',null,5),('chronic','أمراض الكبد',null,6),('chronic','الغدة الدرقية',null,7),('chronic','روماتيزم/مفاصل',null,8),
 ('chronic','صرع',null,9),('chronic','أورام',null,10),('chronic','أخرى',null,99),
 ('special_need','لا يوجد',null,0),('special_need','حركية',null,1),('special_need','بصرية',null,2),('special_need','سمعية',null,3),
 ('special_need','ذهنية',null,4),('special_need','طيف التوحد',null,5),('special_need','صعوبات تعلم',null,6),('special_need','متعددة',null,7),('special_need','أخرى',null,99),
 ('language','العربية',null,1),('language','الإنجليزية',null,2),('language','الفرنسية',null,3),('language','الألمانية',null,4),
 ('language','الإيطالية',null,5),('language','الإسبانية',null,6),('language','الروسية',null,7),('language','الصينية',null,8),('language','أخرى',null,99),
 ('language_level','مبتدئ',null,1),('language_level','متوسط',null,2),('language_level','جيد',null,3),('language_level','جيد جداً',null,4),('language_level','طلاقة',null,5),
 ('edu_grade','كي جي 1','رياض أطفال',1),('edu_grade','كي جي 2','رياض أطفال',2),
 ('edu_grade','1 ابتدائي','ابتدائي',3),('edu_grade','2 ابتدائي','ابتدائي',4),('edu_grade','3 ابتدائي','ابتدائي',5),
 ('edu_grade','4 ابتدائي','ابتدائي',6),('edu_grade','5 ابتدائي','ابتدائي',7),('edu_grade','6 ابتدائي','ابتدائي',8),
 ('edu_grade','1 إعدادي','إعدادي',9),('edu_grade','2 إعدادي','إعدادي',10),('edu_grade','3 إعدادي','إعدادي',11),
 ('edu_grade','1 ثانوي','ثانوي',12),('edu_grade','2 ثانوي','ثانوي',13),('edu_grade','3 ثانوي','ثانوي',14),
 ('edu_grade','الفرقة الأولى','جامعي',15),('edu_grade','الفرقة الثانية','جامعي',16),('edu_grade','الفرقة الثالثة','جامعي',17),
 ('edu_grade','الفرقة الرابعة','جامعي',18),('edu_grade','الفرقة الخامسة','جامعي',19),('edu_grade','الفرقة السادسة','جامعي',20),
 ('edu_track','عام',null,1),('edu_track','ثانوية عامة - علمي علوم',null,2),('edu_track','ثانوية عامة - علمي رياضة',null,3),('edu_track','ثانوية عامة - أدبي',null,4),
 ('edu_track','بكالوريا - طب وعلوم الحياة',null,5),('edu_track','بكالوريا - هندسة وعلوم الحاسب',null,6),('edu_track','بكالوريا - الأعمال',null,7),
 ('edu_track','بكالوريا - الآداب والفنون',null,8),('edu_track','ثانوي فني',null,9),('edu_track','ثانوي أزهري',null,10)
) t(k, v, p, s)
on conflict (list_key, value) do nothing;

-- المحافظات (للعنوان) والمراكز (تابعة لمحافظتها؛ الدقهلية مبدئياً وتضاف البقية من «القوائم»)
insert into core.ref_lists(list_key, value, parent, sort, active)
select 'governorate', name, null, case code when '12' then 0 else code::int end, true from core.nid_governorates where code <> '88'
on conflict (list_key, value) do nothing;
insert into core.ref_lists(list_key, value, parent, sort, active)
select 'district', v, 'الدقهلية', s, true from (values
 ('المنصورة',1),('طلخا',2),('ميت غمر',3),('أجا',4),('السنبلاوين',5),('دكرنس',6),('منية النصر',7),('المنزلة',8),
 ('الجمالية',9),('شربين',10),('بلقاس',11),('بني عبيد',12),('تمي الأمديد',13),('نبروه',14),('ميت سلسيل',15),
 ('الكردي',16),('محلة دمنة',17),('المطرية',18),('جمصة',19)) t(v, s)
on conflict (list_key, value) do nothing;

-- (5) أي حقل يرتبط بأي قائمة (التحقق على الخادم)
create or replace function core.field_list(p_field text)
returns text language sql immutable as $$
  select case p_field
    when 'marital_status' then 'marital_status' when 'blood_type' then 'blood_type'
    when 'qualification' then 'qualification' when 'gov' then 'governorate' when 'district' then 'district'
    when 'special_needs' then 'special_need' when 'chronic' then 'chronic' end;
$$;

create or replace function core.list_check(p_field text, p_value text, p_parent text default null)
returns void language plpgsql stable
set search_path to 'core', 'public', 'extensions', 'pg_temp'
as $function$
declare k text := core.field_list(p_field); v text;
begin
  if k is null or coalesce(p_value,'') = '' then return; end if;
  if k = 'chronic' then
    for v in select jsonb_array_elements_text(p_value::jsonb) loop
      if not exists (select 1 from core.ref_lists where list_key = k and value = v and active) then
        raise exception 'القيمة «%» غير موجودة في القائمة.', v; end if;
    end loop; return;
  end if;
  -- المركز يُقبل نصاً إن لم تُعرَّف مراكز لمحافظته بعد
  if k = 'district' and not exists (select 1 from core.ref_lists where list_key = 'district' and parent = p_parent and active) then return; end if;
  if not exists (select 1 from core.ref_lists where list_key = k and value = p_value and active
                 and (k <> 'district' or parent = p_parent)) then
    raise exception 'القيمة «%» غير موجودة في القائمة.', p_value;
  end if;
end $function$;

-- (6) حقول يعدّلها العضو بنفسه + كتابة الأنواع الجديدة + التحقق من القوائم
create or replace function api.self_fields()
returns text[] language sql immutable
set search_path to 'core', 'public', 'extensions', 'pg_temp'
as $function$
  select array['phone','phone2','email','address','qualification','specialization','marital_status','blood_type','special_needs','emergency',
               'gov','district','whatsapp','university','grad_year','chronic','languages','courses'] $function$;

create or replace function api.set_person_field(p_id uuid, p_field text, p_value text)
returns void language plpgsql
set search_path to 'core', 'public', 'extensions', 'pg_temp'
as $function$
begin
  if not (p_field = any(api.self_fields() || api.admin_fields())) then raise exception 'حقل غير مسموح: %', p_field; end if;
  perform core.list_check(p_field, p_value, (select gov from core.persons where id = p_id));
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
    update core.persons set gov = nullif(p_value,''), district = null where id = p_id;  -- تغيير المحافظة يمسح المركز
  elsif p_field in ('phone','phone2','whatsapp') then
    if coalesce(p_value,'') <> '' and length(core.norm_mobile(p_value)) <> 11 then raise exception 'رقم الموبايل 11 رقماً.'; end if;
    execute format('update core.persons set %I = $1 where id = $2', p_field) using nullif(core.norm_mobile(p_value),''), p_id;
  else
    execute format('update core.persons set %I = $1 where id = $2', p_field) using p_value, p_id;
  end if;
end $function$;

-- (7) ملء الميلاد والنوع ومحافظة الميلاد تلقائياً من الرقم القومي (لا يكتب فوق قيمة موجودة)
create or replace function core.trg_person_nid_fill()
returns trigger language plpgsql
set search_path to 'core', 'public', 'extensions', 'pg_temp'
as $function$
declare i jsonb;
begin
  if new.national_id is null then return new; end if;
  i := core.natid_info(new.national_id);
  if not (i->>'valid')::boolean then return new; end if;
  new.birth_date := coalesce(new.birth_date, (i->>'birthDate')::date);
  new.gender := coalesce(nullif(new.gender,''), i->>'gender');
  if tg_table_name = 'persons' then new.birth_gov := coalesce(nullif(new.birth_gov,''), i->>'govName'); end if;
  return new;
end $function$;

drop trigger if exists person_nid_fill on core.persons;
create trigger person_nid_fill before insert or update of national_id on core.persons
  for each row execute function core.trg_person_nid_fill();
drop trigger if exists family_nid_fill on core.family_members;
create trigger family_nid_fill before insert or update of national_id on core.family_members
  for each row execute function core.trg_person_nid_fill();

-- ملء محافظة الميلاد للموجودين (الميلاد والنوع لا يُمسّان هنا)
update core.persons p set birth_gov = core.natid_info(p.national_id)->>'govName'
 where p.birth_gov is null and p.national_id is not null and (core.natid_info(p.national_id)->>'valid')::boolean;

-- (8) طلبات التعديل تتسع للأسرة والأبناء (المرحلة 3): الكيان + المعرّف + حمولة كاملة
alter table core.change_requests
  add column if not exists entity text not null default 'person',
  add column if not exists entity_id uuid,
  add column if not exists payload jsonb;

-- (9) نسبة اكتمال الملف وأول الحقول الناقصة
create or replace function core.profile_completeness(p_id uuid)
returns jsonb language sql stable
set search_path to 'core', 'public', 'extensions', 'pg_temp'
as $function$
  with p as (select * from core.persons where id = p_id),
  f(k, label, ok) as (
    select * from (values
      ('national_id','الرقم القومي', (select national_id is not null from p)),
      ('phone','الموبايل', (select phone is not null from p)),
      ('whatsapp','واتساب', (select whatsapp is not null from p)),
      ('email','البريد الإلكتروني', (select coalesce(email,'') <> '' from p)),
      ('gov','المحافظة', (select gov is not null from p)),
      ('district','المركز', (select district is not null from p)),
      ('address','العنوان', (select coalesce(address,'') <> '' from p)),
      ('marital_status','الحالة الاجتماعية', (select coalesce(marital_status,'') <> '' from p)),
      ('qualification','المؤهل', (select coalesce(qualification,'') <> '' from p)),
      ('specialization','التخصص', (select coalesce(specialization,'') <> '' from p)),
      ('blood_type','فصيلة الدم', (select coalesce(blood_type,'') <> '' from p)),
      ('emergency','جهة اتصال الطوارئ', (select coalesce(emergency->>'phone','') <> '' from p)),
      ('photo','الصورة الشخصية', (select photo_path is not null from p))
    ) v)
  select jsonb_build_object(
    'pct', round(100.0 * count(*) filter (where ok) / count(*))::int,
    'missing', coalesce(jsonb_agg(jsonb_build_object('field', k, 'label', label)) filter (where not ok), '[]'::jsonb))
  from f;
$function$;

-- (10) نداءات جديدة: NATID_INFO (لأي جلسة) و MY_COMPLETENESS
do $$
begin
  if position('NATID_INFO' in pg_get_functiondef('api.handle_core(text,jsonb,jsonb)'::regprocedure)) = 0 then
    perform core.patch_function('api.handle_core(text,jsonb,jsonb)'::regprocedure,
      $a$  elsif p_action = 'GET_LISTS' then$a$,
      $b$  elsif p_action = 'NATID_INFO' then
    return api.ok(core.natid_info(api.t(p,'nid')));

  elsif p_action = 'MY_COMPLETENESS' then
    if pid is null then return api.err('غير متاح لهذا الحساب.'); end if;
    return api.ok(core.profile_completeness(pid));

  elsif p_action = 'GET_LISTS' then$b$);
  end if;
end $$;

revoke all on core.nid_governorates from public, anon, authenticated;
revoke all on all functions in schema core, api from public, anon, authenticated;

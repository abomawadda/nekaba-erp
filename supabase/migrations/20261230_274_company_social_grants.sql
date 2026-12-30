-- 274: منحة الشركة في الزواج والوفاة (الرعاية الاجتماعية) — بطلب المستخدم 30 ديسمبر
-- الشركة تصرفها على المرتب بطلب ورقي لقسم الرعاية الاجتماعية بالسنترال؛ المنظومة تشرح الشروط وتجهّز الطلب وتتابعه فقط:
-- لا قيد محاسبي ولا سجل مزايا ولا خزينة. منحة النقابة (grants.requests) كما هي بلا أي تغيير.

-- القواعد (قابلة للتعديل من لوحة الإدارة). docs: n اسم المستند، r الصلات التي يلزم لها (null = كل الحالات)، o يظهر لباقي الحالات «إن وُجد»
create table grants.company_types (
  code text primary key check (code in ('MARRIAGE','DEATH')),
  title text not null, amount numeric(12,2) not null check (amount > 0),
  relations text[] not null, rules text[] not null, docs jsonb not null check (jsonb_typeof(docs) = 'array'),
  active boolean not null default true, updated_at timestamptz not null default now(), updated_by text);

-- المسئولون عن الصرف وبيانات التواصل (place فارغ = كل السنترالات)
create table grants.company_contacts (
  id uuid primary key default gen_random_uuid(), name text not null check (btrim(name) <> ''), job text, place text,
  phone text, phone2 text, whatsapp text, email text, address text, hours text, notes text,
  sort int not null default 0, active boolean not null default true, updated_at timestamptz not null default now(), updated_by text);

create table grants.company_requests (
  id uuid primary key default gen_random_uuid(), req_no text not null unique,
  person_id uuid not null references core.persons(id), type_code text not null references grants.company_types(code),
  event_date date not null, subject_name text not null, subject_relation text not null,
  family_member_id uuid references core.family_members(id) on delete set null, subject_key text not null, partner_name text,
  amount numeric(12,2) not null, docs jsonb not null default '[]',
  co_person_id uuid references core.persons(id), co_job text, co_name text,
  status text not null default 'قيد التجهيز' check (status in ('قيد التجهيز','جاهز للتقديم','مقدَّم للشركة','مصروف','مرفوض','ملغى')),
  submitted_on date, paid_on date, reason text, notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), updated_by text);
create index company_requests_person on grants.company_requests(person_id);
create index company_requests_co on grants.company_requests(co_person_id) where co_person_id is not null;
-- «يتم الصرف مرة واحدة فقط» لنفس الموظف ونفس صاحب الواقعة
create unique index company_requests_once on grants.company_requests(type_code, subject_key) where status not in ('مرفوض','ملغى');

alter table grants.company_types enable row level security;
alter table grants.company_contacts enable row level security;
alter table grants.company_requests enable row level security;
revoke all on grants.company_types, grants.company_contacts, grants.company_requests from public, anon, authenticated;
create trigger company_types_audit after insert or delete or update on grants.company_types for each row execute function audit.track();
create trigger company_contacts_audit after insert or delete or update on grants.company_contacts for each row execute function audit.track();
create trigger company_requests_audit after insert or delete or update on grants.company_requests for each row execute function audit.track();

insert into grants.company_types(code, title, amount, relations, rules, docs) values
('MARRIAGE', 'منحة الشركة للزواج', 5000, array['العضو','ابن','ابنة'], array[
  'تُصرف عند زواج الموظف أو الموظفة أو أحد الأبناء.',
  'تُصرف مرة واحدة فقط على المرتب.',
  'في زواج أحد الأبناء: لو الزوج والزوجة موظفان بالشركة تُصرف لأحدهما فقط.'],
 '[{"n":"صورة قسيمة الزواج"},{"n":"صورة بطاقة الموظف"},{"n":"صورة من شيت مرتب حديث"},{"n":"صورة بطاقة الزوج أو الزوجة"},
   {"n":"صورة بطاقات الأولاد أو شهادات ميلادهم","r":["ابن","ابنة"],"o":true},{"n":"إيصال مرافق حديث (مياه أو كهرباء)"}]'),
('DEATH', 'منحة الشركة للوفاة', 7000, array['أب','أم','زوج','زوجة','ابن','ابنة'], array[
  'تُصرف عند وفاة أحد الوالدين أو الزوج أو الزوجة أو أحد الأبناء.',
  'تُصرف مرة واحدة فقط على المرتب عن كل حالة.',
  'في وفاة أحد الأبناء: لو الزوج والزوجة موظفان بالشركة تُصرف لأحدهما فقط.',
  'في وفاة أحد الوالدين: لو هناك شقيقان موظفان بالشركة تُصرف لأحدهما فقط.'],
 '[{"n":"صورة شهادة الوفاة"},{"n":"صورة بطاقة الموظف"},{"n":"صورة من شيت مرتب حديث"},
   {"n":"صورة شهادة ميلاد الموظف أو الموظفة","r":["أم"]},{"n":"صورة بطاقة الزوج أو الزوجة","r":["زوج","زوجة","ابن","ابنة"],"o":true},
   {"n":"صورة بطاقات الأولاد أو شهادات ميلادهم","r":["ابن","ابنة"],"o":true},{"n":"إيصال مرافق حديث (مياه أو كهرباء)"}]');

-- المستندات المطلوبة لصلة معيّنة: [{name, opt, ready}]
create or replace function grants.company_docs(p_type text, p_rel text) returns jsonb language sql stable
set search_path = core, public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', d->>'n', 'opt', not q.need, 'ready', false) order by q.need desc, i), '[]')
  from grants.company_types t, jsonb_array_elements(t.docs) with ordinality x(d, i),
    lateral (select jsonb_typeof(d->'r') is distinct from 'array' or (d->'r') ? p_rel as need) q
  where t.code = p_type and (q.need or coalesce((d->>'o')::boolean, false))
$$;

-- الموظف الآخر الذي قد يطالب بنفس الواقعة، من بيانات الأسرة المسجّلة (زوج/زوجة للأبناء، أخ/أخت للوالدين) — بالرقم القومي أو الربط
create or replace function grants.company_kin(p_person uuid, p_rel text) returns setof uuid language sql stable
set search_path = core, public, extensions, pg_temp as $$
  with k as (select case when p_rel in ('ابن','ابنة') then array['زوج','زوجة'] when p_rel in ('أب','أم') then array['أخ','أخت'] else '{}'::text[] end r)
  select p.id from core.family_members f join core.persons p on p.id = f.linked_person_id or p.national_id = f.national_id
    where f.person_id = p_person and coalesce(f.active, true) and f.relation = any((select r from k)::text[]) and p.id <> p_person
  union
  select f.person_id from core.family_members f join core.persons me on me.id = p_person and (f.linked_person_id = me.id or f.national_id = me.national_id)
    where coalesce(f.active, true) and f.relation = any((select r from k)::text[]) and f.person_id <> p_person
$$;

create or replace function grants.company_json(p_id uuid) returns jsonb language sql stable
set search_path = core, public, extensions, pg_temp as $$
  select to_jsonb(r) - 'subject_key' - 'co_person_id' || jsonb_build_object('type_name', t.title,
    'person', (select jsonb_build_object('full_name', c.full_name, 'job_id', c.job_id, 'workplace', c.workplace, 'union_org', c.union_org, 'phone', c.phone,
       'gender', p.gender, 'job_title', core.state_at(p.id, 'job_title'))
       from core.person_current c join core.persons p on p.id = c.id where c.id = r.person_id))
  from grants.company_requests r join grants.company_types t on t.code = r.type_code where r.id = p_id
$$;

create or replace function grants.company_apply(p_person uuid, p jsonb, p_actor text) returns uuid language plpgsql
set search_path = core, public, extensions, pg_temp as $$
declare t grants.company_types; fm core.family_members; v_date date := (nullif(p->>'event_date',''))::date;
  v_rel text := nullif(btrim(p->>'relation'),''); v_name text; v_key text; v_grp text[]; v_co uuid; v_id uuid;
  v_job text := nullif(btrim(p->>'co_job'),''); v_norm text;
begin
  select * into t from grants.company_types where code = p->>'type' and active;
  if t.code is null then raise exception 'منحة الشركة غير متاحة لهذا النوع' using errcode = 'check_violation'; end if;
  if v_date is null or v_date > (now() at time zone 'Africa/Cairo')::date then raise exception 'تاريخ الواقعة غير صحيح' using errcode = 'check_violation'; end if;
  if coalesce(core.state_at(p_person, 'member_state'), 'نشط') <> 'نشط' then
    raise exception 'منحة الشركة تُصرف على المرتب للموظفين بالخدمة فقط' using errcode = 'check_violation'; end if;
  if v_rel is null or not (v_rel = any(t.relations)) then
    raise exception 'منحة الشركة لا تشمل صلة «%» في هذه الحالة', coalesce(v_rel, '—') using errcode = 'check_violation'; end if;

  if v_rel = 'العضو' then
    v_name := (select full_name from core.persons where id = p_person); v_key := 'P:' || p_person;
  else
    if nullif(p->>'family_member_id','') is not null then
      select * into fm from core.family_members where id = (p->>'family_member_id')::uuid and person_id = p_person;
      if fm.id is null then raise exception 'فرد الأسرة غير موجود في ملفك' using errcode = 'check_violation'; end if;
      if fm.relation <> v_rel then raise exception 'صلة فرد الأسرة لا تطابق الحالة المختارة' using errcode = 'check_violation'; end if;
    end if;
    v_name := coalesce(fm.full_name, nullif(regexp_replace(btrim(p->>'subject_name'), '\s+', ' ', 'g'), ''));
    if v_name is null then raise exception 'اكتب اسم صاحب الواقعة' using errcode = 'check_violation'; end if;
    -- الوالد/الوالدة حالة واحدة للموظف مهما اختلفت كتابة الاسم
    v_key := case when v_rel in ('أب','أم') then 'K:' || p_person || ':' || v_rel
                  else 'N:' || p_person || ':' || v_rel || ':' || core.norm_ar(v_name) end;
  end if;
  perform pg_advisory_xact_lock(hashtext('grants.company_apply:' || t.code));
  if exists (select 1 from grants.company_requests where type_code = t.code and subject_key = v_key and status not in ('مرفوض','ملغى')) then
    raise exception 'سبق تقديم طلب منحة الشركة لنفس الواقعة — تُصرف مرة واحدة فقط' using errcode = 'check_violation'; end if;

  -- «لأحدهما فقط»: الموظف الآخر المعلن (برقمه الوظيفي) أو المكتشف من بيانات الأسرة، أو أي موظف قدّم عن نفس الاسم والتاريخ
  v_norm := core.norm_ar(v_name);
  if v_rel in ('ابن','ابنة') then v_grp := array['ابن','ابنة']; elsif v_rel in ('أب','أم') then v_grp := array[v_rel]; end if;
  if v_grp is not null then
    if v_job is not null then
      v_co := api.pid_by_job(v_job);
      if v_co = p_person then raise exception 'اكتب الرقم الوظيفي للموظف الآخر وليس رقمك' using errcode = 'check_violation'; end if;
    end if;
    v_co := coalesce(v_co, (select k from grants.company_kin(p_person, v_rel) k limit 1));
    if exists (select 1 from grants.company_requests r where r.type_code = t.code and r.person_id <> p_person and r.status not in ('مرفوض','ملغى')
        and r.subject_relation = any(v_grp)
        and ((core.norm_ar(r.subject_name) = v_norm and r.event_date = v_date and v_norm ~ '^\S+\s+\S+\s+\S+')   -- اسم ثلاثي على الأقل: لا يُمنع موظفان لتشابه اسم أول
          or ((r.person_id = v_co or r.co_person_id = p_person or r.person_id in (select grants.company_kin(p_person, v_rel)))
              and (core.norm_ar(r.subject_name) = v_norm or abs(r.event_date - v_date) <= 3)))) then
      raise exception 'سبق أن قدّم الموظف الآخر (الزوج/الزوجة أو الشقيق) طلباً لنفس الواقعة — منحة الشركة تُصرف لأحدكما فقط' using errcode = 'check_violation'; end if;
    if (v_co is not null or v_job is not null or coalesce((p->>'co')::boolean, false)) and not coalesce((p->>'agree')::boolean, false) then
      raise exception 'أكّد الإقرار بأن الموظف الآخر لم يتقدم ولن يتقدم لصرف نفس المنحة' using errcode = 'check_violation'; end if;
  end if;

  insert into grants.company_requests(req_no, person_id, type_code, event_date, subject_name, subject_relation, family_member_id, subject_key, partner_name,
    amount, docs, co_person_id, co_job, co_name, notes, updated_by)
  values (core.next_doc_no('GRANT_CO', 'شركة', extract(year from v_date)::int), p_person, t.code, v_date, v_name, v_rel, fm.id, v_key,
    case when t.code = 'MARRIAGE' then nullif(btrim(p->>'partner_name'),'') end, t.amount, grants.company_docs(t.code, v_rel), v_co,
    coalesce(v_job, (select job_id from core.persons where id = v_co)), coalesce((select full_name from core.persons where id = v_co), nullif(btrim(p->>'co_name'),'')),
    nullif(btrim(p->>'notes'),''), p_actor)
  returning id into v_id;
  return v_id;
end $$;

create or replace function api.handle_grants_company(p_action text, p jsonb, uid uuid, pid uuid) returns jsonb language plpgsql
set search_path = core, public, extensions, pg_temp as $$
declare a text := uid::text; r grants.company_requests; v_ph text[]; staff boolean := core.can(uid,'grants.review') or core.can(uid,'grants.approve');
  v_id uuid := (nullif(p->>'id',''))::uuid; v_wp text; v_st text; v_docs jsonb; v_on date; today date := (now() at time zone 'Africa/Cairo')::date;
begin
  if p_action = 'GRT_CO_INFO' then
    v_wp := core.state_at(pid, 'workplace');
    return api.ok(jsonb_build_object(
      'types', coalesce((select jsonb_agg(to_jsonb(t) - 'updated_by' - 'updated_at' order by code desc) from grants.company_types t where active), '[]'),
      'contacts', coalesce((select jsonb_agg(to_jsonb(c) - 'updated_by' - 'updated_at' - 'active' - 'sort' || jsonb_build_object('mine', coalesce(c.place = v_wp, false))
          order by (c.place = v_wp) desc nulls last, (c.place is null) desc, c.sort, c.name) from grants.company_contacts c where active), '[]'),
      'eligible', pid is not null and coalesce(core.state_at(pid,'member_state'), 'نشط') = 'نشط', 'workplace', v_wp,
      -- الزوج/الزوجة أو الشقيق الموظف المكتشف من بيانات أسرة العضو نفسه
      'kin', case when pid is null then '{}'::jsonb else jsonb_strip_nulls(jsonb_build_object(
        'child', (select jsonb_build_object('name', q.full_name, 'job', q.job_id) from grants.company_kin(pid,'ابن') k join core.persons q on q.id = k limit 1),
        'parent', (select jsonb_build_object('name', q.full_name, 'job', q.job_id) from grants.company_kin(pid,'أب') k join core.persons q on q.id = k limit 1))) end,
      'items', coalesce((select jsonb_agg(grants.company_json(x.id) order by x.created_at desc) from grants.company_requests x where x.person_id = pid), '[]')));

  elsif p_action = 'GRT_CO_APPLY' then
    if pid is null then return api.err('متاح للأعضاء فقط.'); end if;
    v_id := grants.company_apply(pid, p, a);
    return api.ok(jsonb_build_object('request', grants.company_json(v_id)));

  elsif p_action in ('GRT_CO_DOCS','GRT_CO_STATUS') then
    select * into r from grants.company_requests where id = v_id for update;
    if r.id is null or not (coalesce(r.person_id = pid, false) or staff) then return api.err('الطلب غير موجود.'); end if;
    if p_action = 'GRT_CO_DOCS' then
      if r.status not in ('قيد التجهيز','جاهز للتقديم') then return api.err('لا يمكن تعديل المستندات بعد تقديم الطلب.'); end if;
      select coalesce(jsonb_agg(d || jsonb_build_object('ready', coalesce((p->'ready') @> to_jsonb((i - 1)::int), false)) order by i), '[]') into v_docs
        from jsonb_array_elements(r.docs) with ordinality x(d, i);
      update grants.company_requests set docs = v_docs, updated_at = now(), updated_by = a,
        status = case when exists (select 1 from jsonb_array_elements(v_docs) d where not (d->>'opt')::boolean and not (d->>'ready')::boolean) then 'قيد التجهيز' else 'جاهز للتقديم' end
        where id = r.id;
    else
      v_st := p->>'status'; v_on := coalesce((nullif(p->>'date',''))::date, today);
      if v_on > today or v_on < r.event_date then return api.err('التاريخ غير صحيح.'); end if;
      if v_st = 'مقدَّم للشركة' and r.status in ('قيد التجهيز','جاهز للتقديم') then
        update grants.company_requests set status = v_st, submitted_on = v_on, updated_at = now(), updated_by = a where id = r.id;
      elsif v_st = 'مصروف' and r.status = 'مقدَّم للشركة' then
        if v_on < r.submitted_on then return api.err('تاريخ الصرف قبل تاريخ التقديم.'); end if;
        update grants.company_requests set status = v_st, paid_on = v_on, updated_at = now(), updated_by = a where id = r.id;
      elsif v_st = 'مرفوض' and r.status = 'مقدَّم للشركة' then
        if api.t(p,'reason') is null then return api.err('اكتب سبب الرفض.'); end if;
        update grants.company_requests set status = v_st, reason = api.t(p,'reason'), updated_at = now(), updated_by = a where id = r.id;
      elsif v_st = 'ملغى' and r.status in ('قيد التجهيز','جاهز للتقديم','مقدَّم للشركة') then
        update grants.company_requests set status = v_st, reason = api.t(p,'reason'), updated_at = now(), updated_by = a where id = r.id;
      else return api.err('لا يمكن تغيير حالة الطلب من «' || r.status || '» إلى «' || coalesce(v_st,'—') || '».'); end if;
      -- تغيير من المسئول يصل صاحب الطلب إشعاراً
      if r.person_id is distinct from pid then
        perform core.notify(r.person_id, 'منحة', 'منحة الشركة: ' || v_st, 'طلب رقم ' || r.req_no || coalesce(' — ' || api.t(p,'reason'), ''), '#/grants');
      end if;
    end if;
    return api.ok(jsonb_build_object('request', grants.company_json(r.id)));

  elsif p_action = 'GRT_CO_ADMIN' then
    if not staff then return api.err('غير مسموح.'); end if;
    return api.ok(jsonb_build_object(
      'types', (select jsonb_agg(to_jsonb(t) order by code desc) from grants.company_types t),
      'contacts', coalesce((select jsonb_agg(to_jsonb(c) order by active desc, sort, place nulls first, name) from grants.company_contacts c), '[]'),
      'items', coalesce((select jsonb_agg(grants.company_json(q.id) order by q.created_at desc) from (select id, created_at from grants.company_requests order by created_at desc limit 300) q), '[]'),
      'places', coalesce((select jsonb_agg(w order by w) from (select distinct workplace w from core.person_current where workplace is not null) z), '[]'),
      'canEdit', core.can(uid,'grants.approve')));

  elsif p_action = 'GRT_CO_CONTACT_SAVE' then
    if not staff then return api.err('غير مسموح.'); end if;
    if api.t(p,'name') is null then return api.err('اكتب اسم المسئول.'); end if;
    if coalesce(api.t(p,'phone'), api.t(p,'whatsapp'), api.t(p,'email'), api.t(p,'address')) is null then return api.err('أضف وسيلة تواصل واحدة على الأقل (هاتف أو واتساب أو بريد أو عنوان).'); end if;
    if api.t(p,'email') is not null and api.t(p,'email') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return api.err('البريد الإلكتروني غير صحيح.'); end if;
    v_ph := array(select nullif(translate(coalesce(api.t(p,k),''), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '') from unnest(array['phone','phone2','whatsapp']) with ordinality x(k, i) order by i);
    if array_to_string(v_ph, '') ~ '[^0-9+() -]' then return api.err('أرقام التواصل أرقام فقط.'); end if;
    if v_id is null then insert into grants.company_contacts(name) values (api.t(p,'name')) returning id into v_id; end if;
    update grants.company_contacts set name = api.t(p,'name'), job = api.t(p,'job'), place = api.t(p,'place'), phone = v_ph[1], phone2 = v_ph[2],
      whatsapp = v_ph[3], email = api.t(p,'email'), address = api.t(p,'address'), hours = api.t(p,'hours'), notes = api.t(p,'notes'),
      sort = coalesce((nullif(p->>'sort',''))::int, 0), active = coalesce((p->>'active')::boolean, true), updated_at = now(), updated_by = a where id = v_id;
    if not found then return api.err('المسئول غير موجود.'); end if;
    return api.ok(jsonb_build_object('id', v_id));

  elsif p_action = 'GRT_CO_CONTACT_DEL' then
    if not staff then return api.err('غير مسموح.'); end if;
    delete from grants.company_contacts where id = v_id;
    return api.ok();

  elsif p_action = 'GRT_CO_TYPE_SAVE' then
    if not core.can(uid,'grants.approve') then return api.err('غير مسموح.'); end if;
    if coalesce((nullif(p->>'amount',''))::numeric, 0) <= 0 then return api.err('اكتب مبلغاً صحيحاً.'); end if;
    if jsonb_typeof(p->'rules') is distinct from 'array' or jsonb_typeof(p->'docs') is distinct from 'array' or jsonb_array_length(p->'docs') = 0
      or exists (select 1 from jsonb_array_elements(p->'docs') d where nullif(btrim(d->>'n'),'') is null) then return api.err('الشروط أو المستندات غير مكتملة.'); end if;
    update grants.company_types set amount = (p->>'amount')::numeric, active = coalesce((p->>'active')::boolean, true),
      rules = array(select btrim(x) from jsonb_array_elements_text(p->'rules') x where btrim(x) <> ''),
      docs = (select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('n', btrim(d->>'n'), 'r', case when jsonb_typeof(d->'r') = 'array' and jsonb_array_length(d->'r') > 0 then d->'r' end,
        'o', case when (d->>'o')::boolean then true end)) order by i) from jsonb_array_elements(p->'docs') with ordinality x(d, i)),
      updated_at = now(), updated_by = a where code = p->>'type';
    if not found then return api.err('النوع غير موجود.'); end if;
    return api.ok();
  end if;
  return api.err('عملية غير معروفة: ' || p_action);
end $$;

select core.patch_function('api.handle_grants(text,jsonb,uuid,uuid)'::regprocedure,
  $a$begin
  if p_action = 'GRT_REQ_DOCS' then$a$,
  $b$begin
  if p_action like 'GRT\_CO\_%' then return api.handle_grants_company(p_action, p, uid, pid); end if;
  if p_action = 'GRT_REQ_DOCS' then$b$);

revoke all on all functions in schema grants from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;

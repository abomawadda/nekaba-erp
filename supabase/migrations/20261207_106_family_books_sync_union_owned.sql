-- ci:books-write-approved — موافقة المستخدم 7 ديسمبر: نقل مزامنة الأبناء لملكية النقابة؛ الكتابة في books مقصورة على Kids_JSON لصف الموظف.
-- نقل مزامنة الأبناء (الكتب ↔ أسرة النقابة) إلى ملكية النقابة (schema core) وإصلاح أخطائها.
-- كانت مُنشأة من مستودع we-books (20261205_family_bidirectional_sync) بمُشغّل على core.family_members ودوال في books تكتب في core.
-- القواعد (كما هي): الأبناء فقط (ابن/ابنة)؛ الأقارب في الكتب (rel<>'') لا يُرسلون أبداً؛ بقية الأسرة لا تُمس؛ حذف ابن من الكتب لا يحذفه من النقابة.
-- الإصلاحات:
--   1) الابن المحذوف من الكتب لا يعود: يُعلَّم books_key = 'hidden' فلا يُسحب للكتب ثانية (ويبقى في أسرة النقابة).
--   2) لا تكرار عند تعديل الاسم: مُشغّل BEFORE على books.records يكتب coreId لكل ابن فور ربطه، فالمطابقة بعدها بالمعرّف لا بالاسم.
--      والمطابقة بالاسم لا تشترط ابن/ابنة (الجنس الافتراضي في الكتب «ابن»).
--   3) العزل: أي خطأ في المزامنة لا يمنع حفظ الكتب ولا حفظ أسرة النقابة (يُسجَّل تحذير فقط).

-- ── أدوات تحويل الصف (نسخة النقابة) ──
create or replace function core.books_grade(p_stage text, p_grade text) returns text
language plpgsql immutable set search_path = '' as $$
declare st text := trim(coalesce(p_stage,'')); gr text := trim(coalesce(p_grade,'')); num text := ''; stg text := '';
begin
  if gr = '' then return ''; end if;
  if gr in ('تأسيس','كي جي 1','كي جي 2','1 ابتدائي','2 ابتدائي','3 ابتدائي','4 ابتدائي','5 ابتدائي','6 ابتدائي','1 إعدادي','2 إعدادي','3 إعدادي','1 ثانوي','2 ثانوي','3 ثانوي') then return gr; end if;
  gr := translate(gr, '٠١٢٣٤٥٦٧٨٩', '0123456789');
  if gr ~* 'تأسيس' then return 'تأسيس'; end if;
  if gr ~* '(kg\s*1|كي\s*جي\s*1|أولى?\s*رياض|أول\s*رياض)' then return 'كي جي 1'; end if;
  if gr ~* '(kg\s*2|كي\s*جي\s*2|ثاني\s*رياض|تاني\s*رياض)' then return 'كي جي 2'; end if;
  if gr ~ '[1-6]' then num := substring(gr from '([1-6])');
  elsif gr ~ '(الأول|أول|أولى|اول|اولى)' then num := '1';
  elsif gr ~ '(الثاني|ثاني|ثانية|تانى|تاني|تانية)' then num := '2';
  elsif gr ~ '(الثالث|ثالث|ثالثة|تالت|تالتة)' then num := '3';
  elsif gr ~ '(الرابع|رابع|رابعة)' then num := '4';
  elsif gr ~ '(الخامس|خامس|خامسة)' then num := '5';
  elsif gr ~ '(السادس|سادس|سادسة)' then num := '6'; end if;
  if (gr||' '||st) ~ 'ابتدائ' then stg := 'ابتدائي'; elsif (gr||' '||st) ~ 'إعداد|اعداد' then stg := 'إعدادي'; elsif (gr||' '||st) ~ 'ثانو' then stg := 'ثانوي'; end if;
  if num <> '' and stg = 'ابتدائي' then return num || ' ابتدائي'; end if;
  if num in ('1','2','3') and stg in ('إعدادي','ثانوي') then return num || ' ' || stg; end if;
  return '';
end $$;

create or replace function core.books_stage(p_grade text) returns text
language sql immutable set search_path = '' as $$
  select case when p_grade ~ 'ابتدائ' then 'ابتدائي' when p_grade ~ 'إعداد|اعداد' then 'إعدادي' when p_grade ~ 'ثانو' then 'ثانوي'
              when p_grade in ('تأسيس','كي جي 1','كي جي 2') then 'رياض الأطفال' end;
$$;

-- ── الكتب ← النقابة: يُرجع قائمة الأبناء بعد إضافة coreId (لتُكتب في الكتب) ──
create or replace function core.books_kids_push(p_emp_id text, p_old_json text, p_new_json text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_pid uuid; v_obj jsonb; v_arr jsonb; v_out jsonb := '[]'; k jsonb; v_name text; v_rel text; v_gender text; v_grade text;
        v_id uuid; v_seen uuid[] := '{}'; v_old_ids uuid[] := '{}';
begin
  select id into v_pid from core.persons where job_id = trim(coalesce(p_emp_id,'')) limit 1;
  if v_pid is null or coalesce(trim(p_new_json),'') = '' then return p_new_json; end if;
  begin v_obj := p_new_json::jsonb; exception when others then return p_new_json; end;
  v_arr := v_obj->'kids';
  if v_arr is null or jsonb_typeof(v_arr) <> 'array' then return p_new_json; end if;

  for k in select value from jsonb_array_elements(v_arr) loop
    v_rel := trim(coalesce(k->>'rel','')); v_name := trim(coalesce(k->>'name',''));
    if v_rel <> '' or length(v_name) < 2 then v_out := v_out || jsonb_build_array(k); continue; end if;
    v_gender := case when k->>'gender' = 'g' then 'ابنة' else 'ابن' end;
    v_grade := nullif(trim(coalesce(k->>'grade','')), '');
    v_id := null;
    if coalesce(k->>'coreId','') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      select id into v_id from core.family_members where id = (k->>'coreId')::uuid and person_id = v_pid and relation in ('ابن','ابنة');
    end if;
    if v_id is null then   -- بالاسم أياً كان ابن/ابنة (الجنس في الكتب افتراضياً «ابن»)
      select id into v_id from core.family_members where person_id = v_pid and trim(full_name) = v_name and relation in ('ابن','ابنة')
        and not (id = any(v_seen)) order by (relation = v_gender) desc limit 1;
    end if;
    if v_id is not null then
      update core.family_members set full_name = v_name, relation = v_gender, gender = case when v_gender = 'ابنة' then 'أنثى' else 'ذكر' end,
        edu_grade = coalesce(v_grade, edu_grade), edu_stage = coalesce(core.books_stage(v_grade), edu_stage),
        school_type = coalesce(nullif(trim(coalesce(k->>'type','')),''), school_type), edu_track = coalesce(nullif(trim(coalesce(k->>'track','')),''), edu_track),
        books_key = 'emp:' || p_emp_id, active = true
      where id = v_id and (full_name, relation, coalesce(edu_grade,''), coalesce(books_key,'')) is distinct from (v_name, v_gender, coalesce(v_grade, edu_grade, ''), 'emp:' || p_emp_id);
    else
      insert into core.family_members(person_id, full_name, relation, gender, edu_stage, edu_grade, school_type, edu_track, books_key, active)
      values (v_pid, v_name, v_gender, case when v_gender = 'ابنة' then 'أنثى' else 'ذكر' end, core.books_stage(v_grade), v_grade,
              nullif(trim(coalesce(k->>'type','')),''), nullif(trim(coalesce(k->>'track','')),''), 'emp:' || p_emp_id, true)
      on conflict (person_id, full_name, relation) do update set active = true, books_key = excluded.books_key
      returning id into v_id;
    end if;
    v_seen := v_seen || v_id;
    v_out := v_out || jsonb_build_array(k || jsonb_build_object('coreId', v_id::text));
  end loop;

  -- الأبناء الذين كانوا في الكتب وحُذفوا منها: يبقون في أسرة النقابة لكن لا يُسحبون للكتب ثانية
  begin
    select coalesce(array_agg((e->>'coreId')::uuid), '{}') into v_old_ids
    from jsonb_array_elements(coalesce((nullif(p_old_json,'')::jsonb)->'kids','[]')) e
    where coalesce(e->>'coreId','') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  exception when others then v_old_ids := '{}'; end;
  update core.family_members set books_key = 'hidden'
  where person_id = v_pid and id = any(v_old_ids) and not (id = any(v_seen));

  return jsonb_set(v_obj, '{kids}', v_out)::text;
end $$;

-- ── النقابة ← الكتب: أبناء النقابة الظاهرون (غير المخفيين) + أبناء الكتب غير المربوطين + الأقارب كما هم ──
create or replace function core.books_kids_pull(p_job text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_pid uuid; r books.records%rowtype; v_obj jsonb; v_old jsonb := '[]'; v_keep jsonb := '[]'; v_new jsonb := '[]'; e jsonb; fm record; m jsonb;
        v_year int := extract(year from (now() at time zone 'Africa/Cairo'))::int - case when extract(month from (now() at time zone 'Africa/Cairo')) >= 7 then 0 else 1 end;
        v_grade text; v_ids text[];
begin
  select id into v_pid from core.persons where job_id = p_job limit 1;
  select * into r from books.records where tbl = '03_Employees' and data->>'Emp_ID' = p_job limit 1;
  if v_pid is null or r.id is null then return; end if;
  begin v_obj := nullif(r.data->>'Kids_JSON','')::jsonb; exception when others then v_obj := null; end;
  if v_obj is not null and jsonb_typeof(v_obj->'kids') = 'array' then v_old := v_obj->'kids'; end if;
  if (v_obj->>'y') ~ '^[0-9]{4}$' then v_year := (v_obj->>'y')::int; end if;

  select coalesce(array_agg(id::text), '{}') into v_ids from core.family_members
  where person_id = v_pid and active and relation in ('ابن','ابنة') and coalesce(books_key,'') <> 'hidden';

  for fm in select * from core.family_members where id::text = any(v_ids) order by created_at, id loop
    select x into m from jsonb_array_elements(v_old) x where x->>'coreId' = fm.id::text or (coalesce(x->>'coreId','') = '' and trim(x->>'name') = trim(fm.full_name)) limit 1;
    v_grade := coalesce(nullif(core.books_grade(fm.edu_stage, fm.edu_grade),''), m->>'grade', '');
    v_new := v_new || jsonb_build_array(jsonb_build_object('coreId', fm.id::text, 'name', left(regexp_replace(trim(fm.full_name), '[|<>—]', ' ', 'g'), 30),
      'gender', case when fm.relation = 'ابنة' then 'g' else 'b' end, 'grade', v_grade,
      'type', coalesce(case when fm.school_type in ('حكومي','لغات','أزهر') then fm.school_type end, m->>'type', ''),
      'track', coalesce(left(nullif(trim(fm.edu_track),''),40), m->>'track', ''), 'rel', ''));
  end loop;
  -- ما في الكتب ولا يقابله ابن ظاهر في النقابة يبقى كما هو (أقارب، أو ابن لم يُربط بعد) — إلا المربوط بابن مخفي/محذوف في النقابة
  for e in select value from jsonb_array_elements(v_old) loop
    if coalesce(e->>'rel','') <> '' then v_keep := v_keep || jsonb_build_array(e);
    elsif coalesce(e->>'coreId','') <> '' then
      if not (e->>'coreId' = any(v_ids)) and not exists (select 1 from core.family_members where id::text = e->>'coreId') then
        v_keep := v_keep || jsonb_build_array(e - 'coreId');   -- سجله في النقابة حُذف نهائياً: يبقى في الكتب غير مربوط
      end if;
    elsif not exists (select 1 from jsonb_array_elements(v_new) n where trim(n->>'name') = trim(e->>'name')) then
      v_keep := v_keep || jsonb_build_array(e);
    end if;
  end loop;
  v_new := jsonb_build_object('y', v_year, 'kids', v_new || v_keep);
  if v_new::text is distinct from coalesce(r.data->>'Kids_JSON','') then
    perform set_config('core.family_sync', 'on', true);
    update books.records set data = jsonb_set(data, '{Kids_JSON}', to_jsonb(v_new::text)) where id = r.id and tbl = r.tbl;
    perform set_config('core.family_sync', 'off', true);
  end if;
end $$;

-- ── المُشغّلان (معزولان: الخطأ لا يمنع الحفظ) ──
create or replace function core.trg_books_kids() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.tbl <> '03_Employees' or coalesce(current_setting('core.family_sync', true),'') = 'on'
     or coalesce(current_setting('books.core_sync', true),'') = 'on' then return new; end if;
  if tg_op = 'UPDATE' and coalesce(old.data->>'Kids_JSON','') = coalesce(new.data->>'Kids_JSON','') then return new; end if;
  begin
    perform set_config('core.family_sync', 'on', true);
    new.data := jsonb_set(new.data, '{Kids_JSON}', to_jsonb(core.books_kids_push(new.data->>'Emp_ID',
                  case when tg_op = 'UPDATE' then old.data->>'Kids_JSON' end, new.data->>'Kids_JSON')));
    perform set_config('core.family_sync', 'off', true);
  exception when others then
    perform set_config('core.family_sync', 'off', true);
    raise warning 'مزامنة أبناء الكتب ← النقابة تعذّرت (%): %', new.data->>'Emp_ID', sqlerrm;
  end;
  return new;
end $$;

create or replace function core.trg_family_to_books() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_job text;
begin
  if coalesce(current_setting('core.family_sync', true),'') = 'on' then return null; end if;
  if (tg_op = 'DELETE' and old.relation not in ('ابن','ابنة'))
     or (tg_op <> 'DELETE' and new.relation not in ('ابن','ابنة') and (tg_op = 'INSERT' or old.relation not in ('ابن','ابنة'))) then return null; end if;
  select job_id into v_job from core.persons where id = coalesce(new.person_id, old.person_id);
  if v_job is null then return null; end if;
  begin perform core.books_kids_pull(v_job);
  exception when others then raise warning 'مزامنة أسرة النقابة ← الكتب تعذّرت (%): %', v_job, sqlerrm; end;
  return null;
end $$;

-- إزالة نسخة الكتب واستبدالها
drop trigger if exists push_books_kids_to_core on books.records;
drop trigger if exists sync_core_family_to_books on core.family_members;
drop function if exists core.trg_sync_family_to_books();
drop function if exists books.trg_push_kids_to_core();
drop function if exists books.sync_all_family_bidirectional();
drop function if exists books.push_kids_to_core_for_emp(text, text);
drop function if exists books.pull_family_from_core_for_emp(text);

create trigger books_kids_to_core before insert or update on books.records
  for each row execute function core.trg_books_kids();
create trigger family_to_books after insert or update or delete on core.family_members
  for each row execute function core.trg_family_to_books();

-- ربط الموجود: الأبناء المربوطون سابقاً بمفتاح الاسم يأخذون المفتاح الجديد
update core.family_members set books_key = 'emp:' || split_part(books_key, ':', 2) where books_key like 'emp:%:%';

revoke all on function core.books_kids_push(text,text,text), core.books_kids_pull(text), core.trg_books_kids(), core.trg_family_to_books() from public, anon, authenticated;
revoke all on all functions in schema core from public, anon, authenticated;

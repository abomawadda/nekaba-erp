-- 221: مبادرة الكتب داخل محرّك الأنشطة — نشاط واحد لكل ترم يجمع كل مراحل منصة الكتب (قرار المستخدم 13-12-2026)
--  • قراءة فقط من books.records (06_Phases / 07_Reservations_Header / 08_Reservations_Items) — لا كتابة في books إطلاقاً.
--  • activities.activities.books_term = «العام الدراسي …|الترم …» كما في 06_Phases ⇒ كل مراحل الترم تحت نشاط واحد.
--  • العضو «مشارك» من أول حجز غير ملغى في أي مرحلة (قرار المستخدم)؛ المبالغ تدخل سجل المزايا من فواتير الكتب فقط (benefits.books_savings كما هو).
--  • الحالة تُحسب من المراحل: مرحلة مفتوحة الآن ⇒ «الحجز مفتوح»، كل المراحل مكتملة/مؤرشفة ⇒ «انتهى»، غير ذلك «الحجز مقفول».
--  • لا حجز ولا سداد من المنصة لهذا النشاط (ACT_BOOK يرفض) — الحجز من منصة الكتب مباشرة.

alter table activities.activities add column if not exists books_term text;
create unique index if not exists activities_books_term_uq on activities.activities (books_term) where books_term is not null;
comment on column activities.activities.books_term is 'مبادرة الكتب: «Academic_Year|Term» من books 06_Phases — يجمع كل مراحل الترم في نشاط واحد (قراءة فقط)';

create or replace function activities.bk_num(t text) returns numeric
language sql immutable set search_path to 'pg_temp' as $$
  select case when coalesce(t, '') ~ '^\s*-?\d+(\.\d+)?\s*$' then trim(t)::numeric else 0 end
$$;

create or replace function activities.bk_ts(t text) returns timestamptz
language sql stable set search_path to 'pg_temp' as $$
  select case when coalesce(t, '') ~ '^\d{4}-\d{2}-\d{2}' then (left(replace(t, 'T', ' '), 19))::timestamp at time zone 'Africa/Cairo' end
$$;

-- مراحل الترم الظاهرة (بلا المسودات والمؤرشفة)
create or replace function activities.books_phases(p_term text) returns jsonb
language sql stable set search_path to 'core', 'public', 'pg_temp' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', r.data->>'Phase_ID', 'name', r.data->>'Phase_Name', 'status', r.data->>'Phase_Status',
      'start', activities.bk_ts(r.data->>'Start_DateTime'), 'end', activities.bk_ts(r.data->>'End_DateTime'),
      'delivery', nullif(r.data->>'Delivery_Start_Date', ''))
      order by activities.bk_ts(r.data->>'Start_DateTime'), r.data->>'Phase_ID'), '[]'::jsonb)
  from books.records r
  where r.tbl = '06_Phases' and p_term is not null
    and coalesce(r.data->>'Academic_Year', '') || '|' || coalesce(r.data->>'Term', '') = p_term
    and coalesce(r.data->>'Phase_Status', '') not in ('Draft', 'Archived')
$$;

create or replace function activities.books_status(p_term text) returns text
language plpgsql stable set search_path to 'core', 'public', 'pg_temp' as $$
declare ph jsonb := activities.books_phases(p_term);
begin
  if exists (select 1 from jsonb_array_elements(ph) x where x->>'status' = 'Open'
             and (x->>'start' is null or (x->>'start')::timestamptz <= now()) and (x->>'end' is null or (x->>'end')::timestamptz >= now())) then
    return 'الحجز مفتوح';
  end if;
  if jsonb_array_length(ph) > 0 and not exists (select 1 from jsonb_array_elements(ph) x where x->>'status' not in ('Completed')) then
    return 'انتهى';
  end if;
  return 'الحجز مقفول';
end $$;

-- موعد غلق المرحلة المفتوحة الآن (للعدّ التنازلي في واجهة العضو)
create or replace function activities.books_close(p_term text) returns timestamptz
language sql stable set search_path to 'core', 'public', 'pg_temp' as $$
  select min((x->>'end')::timestamptz) from jsonb_array_elements(activities.books_phases(p_term)) x
  where x->>'status' = 'Open' and x->>'end' is not null and (x->>'end')::timestamptz >= now()
$$;

-- سطور كتب الترم (غير الملغاة) — مفتاح الموظف = core.persons.job_id
create or replace function activities.books_lines(p_term text) returns table(emp text, phase text, st text, req numeric, alloc numeric, deliv numeric, amount numeric)
language sql stable set search_path to 'core', 'public', 'pg_temp' as $$
  select coalesce(nullif(i.emp_id, ''), i.data->>'Emp_ID'), i.data->>'Phase_ID', coalesce(i.data->>'Allocation_Status', ''),
         activities.bk_num(i.data->>'Requested_Qty'), activities.bk_num(i.data->>'Allocated_Qty'), activities.bk_num(i.data->>'Delivered_Qty'),
         activities.bk_num(i.data->>'Total_Emp_Line_Amount')
  from books.records i
  join books.records h on h.tbl = '07_Reservations_Header' and h.data->>'Res_ID' = i.data->>'Res_ID' and coalesce(h.data->>'Res_Status', '') <> 'Cancelled'
  where i.tbl = '08_Reservations_Items' and coalesce(i.data->>'Allocation_Status', '') not like 'Cancelled%'
    and i.data->>'Phase_ID' in (select x->>'id' from jsonb_array_elements(activities.books_phases(p_term)) x)
$$;

-- حجز العضو في الترم مرحلةً مرحلة (null إن لم يحجز) — السطر المرحَّل يُعدّ في مرحلته الجديدة فقط
create or replace function activities.books_my(p_term text, p_person uuid) returns jsonb
language plpgsql stable set search_path to 'core', 'public', 'pg_temp' as $$
declare v_job text; r jsonb;
begin
  select job_id into v_job from core.persons where id = p_person;
  if v_job is null or p_term is null then return null; end if;
  with l as (select * from activities.books_lines(p_term) where emp = v_job),
  ph as (select x->>'id' id, x->>'name' nm, x->>'status' st, ord from jsonb_array_elements(activities.books_phases(p_term)) with ordinality t(x, ord))
  select case when exists (select 1 from l) then jsonb_build_object(
      'phases', (select jsonb_agg(jsonb_build_object('id', ph.id, 'name', ph.nm, 'status', ph.st,
                   'books', (select coalesce(sum(req), 0) from l where l.phase = ph.id),
                   'carried', (select coalesce(sum(req - deliv), 0) from l where l.phase = ph.id and l.st = 'Carried_Forward'),
                   'delivered', (select coalesce(sum(deliv), 0) from l where l.phase = ph.id)) order by ph.ord)
                 from ph where exists (select 1 from l where l.phase = ph.id)),
      'books', (select coalesce(sum(req), 0) from l where st <> 'Carried_Forward'),
      'delivered', (select coalesce(sum(deliv), 0) from l),
      'remaining', greatest((select coalesce(sum(req), 0) from l where st <> 'Carried_Forward') - (select coalesce(sum(deliv), 0) from l), 0),
      'amount', (select coalesce(sum(amount), 0) from l where st <> 'Carried_Forward')) end
  into r;
  return r;
end $$;

-- إحصاء مجمّع لكل مرحلة (للإدارة فقط — بلا بيانات شخصية)
create or replace function activities.books_stats(p_term text) returns jsonb
language sql stable set search_path to 'core', 'public', 'pg_temp' as $$
  with l as (select * from activities.books_lines(p_term))
  select jsonb_build_object(
    'members', (select count(distinct emp) from l),
    'books', (select coalesce(sum(req), 0) from l where st <> 'Carried_Forward'),
    'delivered', (select coalesce(sum(deliv), 0) from l),
    'phases', coalesce((select jsonb_agg(jsonb_build_object('id', x->>'id', 'name', x->>'name', 'status', x->>'status',
        'members', (select count(distinct emp) from l where l.phase = x->>'id'),
        'books', (select coalesce(sum(req), 0) from l where l.phase = x->>'id'),
        'carried', (select coalesce(sum(req - deliv), 0) from l where l.phase = x->>'id' and l.st = 'Carried_Forward'),
        'delivered', (select coalesce(sum(deliv), 0) from l where l.phase = x->>'id')))
      from jsonb_array_elements(activities.books_phases(p_term)) x), '[]'::jsonb))
$$;

-- ACT_LIST: الحالة والمشاركة لنشاط الكتب من المنصة
select core.patch_function('api.handle_activities(text,jsonb,uuid,uuid)'::regprocedure,
$a$'title', ac.title, 'location', ac.location, 'start_date', ac.start_date, 'status', ac.status, 'end_date', ac.end_date,$a$,
$b$'title', ac.title, 'location', ac.location, 'start_date', ac.start_date,
        'status', case when ac.books_term is not null then activities.books_status(ac.books_term) else ac.status end, 'end_date', ac.end_date,$b$);

select core.patch_function('api.handle_activities(text,jsonb,uuid,uuid)'::regprocedure,
$a$'myStatus', (select status from activities.bookings where activity_id = ac.id and person_id = pid and status <> 'ملغى'),$a$,
$b$'myStatus', coalesce((select status from activities.bookings where activity_id = ac.id and person_id = pid and status <> 'ملغى'),
          case when ac.books_term is not null and activities.books_my(ac.books_term, pid) is not null then 'مؤكد' end),
        'books', ac.books_term is not null, 'myBooks', case when ac.books_term is not null then activities.books_my(ac.books_term, pid) end,$b$);

select core.patch_function('api.handle_activities(text,jsonb,uuid,uuid)'::regprocedure,
$a$'booking_close', ac.booking_close,$a$,
$b$'booking_close', case when ac.books_term is not null then activities.books_close(ac.books_term) else ac.booking_close end,$b$);

-- ACT_GET: مراحل الترم وحجز العضو، والإحصاء المجمّع للإدارة
select core.patch_function('api.handle_activities(text,jsonb,uuid,uuid)'::regprocedure,
$a$    if r is null then return api.err('النشاط غير موجود.'); end if;$a$,
$b$    if r is null then return api.err('النشاط غير موجود.'); end if;
    if exists (select 1 from activities.activities where id = v_act and books_term is not null) then
      r := r || (select jsonb_build_object('status', activities.books_status(ac.books_term), 'books', true, 'booking_close', activities.books_close(ac.books_term),
                   'myBooks', activities.books_my(ac.books_term, pid), 'phases', activities.books_phases(ac.books_term))
                 || case when core.can(uid,'activities.manage') then jsonb_build_object('booksStats', activities.books_stats(ac.books_term)) else '{}'::jsonb end
                 from activities.activities ac where ac.id = v_act);
    end if;$b$);

-- ACT_BOOK: الحجز في مبادرة الكتب من منصة الكتب فقط
select core.patch_function('api.handle_activities(text,jsonb,uuid,uuid)'::regprocedure,
$a$  elsif p_action = 'ACT_BOOK' then$a$,
$b$  elsif p_action = 'ACT_BOOK' then
    if exists (select 1 from activities.activities where id = v_act and books_term is not null) then
      return api.err('الحجز في مبادرة الكتب من منصة الكتب مباشرة.');
    end if;$b$);

-- نشاط الترم الثاني 2026 (العام الدراسي 2026 - 2027) — إدراج بلا إشعار (مُشغّل الإعلان على تحديث الحالة فقط)
insert into activities.activities(code, kind, title, description, location, start_date, status, capacity, books_term, created_by)
select core.next_doc_no('ACTIVITY', 'ACT', 2026), 'فعالية', 'مبادرة الكتب ترم ثاني 2026',
       'حجز كتب الترم الثاني لأبناء الأعضاء — العام الدراسي 2026/2027. الحجز والسداد والاستلام من منصة الكتب، وقد يكون على أكثر من مرحلة؛ ما لم يتوفر في مرحلة يُرحَّل للتالية.',
       'مقر النقابة', '2026-12-13', 'الحجز مفتوح', 1, 'العام الدراسي 2026 - 2027|الترم الثاني', 'migration-221'
where not exists (select 1 from activities.activities where books_term = 'العام الدراسي 2026 - 2027|الترم الثاني');

revoke all on all functions in schema api from public, anon, authenticated;
revoke all on all functions in schema activities from public, anon, authenticated;

-- 222: مقترحا مبادرة الكتب (موافقة المستخدم 13-12-2026)
--  (1) إشعار عام للأعضاء عند فتح مرحلة كتب جديدة: activities.books_announce() كل 30 دقيقة؛ كل مرحلة تُعلَن مرة واحدة
--      (activities.books_phase_notices). المرحلة PH-01 الحالية تُسجَّل «معلَنة» بلا إرسال (الإرسال لها بقرار المستخدم).
--  (2) إنشاء نشاط ترم كتب من شاشة الإدارة: ACT_BOOKS_TERMS (الأترام المتاحة في منصة الكتب وربطها) و
--      ACT_BOOKS_TERM_CREATE {term, title} — لمن له activities.manage. قراءة فقط من books.

create table if not exists activities.books_phase_notices (
  phase_id text primary key,
  activity_id uuid references activities.activities(id) on delete set null,
  notified_at timestamptz not null default now(),
  sent boolean not null default true
);
alter table activities.books_phase_notices enable row level security;
comment on table activities.books_phase_notices is 'مراحل منصة الكتب التي أُعلن عن فتحها (مرة واحدة لكل مرحلة)';

insert into activities.books_phase_notices(phase_id, activity_id, sent)
select x->>'id', a.id, false
from activities.activities a, jsonb_array_elements(activities.books_phases(a.books_term)) x
where a.books_term is not null and x->>'status' = 'Open'
on conflict (phase_id) do nothing;

create or replace function activities.books_announce() returns integer
language plpgsql security definer set search_path to 'core', 'public', 'pg_temp' as $$
declare r record; n int := 0;
begin
  for r in
    select a.id, a.title, x->>'id' phase_id, x->>'name' phase_name, (x->>'end')::timestamptz end_at
    from activities.activities a, jsonb_array_elements(activities.books_phases(a.books_term)) x
    where a.books_term is not null and a.status <> 'ملغى' and x->>'status' = 'Open'
      and (x->>'start' is null or (x->>'start')::timestamptz <= now()) and (x->>'end' is null or (x->>'end')::timestamptz >= now())
      and not exists (select 1 from activities.books_phase_notices n where n.phase_id = x->>'id')
  loop
    insert into activities.books_phase_notices(phase_id, activity_id) values (r.phase_id, r.id) on conflict do nothing;
    if found then
      perform core.notify(null, 'إعلان', '📚 اتفتح حجز الكتب: ' || r.title,
        coalesce(r.phase_name, 'مرحلة جديدة') || case when r.end_at is not null then ' — الحجز حتى ' || to_char(r.end_at at time zone 'Africa/Cairo', 'YYYY-MM-DD') else '' end,
        '#/trip/' || r.id);
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

select cron.schedule('books-phase-announce', '*/30 * * * *', $c$select activities.books_announce()$c$)
where not exists (select 1 from cron.job where jobname = 'books-phase-announce');

-- الأترام المتاحة في منصة الكتب (كل الحالات عدا المؤرشفة) + الاسم المقترح + النشاط المرتبط
create or replace function activities.books_terms() returns jsonb
language sql stable set search_path to 'core', 'public', 'pg_temp' as $$
  with t as (
    select coalesce(data->>'Academic_Year', '') || '|' || coalesce(data->>'Term', '') term, data->>'Academic_Year' yr, data->>'Term' trm,
           count(*) phases, min(activities.bk_ts(data->>'Start_DateTime')) first_start
    from books.records where tbl = '06_Phases' and coalesce(data->>'Phase_Status', '') <> 'Archived'
    group by 1, 2, 3)
  select coalesce(jsonb_agg(jsonb_build_object('term', t.term, 'year', t.yr, 'termName', t.trm, 'phases', t.phases,
      'start', (t.first_start at time zone 'Africa/Cairo')::date,
      'suggested', 'مبادرة الكتب ترم ' || case when t.trm like '%الأول%' or t.trm like '%أول%' then 'أول' when t.trm like '%الثاني%' or t.trm like '%ثاني%' then 'ثاني' else coalesce(t.trm, '') end
                   || coalesce(' ' || substring(t.yr from '(\d{4})'), ''),
      'activity', (select jsonb_build_object('id', a.id, 'title', a.title) from activities.activities a where a.books_term = t.term))
      order by t.first_start desc nulls last), '[]'::jsonb)
  from t
$$;

select core.patch_function('api.handle_activities(text,jsonb,uuid,uuid)'::regprocedure,
$a$  if p_action = 'ACT_LIST' then$a$,
$b$  if p_action = 'ACT_BOOKS_TERMS' then
    if not core.can(uid,'activities.manage') then return api.err('غير مسموح.'); end if;
    return api.ok(jsonb_build_object('items', activities.books_terms()));
  elsif p_action = 'ACT_BOOKS_TERM_CREATE' then
    if not core.can(uid,'activities.manage') then return api.err('غير مسموح.'); end if;
    declare v_term text := api.t(p,'term'); v_title text := api.t(p,'title'); v_start date; v_new uuid;
    begin
      if v_term is null or v_title is null then return api.err('اختار الترم واكتب اسم النشاط.'); end if;
      if not exists (select 1 from jsonb_array_elements(activities.books_terms()) bt where bt->>'term' = v_term) then
        return api.err('الترم غير موجود في منصة الكتب.');
      end if;
      if exists (select 1 from activities.activities where books_term = v_term) then return api.err('لهذا الترم نشاط بالفعل.'); end if;
      select coalesce((bt->>'start')::date, (now() at time zone 'Africa/Cairo')::date) into v_start
        from jsonb_array_elements(activities.books_terms()) bt where bt->>'term' = v_term;
      insert into activities.activities(code, kind, title, description, location, start_date, status, capacity, books_term, created_by)
      values (core.next_doc_no('ACTIVITY', 'ACT', extract(year from v_start)::int), 'فعالية', v_title,
              'حجز كتب ' || split_part(v_term, '|', 2) || ' لأبناء الأعضاء — ' || split_part(v_term, '|', 1)
                || '. الحجز والسداد والاستلام من منصة الكتب، وقد يكون على أكثر من مرحلة؛ ما لم يتوفر في مرحلة يُرحَّل للتالية.',
              'مقر النقابة', v_start, 'الحجز مقفول', 1, v_term, uid::text)
      returning id into v_new;
      return api.ok(jsonb_build_object('activity', jsonb_build_object('id', v_new, 'title', v_title)));
    end;
  elsif p_action = 'ACT_LIST' then$b$);

revoke all on all functions in schema api from public, anon, authenticated;
revoke all on all functions in schema activities from public, anon, authenticated;

-- منطقية التواريخ على الخادم: لا يسبق تاريخٌ تاريخاً يجب أن يليه.
-- مسموح إدخال أنشطة/اجتماعات سابقة (المنظومة بدأت بعد انطلاق الدورة) طالما داخل الدورة.
create or replace function core.chk_dates() returns trigger language plpgsql as $f$
declare t record; m date;
begin
  if tg_table_schema = 'activities' and tg_table_name = 'activities' then
    if new.booking_open is not null and new.booking_close is not null and new.booking_close < new.booking_open then
      raise exception 'تاريخ غلق الحجز يسبق تاريخ فتحه'; end if;
    if new.booking_close is not null and new.booking_close::date > coalesce(new.end_date, new.start_date) then
      raise exception 'غلق الحجز لا يكون بعد انتهاء النشاط'; end if;
  elsif tg_table_name = 'summer_seasons' then
    if new.apply_open is not null and new.apply_close is not null and new.apply_close < new.apply_open then
      raise exception 'آخر موعد للتقديم يسبق بدايته'; end if;
  elsif tg_table_name = 'dev_offers' then
    if new.order_open is not null and new.order_close is not null and new.order_close < new.order_open then
      raise exception 'آخر موعد للحجز يسبق بدايته'; end if;
  elsif tg_table_name = 'terms' then
    if new.election_date is not null and new.election_date > new.start_date then
      raise exception 'تاريخ الانتخاب لا يكون بعد بداية الدورة'; end if;
    if new.approval_date is not null and new.election_date is not null and new.approval_date < new.election_date then
      raise exception 'تاريخ الاعتماد يسبق تاريخ الانتخاب'; end if;
  elsif tg_table_name = 'meetings' then
    select * into t from governance.terms where id = new.term_id;
    if found and (new.meeting_date < t.start_date or new.meeting_date > coalesce(t.end_date, 'infinity'::date)) then
      raise exception 'تاريخ الاجتماع خارج مدة الدورة (% — %)', t.start_date, coalesce(t.end_date::text, 'مفتوحة'); end if;
  elsif tg_table_name = 'decisions' then
    select meeting_date into m from governance.meetings where id = new.meeting_id;
    if m is not null and (new.due_date < m or new.executed_at::date < m) then
      raise exception 'مواعيد تنفيذ القرار لا تسبق تاريخ الاجتماع (%)', m; end if;
  elsif tg_table_name = 'requests' then
    if new.event_date > current_date then raise exception 'تاريخ الواقعة لا يكون في المستقبل'; end if;
  end if;
  return new;
end $f$;

do $d$ declare r text; begin
  foreach r in array array['activities.activities','activities.summer_seasons','activities.dev_offers',
    'governance.terms','governance.meetings','governance.decisions','grants.requests'] loop
    execute format('drop trigger if exists trg_chk_dates on %s', r);
    execute format('create trigger trg_chk_dates before insert or update on %s for each row execute function core.chk_dates()', r);
  end loop;
end $d$;

revoke all on all functions in schema core from public, anon, authenticated;

-- تحويل طلب اشتراك غير الموظفين إلى حجز فعلي بسعر غير الأعضاء — دفتر مستقل تماماً:
-- لا قيود ولا سندات ولا أثر على finance/treasury/benefits (لا يظهر في الميزانية أو الميزان أو أي تقرير مالي للصندوق والنقابة).
alter table activities.guest_requests drop constraint if exists guest_requests_status_check;
alter table activities.guest_requests add constraint guest_requests_status_check check (status in ('جديد','مقبول','مؤكد','مرفوض','ملغى'));
alter table activities.guest_requests add column if not exists booking_no text unique,
  add column if not exists amount numeric(12,2) not null default 0 check (amount >= 0),
  add column if not exists paid numeric(12,2) not null default 0,
  add column if not exists decided_at timestamptz;
create table if not exists activities.guest_payments (
  id uuid primary key default gen_random_uuid(),
  receipt_no text unique not null,
  request_id uuid not null references activities.guest_requests(id),
  kind text not null default 'سداد' check (kind in ('سداد','رد')),
  amount numeric(12,2) not null check (amount > 0), method text not null default 'نقدي',
  notes text, received_by text, at timestamptz not null default now());
alter table activities.guest_payments enable row level security;
create sequence if not exists activities.guest_booking_seq;
create sequence if not exists activities.guest_receipt_seq;

-- مقاعد غير الأعضاء المقبولة تُحتسب من سعة النشاط
create or replace function activities.seats_used(p_act uuid) returns integer
language sql stable set search_path = core, public, extensions, pg_temp as $f$
  select (select coalesce(count(*), 0)::int from activities.booking_people bp join activities.bookings b on b.id = bp.booking_id
  where b.activity_id = p_act and b.status in ('بانتظار السداد','مؤكد','منتهٍ') and bp.takes_seat)
  + (select coalesce(sum(1 + companions), 0)::int from activities.guest_requests where activity_id = p_act and status in ('مقبول','مؤكد'))
$f$;

create or replace function api.handle_guests(p_action text, p jsonb, uid uuid, gid uuid) returns jsonb
language plpgsql security definer set search_path = api, core, activities, public as $f$
declare g core.guests; r activities.guest_requests; a activities.activities; amt numeric; n int; v_no text;
begin
  if p_action like 'GST\_ADM\_%' then
    if not core.can(uid, 'activities.manage') then return api.err('غير مسموح.'); end if;
    if p_action = 'GST_ADM_LIST' then
      return api.ok(jsonb_build_object(
        'requests', coalesce((select jsonb_agg(jsonb_build_object('id', r2.id, 'status', r2.status, 'companions', r2.companions, 'notes', r2.notes, 'created_at', r2.created_at,
            'booking_no', r2.booking_no, 'amount', r2.amount, 'paid', r2.paid, 'activity', a2.title, 'activity_id', a2.id, 'start_date', a2.start_date,
            'unit_price', (select min(full_price) from activities.price_categories where activity_id = a2.id),
            'member_no', g2.member_no, 'name', g2.full_name, 'phone', g2.phone, 'category', g2.category, 'org', g2.org,
            'payments', coalesce((select jsonb_agg(jsonb_build_object('receipt_no', gp.receipt_no, 'kind', gp.kind, 'amount', gp.amount, 'method', gp.method, 'at', gp.at) order by gp.at)
               from activities.guest_payments gp where gp.request_id = r2.id), '[]'))
            order by a2.start_date, r2.booking_no nulls last, g2.member_no)
          from activities.guest_requests r2 join activities.activities a2 on a2.id = r2.activity_id join core.guests g2 on g2.id = r2.guest_id), '[]'),
        'totals', (select jsonb_build_object('due', coalesce(sum(amount) filter (where status in ('مقبول','مؤكد')), 0), 'paid', coalesce(sum(paid), 0)) from activities.guest_requests),
        'guests', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'member_no', member_no, 'category', category, 'name', full_name, 'phone', phone, 'org', org, 'active', active, 'created_at', created_at, 'last_login', last_login)
            order by member_no) from core.guests), '[]')));
    end if;
    select * into r from activities.guest_requests where id = (p->>'id')::uuid for update;
    if r.id is null and p_action <> 'GST_ADM_TOGGLE' then return api.err('الطلب غير موجود.'); end if;
    if p_action = 'GST_ADM_DECIDE' then
      if r.status <> 'جديد' then return api.err('تم البت في هذا الطلب.'); end if;
      if p->>'status' = 'مرفوض' then update activities.guest_requests set status = 'مرفوض', decided_by = uid::text, decided_at = now() where id = r.id; return api.ok('{}'); end if;
      if p->>'status' <> 'مقبول' then return api.err('قرار غير صالح.'); end if;
      select * into a from activities.activities where id = r.activity_id;
      if a.capacity - activities.seats_used(a.id) < 1 + r.companions then return api.err('لا توجد مقاعد كافية.'); end if;
      amt := coalesce(nullif(p->>'amount','')::numeric, (select min(full_price) from activities.price_categories where activity_id = a.id) * (1 + r.companions), 0);
      n := nextval('activities.guest_booking_seq');
      v_no := 'GB-' || to_char(now(),'YYYY') || '-' || lpad(n::text, 5, '0');
      update activities.guest_requests set status = case when amt = 0 then 'مؤكد' else 'مقبول' end, amount = amt, booking_no = v_no,
        decided_by = uid::text, decided_at = now() where id = r.id;
      return api.ok(jsonb_build_object('booking_no', v_no, 'amount', amt));
    elsif p_action = 'GST_ADM_PAY' then
      if r.status not in ('مقبول','مؤكد') then return api.err('الحجز غير مقبول.'); end if;
      amt := nullif(p->>'amount','')::numeric;
      if amt is null or amt <= 0 or amt > r.amount - r.paid then return api.err('المبلغ يتجاوز المتبقي (' || (r.amount - r.paid) || ').'); end if;
      v_no := 'GR-' || to_char(now(),'YYYY') || '-' || lpad(nextval('activities.guest_receipt_seq')::text, 5, '0');
      insert into activities.guest_payments(receipt_no, request_id, amount, method, notes, received_by) values (v_no, r.id, amt, coalesce(nullif(p->>'method',''),'نقدي'), nullif(p->>'notes',''), uid::text);
      update activities.guest_requests set paid = paid + amt, status = case when paid + amt >= amount then 'مؤكد' else status end where id = r.id;
      return api.ok(jsonb_build_object('receipt_no', v_no));
    elsif p_action = 'GST_ADM_CANCEL' then
      if r.status not in ('مقبول','مؤكد') then return api.err('لا يُلغى إلا حجز مقبول.'); end if;
      if r.paid > 0 then
        insert into activities.guest_payments(receipt_no, request_id, kind, amount, notes, received_by)
          values ('GR-' || to_char(now(),'YYYY') || '-' || lpad(nextval('activities.guest_receipt_seq')::text, 5, '0'), r.id, 'رد', r.paid, nullif(p->>'notes',''), uid::text);
      end if;
      update activities.guest_requests set status = 'ملغى', paid = 0 where id = r.id;
      return api.ok('{}');
    elsif p_action = 'GST_ADM_TOGGLE' then
      update core.guests set active = not active where id = (p->>'id')::uuid; return api.ok('{}');
    end if;
    return api.err('إجراء غير معروف.');
  end if;

  select * into g from core.guests where id = gid and active;
  if g.id is null then return api.err('هذه الخدمة لحسابات الفعاليات فقط.'); end if;
  if p_action = 'GST_ME' then
    return api.ok(jsonb_build_object('guest', jsonb_build_object('member_no', g.member_no, 'name', g.full_name, 'category', g.category, 'org', g.org, 'phone', g.phone)));
  elsif p_action = 'GST_EVENTS' then
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object('id', a2.id, 'kind', a2.kind, 'title', a2.title, 'location', a2.location,
        'description', a2.description, 'start_date', a2.start_date, 'end_date', a2.end_date, 'booking_close', a2.booking_close, 'status', a2.status,
        'seatsLeft', greatest(a2.capacity - activities.seats_used(a2.id), 0),
        'price', (select min(full_price) from activities.price_categories where activity_id = a2.id),
        'myStatus', gr.status, 'bookingNo', gr.booking_no, 'amount', gr.amount, 'paid', gr.paid, 'companions', gr.companions) order by a2.start_date)
      from activities.activities a2 left join activities.guest_requests gr on gr.activity_id = a2.id and gr.guest_id = g.id
      where (a2.status = 'الحجز مفتوح' and a2.start_date >= current_date) or (gr.id is not null and gr.status in ('مقبول','مؤكد') and a2.start_date >= current_date - 30)), '[]')));
  elsif p_action = 'GST_REQUEST' then
    if not exists (select 1 from activities.activities where id = (p->>'activityId')::uuid and status = 'الحجز مفتوح' and start_date >= current_date) then
      return api.err('الفعالية غير متاحة للحجز.'); end if;
    insert into activities.guest_requests(activity_id, guest_id, companions, notes)
      values ((p->>'activityId')::uuid, g.id, coalesce(nullif(p->>'companions','')::int, 0), nullif(p->>'notes',''))
      on conflict (activity_id, guest_id) do update set status = 'جديد', companions = excluded.companions, notes = excluded.notes, amount = 0, paid = 0, booking_no = null
        where activities.guest_requests.status in ('ملغى','مرفوض');
    return api.ok('{}');
  elsif p_action = 'GST_CANCEL' then
    update activities.guest_requests set status = 'ملغى' where activity_id = (p->>'activityId')::uuid and guest_id = g.id and status = 'جديد';
    return api.ok('{}');
  end if;
  return api.err('إجراء غير معروف.');
end $f$;

revoke all on all functions in schema api from public, anon, authenticated;

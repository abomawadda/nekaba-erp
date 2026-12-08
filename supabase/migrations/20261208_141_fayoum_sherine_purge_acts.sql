-- 1) شيرين (79274) مشرفة معفاة مثل العراقي: مقعدها 0 + 3 أسرة مدعومة ×500 + 6 مرافقين ×700 = 5,700
do $$
declare v_b uuid; i int;
begin
  select b.id into v_b from activities.bookings b join activities.activities a on a.id = b.activity_id
  where a.code = 'ACT-2026-00005' and b.person_id = api.pid_by_job('79274');
  if v_b is null then raise exception 'حجز شيرين غير موجود'; end if;
  delete from activities.booking_people where booking_id = v_b;
  insert into activities.booking_people(booking_id, seq, full_name, relation, category, price, full_price, takes_seat, attended)
  select v_b, 1, p.full_name, 'العضو (مشرف)', 'M', 0, 700, true, true from core.persons p where p.id = api.pid_by_job('79274');
  for i in 1..3 loop insert into activities.booking_people(booking_id, seq, full_name, relation, category, price, full_price, takes_seat, attended)
    values (v_b, 1 + i, 'فرد أسرة '||i, 'أسرة', 'C', 500, 700, true, true); end loop;
  for i in 1..6 loop insert into activities.booking_people(booking_id, seq, full_name, relation, category, price, full_price, takes_seat, attended)
    values (v_b, 4 + i, 'مرافق '||i, 'مرافق', 'C', 700, 700, true, true); end loop;
  update activities.bookings set total = 5700, paid = 5700 where id = v_b;
end $$;

-- 2) حذف باقي الأنشطة (ستُعاد إضافتها بآلية رحلة الفيوم): إفطار رمضان 2025 وإفطار رمضان 2026 (مسودة)
--    مع مزايا ACTBULK المرتبطة بها (حتى لا تتكرر عند إعادة الإضافة) ومراكز تكلفتها غير المستخدمة.
do $$
declare ids uuid[]; codes text[];
begin
  select array_agg(id), array_agg(code) into ids, codes from activities.activities where code in ('ACT-2025-00001','ACT-2026-00004');
  if exists (select 1 from activities.payments p join activities.bookings b on b.id = p.booking_id where b.activity_id = any(ids))
     or exists (select 1 from treasury.settlements where activity_id = any(ids)) then
    raise exception 'توجد مدفوعات أو تسويات مالية مرتبطة — لن يُحذف شيء';
  end if;
  delete from benefits.ledger l where exists (select 1 from unnest(ids) x where l.source_ref like '%' || x::text || '%');
  delete from activities.bookings where activity_id = any(ids);
  delete from activities.activities where id = any(ids);
  delete from finance.cost_centers c where c.code = any(codes)
    and not exists (select 1 from finance.lines where cost_center = c.code)
    and not exists (select 1 from treasury.cheques where cost_center = c.code)
    and not exists (select 1 from treasury.receipts where cost_center = c.code)
    and not exists (select 1 from treasury.payment_requests where cost_center = c.code);
end $$;

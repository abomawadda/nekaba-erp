-- مبادرة الكتب الخارجية ترم ثاني 2025 (2026-01-15) كنشاط مغلق في الأنشطة والرحلات — سجل تاريخي فقط
-- المستفيدون والمبالغ مأخوذة من توزيع المزايا القائم (past_events id=12، مرجع EV:12): حجز لكل عضو، الدعم = قيمة الخصم.
-- بلا مدفوعات من الصندوق ولا قيود ولا مركز تكلفة ولا إشعارات، ولا يضيف مزايا جديدة.
alter table activities.activities disable trigger activity_cost_center;
do $$
declare v_act uuid; v_ev bigint := 12; r record; v_b uuid; v_n int;
begin
  if exists (select 1 from activities.activities where title = 'مبادرة الكتب الخارجية ترم ثاني 2025') then return; end if;
  select count(*) into v_n from benefits.ledger where source_module = 'الأنشطة' and source_ref = 'EV:' || v_ev and status = 'فعّالة';
  if v_n = 0 then raise exception 'توزيع EV:% غير موجود', v_ev; end if;
  insert into activities.activities(code, kind, title, description, location, start_date, end_date, booking_open, booking_close,
    status, capacity, max_companions, no_fund, notes)
  values (core.next_doc_no('ACTIVITY','ACT',2026), 'فعالية', 'مبادرة الكتب الخارجية ترم ثاني 2025',
    'مبادرة الكتب الخارجية — الترم الثاني 2025 (2026): خصم على الكتب الخارجية يُسجَّل دعماً عينياً لكل عضو.',
    'مقر النقابة', '2026-01-15', '2026-01-15', '2026-01-15', '2026-01-15', 'مغلق', v_n, 0, true,
    'سجل تاريخي مُدخل لاحقاً وفق التقرير التجميعي لخصومات حجز الكتب 2026 (ترم ثاني 2025) — الدعم مسجل في سجل المزايا (EV:' || v_ev || ') دون قيود مالية.')
  returning id into v_act;
  insert into activities.price_categories(activity_id, code, label, applies_to, full_price, member_price, takes_seat, sort)
  values (v_act, 'M', 'العضو', 'العضو', 0, 0, true, 1);
  for r in select l.person_id, l.amount, p.full_name from benefits.ledger l join core.persons p on p.id = l.person_id
           where l.source_module = 'الأنشطة' and l.source_ref = 'EV:' || v_ev and l.status = 'فعّالة' order by p.full_name loop
    insert into activities.bookings(booking_no, activity_id, person_id, status, eligible, total, subsidy, paid, terms, created_at)
    values (core.next_doc_no('BOOKING','حجز',2026), v_act, r.person_id, 'منتهٍ', true, r.amount, r.amount, 0,
      '{"accepted":true,"historical":true}'::jsonb, '2026-01-15') returning id into v_b;
    insert into activities.booking_people(booking_id, seq, full_name, relation, category, price, full_price, takes_seat, attended)
    values (v_b, 1, r.full_name, 'العضو', 'M', 0, r.amount, true, true);
  end loop;
end $$;
alter table activities.activities enable trigger activity_cost_center;

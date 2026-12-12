-- إدراج مبادرتي الكتب الخارجية: ترم أول 2025 (2025-08-01 / EV:14) وترم ثاني 2023 (2024-01-15 / EV:15)
-- كنشاطين مغلقين في الأنشطة والرحلات — سجل تاريخي فقط بلا مدفوعات ولا قيود ولا مركز تكلفة ولا إشعارات.
alter table activities.activities disable trigger activity_cost_center;
do $$
declare
  cfg record;
  v_act uuid; r record; v_b uuid; v_n int;
begin
  for cfg in select * from (values
    (14::bigint, 2025, '2025-08-01'::date, 'مبادرة الكتب الخارجية ترم أول 2025',
     'مبادرة الكتب الخارجية — الترم الأول 2025: خصم على الكتب الخارجية يُسجَّل دعماً عينياً لكل عضو.',
     'سجل تاريخي مُدخل لاحقاً وفق التقرير التجميعي للخصومات (v2) ترم أول 2025 — الدعم مسجل في سجل المزايا (EV:14) دون قيود مالية.'),
    (15::bigint, 2024, '2024-01-15'::date, 'مبادرة الكتب الخارجية ترم ثاني 2023',
     'مبادرة الكتب الخارجية — الترم الثاني 2023: خصم على الكتب الخارجية يُسجَّل دعماً عينياً لكل عضو.',
     'سجل تاريخي مُدخل لاحقاً وفق التقرير التجميعي لفرق السعر والخصم ترم ثاني 2023 — الدعم مسجل في سجل المزايا (EV:15) دون قيود مالية.')
  ) t(ev_id, yr, dt, title, descr, note) loop
    if exists (select 1 from activities.activities where title = cfg.title) then continue; end if;
    select count(*) into v_n from benefits.ledger where source_module = 'الأنشطة' and source_ref = 'EV:' || cfg.ev_id and status = 'فعّالة';
    if v_n = 0 then raise exception 'توزيع EV:% غير موجود', cfg.ev_id; end if;
    insert into activities.activities(code, kind, title, description, location, start_date, end_date, booking_open, booking_close,
      status, capacity, max_companions, no_fund, notes)
    values (core.next_doc_no('ACTIVITY','ACT',cfg.yr), 'فعالية', cfg.title, cfg.descr,
      'مقر النقابة', cfg.dt, cfg.dt, cfg.dt, cfg.dt, 'مغلق', v_n, 0, true, cfg.note)
    returning id into v_act;
    insert into activities.price_categories(activity_id, code, label, applies_to, full_price, member_price, takes_seat, sort)
    values (v_act, 'M', 'العضو', 'العضو', 0, 0, true, 1);
    for r in select l.person_id, l.amount, p.full_name from benefits.ledger l join core.persons p on p.id = l.person_id
             where l.source_module = 'الأنشطة' and l.source_ref = 'EV:' || cfg.ev_id and l.status = 'فعّالة' order by p.full_name loop
      insert into activities.bookings(booking_no, activity_id, person_id, status, eligible, total, subsidy, paid, terms, created_at)
      values (core.next_doc_no('BOOKING','حجز',cfg.yr), v_act, r.person_id, 'منتهٍ', true, r.amount, r.amount, 0,
        '{"accepted":true,"historical":true}'::jsonb, cfg.dt) returning id into v_b;
      insert into activities.booking_people(booking_id, seq, full_name, relation, category, price, full_price, takes_seat, attended)
      values (v_b, 1, r.full_name, 'العضو', 'M', 0, r.amount, true, true);
    end loop;
  end loop;
end $$;
alter table activities.activities enable trigger activity_cost_center;

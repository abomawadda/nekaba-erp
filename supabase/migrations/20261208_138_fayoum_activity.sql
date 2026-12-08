-- رحلة الفيوم والحسين (29 يناير 2026) كنشاط منتهٍ — سجل تاريخي فقط
-- بلا مدفوعات ولا قيود ولا مركز تكلفة ولا إشعارات ولا مزايا جديدة (المزايا مسجلة سابقاً EV:5 / EV:6)
alter table activities.activities disable trigger activity_cost_center;
do $$
declare v_act uuid; v_dec uuid := '106027b4-46bf-449b-9fca-148a2e0ca3f6'; r record; v_b uuid; i int; v_sup boolean; v_seats int; v_tot int;
begin
  if exists (select 1 from activities.activities where title = 'رحلة الفيوم والحسين' and start_date = '2026-01-29') then return; end if;
  insert into activities.activities(code, kind, title, description, location, start_date, end_date, booking_open, booking_close,
    status, capacity, max_companions, decision_id, no_fund, notes)
  values (core.next_doc_no('ACTIVITY','ACT',2026), 'رحلة يوم واحد', 'رحلة الفيوم والحسين', 'رحلة يوم واحد إلى الفيوم والحسين', 'الفيوم — القاهرة',
    '2026-01-29', '2026-01-29', '2026-01-10', '2026-01-27', 'انتهى', 1, 4, v_dec, true,
    'سجل تاريخي مُدخل لاحقاً وفق كشف الحجز (2) وقرار المجلس 29/2 — الدعم وبدل الإشراف مسجلان في سجل المزايا (EV:5 / EV:6) دون قيود مالية.')
  returning id into v_act;
  insert into activities.price_categories(activity_id, code, label, applies_to, full_price, member_price, takes_seat, sort) values
    (v_act,'M','العضو','العضو',700,500,true,1), (v_act,'C','مرافق','المرافق',700,500,true,2);
  insert into activities.supervisors(activity_id, person_id, task, self_exempt_pct, family_exempt_pct, decision_ref)
    select v_act, person_id, 'مشرف', 100, 0, 'قرار المجلس 29/2' from benefits.ledger where source_ref = 'EV:6';
  for r in
    select l.person_id, coalesce(s.amount,0)::int amt, (sp.person_id is not null) sup, p.full_name
    from (select person_id from benefits.ledger where source_ref in ('EV:5','EV:6') group by 1) l
    join core.persons p on p.id = l.person_id
    left join benefits.ledger s on s.person_id = l.person_id and s.source_ref = 'EV:5'
    left join benefits.ledger sp on sp.person_id = l.person_id and sp.source_ref = 'EV:6'
    order by p.full_name
  loop
    -- المشرف: مقعده معفى + مقاعد أسرته المدعومة؛ غيره: كل مقاعده مدعومة
    v_seats := r.amt/200 + case when r.sup then 1 else 0 end;
    v_tot := (r.amt/200) * 500;
    insert into activities.bookings(booking_no, activity_id, person_id, status, eligible, total, subsidy, paid, terms, created_at)
    values (core.next_doc_no('BOOKING','حجز',2026), v_act, r.person_id, 'منتهٍ', true, v_tot, r.amt, v_tot,
      '{"accepted":true,"historical":true}'::jsonb, '2026-01-27')
    returning id into v_b;
    for i in 1..v_seats loop
      v_sup := r.sup and i = 1;
      insert into activities.booking_people(booking_id, seq, full_name, relation, category, price, full_price, takes_seat, seat_no, attended)
      values (v_b, i, case when i = 1 then r.full_name else 'مرافق '||(i-1) end, case when i = 1 then 'العضو' else 'مرافق' end,
        case when i = 1 then 'M' else 'C' end, case when v_sup then 0 else 500 end, 700, true, null, true);
    end loop;
  end loop;
  update activities.activities set capacity = (select count(*) from activities.booking_people bp join activities.bookings b on b.id = bp.booking_id where b.activity_id = v_act) where id = v_act;
end $$;
alter table activities.activities enable trigger activity_cost_center;

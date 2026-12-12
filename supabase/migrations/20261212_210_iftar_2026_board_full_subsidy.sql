-- تعديل دعم وجبة إفطار رمضان 2026 لأعضاء مجلس الإدارة الـ11 إلى دعم كامل الوجبة (350 ج.م بدلاً من 125 ج.م)
-- يشمل: activities.booking_people (price=0) + activities.bookings (total-=225، subsidy=350) + benefits.ledger (amount=350)
-- إجمالي دعم الفعالية بعد التعديل: 19,600 ج.م (17,225 عيني عامة + 2,375 خدمي مستقلة) لـ137 عضواً.

do $$
declare
  v_act uuid;
  v_ev  bigint;
  v_cnt int;
begin
  select id into v_act from activities.activities where code = 'ACT-2026-00007';
  select id into v_ev  from benefits.past_events where title = 'حفل الإفطار المجمع — رمضان 2026' order by id desc limit 1;
  if v_act is null or v_ev is null then
    raise exception 'نشاط إفطار رمضان 2026 أو سجل الفعالية غير موجود';
  end if;

  -- 1. تحديث سعر مقعد العضو في booking_people إلى 0 (دعم كامل 350) لأعضاء مجلس الإدارة فقط
  update activities.booking_people bp
  set price = 0
  from activities.bookings b
  where bp.booking_id = b.id
    and b.activity_id = v_act
    and bp.relation = 'العضو'
    and b.person_id in (select distinct person_id from governance.board_seats);

  get diagnostics v_cnt = row_count;
  if v_cnt <> 11 then
    raise exception 'متوقع 11 عضو مجلس إدارة في booking_people، تم تحديث %', v_cnt;
  end if;

  -- 2. تحديث إجمالي الحجز والدعم في activities.bookings (total = مجموع price، subsidy = مجموع full_price - price)
  update activities.bookings b
  set
    total   = sub.sum_price,
    subsidy = sub.sum_subsidy
  from (
    select booking_id,
           sum(price) as sum_price,
           sum(full_price - price) as sum_subsidy
    from activities.booking_people
    group by booking_id
  ) sub
  where b.id = sub.booking_id
    and b.activity_id = v_act
    and b.person_id in (select distinct person_id from governance.board_seats);

  -- 3. تحديث مبلغ الدعم في benefits.ledger إلى 350 ج.م لأعضاء مجلس الإدارة
  update benefits.ledger l
  set
    amount = 350.00,
    notes  = 'دعم كامل وجبة إفطار رمضان 2026 — عضو مجلس إدارة (قرار 31/4)'
  where l.source_module = 'الأنشطة'
    and l.source_ref = 'EV:' || v_ev
    and l.status = 'فعّالة'
    and l.person_id in (select distinct person_id from governance.board_seats);

  get diagnostics v_cnt = row_count;
  if v_cnt <> 11 then
    raise exception 'متوقع 11 عضو مجلس إدارة في benefits.ledger، تم تحديث %', v_cnt;
  end if;

  -- 4. تحديث ملاحظات past_events و activities
  update benefits.past_events
  set notes = 'دعم وجبة إفطار رمضان 2026 (125 ج.م للعضو، ودعم كامل 350 ج.م لأعضاء مجلس الإدارة الـ11 وفق قرار 31/4؛ سعر الوجبة 350 ج.م) — 137 عضواً مستفيداً بإجمالي 19,600 ج.م من أصل 139 حجزاً (171 مقعداً).'
  where id = v_ev;

  update activities.activities
  set notes = 'سجل تاريخي مُدخل وفق كشف حضور إفطار رمضان 2026 المراجع (139 عضواً / 171 مقعداً بأرقام وظيفية؛ إجمالي المدفوع 39,800 ج.م؛ باقي الكشف 19 فرداً مع المدعوين والقيادات) — الدعم المسجل في سجل المزايا (EV:' || v_ev || ') = 19,600 ج.م (125 ج.م للعضو و350 ج.م لأعضاء مجلس الإدارة الـ11) وفق قرارات 31/3 و31/4 و32/1 دون قيود مالية لأن تسوية العهدة مُرحّلة بالفعل.'
  where id = v_act;
end $$;

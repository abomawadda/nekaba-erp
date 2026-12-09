-- رحلة المتحف المصري الكبير — مول مصر — الحسين — شارع المعز (11 ديسمبر 2025) كنشاط منتهٍ — سجل تاريخي فقط
-- وفق «كشف الموظفين المشتركين» المعتمد وقرار المجلس 28/2: 200 للفرد المدعوم (العضو + فردان) و450 للإضافي؛ الدعم 250 للفرد المدعوم.
-- بلا مدفوعات من الصندوق ولا قيود ولا مركز تكلفة ولا إشعارات؛ المزايا في سجل المزايا (EV) دون قيود مالية. لا مشرفين.
alter table activities.activities disable trigger activity_cost_center;
do $$
declare v_act uuid; v_dec uuid := '26acde18-fd9c-40a7-b4b1-b077a70808a9'; v_ev int; r record; v_b uuid; i int; n int; v_cat text; v_lbl text; v_pid uuid; v_org text;
begin
  if exists (select 1 from activities.activities where start_date = '2025-12-11' and title like 'رحلة المتحف المصري%') then return; end if;
  insert into activities.activities(code, kind, title, description, location, start_date, end_date, booking_open, booking_close,
    status, capacity, max_companions, decision_id, no_fund, notes)
  values (core.next_doc_no('ACTIVITY','ACT',2025), 'رحلة يوم واحد', 'رحلة المتحف المصري الكبير', 'رحلة يوم واحد: المتحف المصري الكبير — مول مصر — الحسين — شارع المعز',
    'القاهرة — الجيزة', '2025-12-11', '2025-12-11', '2025-11-18', '2025-11-20', 'انتهى', 1, 10, v_dec, true,
    'سجل تاريخي مُدخل لاحقاً وفق كشف المشتركين المعتمد وقرار المجلس 28/2 — السعر 200 للفرد المدعوم (العضو + فردان من الأسرة) و450 للإضافي. الدعم مسجل في سجل المزايا دون قيود مالية.')
  returning id into v_act;
  insert into activities.price_categories(activity_id, code, label, applies_to, full_price, member_price, takes_seat, sort) values
    (v_act,'M','العضو','العضو',450,200,true,1), (v_act,'F','فرد أسرة مدعوم','المرافق',450,200,true,2), (v_act,'X','مرافق إضافي','المرافق',450,450,true,3);
  insert into benefits.past_events(title, kind, category, event_date, decision_ref, status, created_by, decision_id)
  values ('رحلة المتحف المصري الكبير — دعم', 'دعم', 'دعم رحلة', '2025-12-11', 'قرار المجلس 28/2', 'معتمد', 'admin', v_dec) returning id into v_ev;
  for r in select * from (values ('64689',3,0,600,1,0,0),('68666',1,2,1100,3,0,0),('79024',2,0,400,1,0,1),('79085',2,0,400,2,0,0),('79274',2,5,2650,1,6,0),('83211',3,0,600,2,0,1),('89311',2,0,400,1,1,0),('89320',1,0,200,1,0,0),('89338',3,0,600,1,1,1),('89341',2,0,400,1,1,0),('89388',3,0,600,1,0,2),('89395',1,0,200,1,0,0),('89415',2,0,400,1,1,0),('89447',3,1,1050,1,3,0),('89451',3,1,1050,2,0,2),('89476',2,0,400,1,1,0),('97063',1,0,200,1,0,0),('97136',3,1,1050,1,3,0),('103529',3,1,1050,2,0,2),('103625',2,3,1750,3,1,0),('105016',2,0,400,1,0,0),('105303',3,1,1050,2,0,2),('106155',3,0,600,2,0,1),('106166',2,0,400,2,0,0),('107160',3,6,3300,5,0,4),('107221',3,2,1500,2,0,3),('107225',2,0,400,1,1,0),('107248',1,0,200,1,0,0),('109653',2,0,400,1,0,0),('110855',3,1,1050,2,0,2),('112128',3,0,600,1,0,2)) t(job, s, w, amt, k, st, c) loop
    select id into v_pid from core.persons where job_id = r.job;
    v_org := core.state_at(v_pid, 'union_org', '2025-12-11');
    n := r.s + r.w;
    insert into activities.bookings(booking_no, activity_id, person_id, status, eligible, total, subsidy, paid, terms, created_at)
    values (core.next_doc_no('BOOKING','حجز',2025), v_act, v_pid, 'منتهٍ', true, r.amt, r.s * 250, r.amt,
      '{"accepted":true,"historical":true}'::jsonb, '2025-11-20') returning id into v_b;
    for i in 1..n loop
      v_cat := case when i = 1 then 'M' when i <= r.s then 'F' else 'X' end;
      -- الفئة العمرية بترتيب الكشف: كبار ثم طلاب ثم أطفال (الناقص يُعد من الكبار)
      v_lbl := case when i <= greatest(r.k, n - r.st - r.c) then 'كبير' when i <= greatest(r.k, n - r.st - r.c) + r.st then 'طالب' else 'طفل' end;
      insert into activities.booking_people(booking_id, seq, full_name, relation, category, price, full_price, takes_seat, attended)
      values (v_b, i,
        case when i = 1 then (select full_name from core.persons where id = v_pid) when v_cat = 'F' then 'فرد أسرة ' || (i-1) else 'مرافق ' || (i-1-greatest(r.s-1,0)) end,
        case when i = 1 then 'العضو' when v_cat = 'F' then 'أسرة' else 'مرافق' end || case when i > 1 and v_lbl <> 'كبير' then ' (' || v_lbl || ')' else '' end,
        v_cat, case when v_cat = 'X' then 450 else 200 end, 450, true, true);
    end loop;
    if r.s > 0 then
      insert into benefits.ledger(person_id, kind, category, amount, benefit_date, basis, notes, union_org, source_module, source_ref, decision_id, status)
      values (v_pid, 'دعم', 'دعم رحلة', r.s * 250, '2025-12-11', 'رحلة المتحف المصري الكبير — قرار المجلس 28/2',
        case r.s when 1 then 'دعم العضو' when 2 then 'دعم العضو + فرد من الأسرة' else 'دعم العضو + فردان من الأسرة' end || ' (250 للفرد)',
        v_org, 'الأنشطة', 'EV:' || v_ev, v_dec, 'فعّالة');
    end if;
  end loop;
  update activities.activities set capacity = (select count(*) from activities.booking_people bp join activities.bookings b on b.id = bp.booking_id where b.activity_id = v_act) where id = v_act;
end $$;
alter table activities.activities enable trigger activity_cost_center;
-- السداد مباشر خارج الصندوق (لا خزينة ولا قيود)
update activities.bookings b set direct_paid = b.total, paid = 0 from activities.activities a where a.id = b.activity_id and a.code = 'ACT-2025-00002';

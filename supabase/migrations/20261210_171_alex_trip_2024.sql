-- رحلة الإسكندرية (16 فبراير 2024) كنشاط مغلق — سجل تاريخي فقط
-- تعويض عن رحلة معرض الكتاب (2 فبراير 2024) التي أُلغيت لظروف خارجة عن الإرادة. قرار المجلس 15/1.
-- 170 للفرد، يدفع العضو 90 والدعم 80 للفرد. 16 عضواً / 46 فرداً / 4,140 محصّلة مباشرة خارج الصندوق.
-- الكود ACT-2026-00001 = مركز التكلفة القائم (لا يُنشأ مركز جديد). لا خزينة ولا قيود ولا إشعارات.
alter table activities.activities disable trigger activity_cost_center;
do $$
declare v_act uuid; v_dec uuid := '3ba73728-fd0e-41c2-b423-8468fa12d9ef'; v_ev int; r record; v_b uuid; i int; v_pid uuid; v_org text;
begin
  if exists (select 1 from activities.activities where code = 'ACT-2026-00001') then return; end if;
  insert into activities.activities(code, kind, title, description, location, start_date, end_date, booking_open, booking_close,
    status, capacity, max_companions, decision_id, no_fund, notes)
  values ('ACT-2026-00001', 'رحلة يوم واحد', 'رحلة الإسكندرية 2024', 'رحلة يوم واحد إلى الإسكندرية', 'الإسكندرية',
    '2024-02-16', '2024-02-16', '2024-02-05', '2024-02-14', 'انتهى', 46, 10, v_dec, true,
    'سجل تاريخي مُدخل لاحقاً وفق كشف المشتركين. تعويض عن رحلة معرض الكتاب (الجمعة 2 فبراير 2024) التي أُلغيت لظروف خارجة عن الإرادة — قرار المجلس 15/1. السعر 170 للفرد؛ يدفع العضو 90 والدعم 80 للفرد مسجل في سجل المزايا دون قيود مالية. الاشتراكات (4,140) في قيد-2024-00058.')
  returning id into v_act;
  insert into activities.price_categories(activity_id, code, label, applies_to, full_price, member_price, takes_seat, sort) values
    (v_act,'M','العضو','العضو',170,90,true,1), (v_act,'F','فرد أسرة','المرافق',170,90,true,2);
  insert into activities.supervisors(activity_id, person_id, task, self_exempt_pct, family_exempt_pct, decision_ref)
    select v_act, id, 'مشرف', 0, 0, 'قرار المجلس 15/1' from core.persons where job_id = '107160';
  insert into benefits.past_events(title, kind, category, event_date, decision_ref, status, created_by, decision_id)
  values ('رحلة الإسكندرية 2024 — دعم', 'دعم', 'دعم رحلة', '2024-02-16', 'قرار المجلس 15/1', 'معتمد', 'admin', v_dec) returning id into v_ev;
  for r in select * from (values ('65300',4),('89415',8),('109078',5),('109653',1),('89338',2),('103532',6),('79046',3),('89451',1),
      ('97056',2),('107160',4),('79266',1),('79090',1),('64739',2),('97066',2),('64676',3),('89326',1)) t(job, n) loop
    select id into v_pid from core.persons where job_id = r.job;
    if v_pid is null then raise exception 'رقم غير موجود: %', r.job; end if;
    v_org := core.state_at(v_pid, 'union_org', '2024-02-16');
    insert into activities.bookings(booking_no, activity_id, person_id, status, eligible, total, subsidy, paid, direct_paid, terms, created_at)
    values (core.next_doc_no('BOOKING','حجز',2024), v_act, v_pid, 'منتهٍ', true, r.n * 90, r.n * 80, 0, r.n * 90,
      '{"accepted":true,"historical":true}'::jsonb, '2024-02-10') returning id into v_b;
    for i in 1..r.n loop
      insert into activities.booking_people(booking_id, seq, full_name, relation, category, price, full_price, takes_seat, attended)
      values (v_b, i, case when i = 1 then (select full_name from core.persons where id = v_pid) else 'فرد أسرة ' || (i-1) end,
        case when i = 1 then 'العضو' else 'أسرة' end, case when i = 1 then 'M' else 'F' end, 90, 170, true, true);
    end loop;
    insert into benefits.ledger(person_id, kind, category, amount, benefit_date, basis, notes, union_org, source_module, source_ref, decision_id, status)
    values (v_pid, 'دعم', 'دعم رحلة', r.n * 80, '2024-02-16', 'رحلة الإسكندرية 2024 — قرار المجلس 15/1',
      case when r.n = 1 then 'دعم العضو' else 'دعم العضو + ' || (r.n-1) || ' من الأسرة' end || ' (80 للفرد)',
      v_org, 'الأنشطة', 'EV:' || v_ev, v_dec, 'فعّالة');
  end loop;
  update activities.activities set status = 'مغلق' where id = v_act;
end $$;
alter table activities.activities enable trigger activity_cost_center;

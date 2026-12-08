-- تصحيح أفراد حجوزات رحلة الفيوم والحسين وفق شيت الحجز (2): دعم ×500 (العضو + الأسرة) وبدون ×700 (مرافقون)
-- العراقي: مشرف + زوجة مدعومة + 2 مرافقين؛ نيللي: مشرفة + 10 مرافقين؛ محمود صالح مسدد. بلا أي أثر مالي أو مزايا.
do $$
declare v_act uuid; r record; v_b uuid; n int; i int;
begin
  select id into v_act from activities.activities where code = 'ACT-2026-00005' and title = 'رحلة الفيوم والحسين';
  if v_act is null then raise exception 'النشاط غير موجود'; end if;
  delete from activities.booking_people bp using activities.bookings b where b.id = bp.booking_id and b.activity_id = v_act;
  for r in select * from (values
    ('64689',1,0,false),('68666',1,2,false),('68669',3,0,false),('79046',2,0,false),('79266',4,3,false),('79274',4,6,false),
    ('79292',2,0,false),('83211',3,0,false),('89322',1,0,false),('89384',3,1,false),('89415',2,0,false),('89447',4,0,false),
    ('97034',4,0,false),('97063',0,10,true),('97136',4,0,false),('103625',4,8,false),('105016',1,0,false),('105316',2,4,false),
    ('106656',1,3,false),('107160',1,2,true),('109078',4,0,false)) t(job, sup, bdon, supervisor)
  loop
    select b.id into v_b from activities.bookings b where b.activity_id = v_act and b.person_id = api.pid_by_job(r.job);
    if v_b is null then raise exception 'حجز غير موجود للرقم %', r.job; end if;
    n := 0;
    -- العضو
    n := n + 1;
    insert into activities.booking_people(booking_id, seq, full_name, relation, category, price, full_price, takes_seat, attended)
    select v_b, n, p.full_name, case when r.supervisor then 'العضو (مشرف)' else 'العضو' end, 'M',
      case when r.supervisor then 0 else 500 end, 700, true, true
    from core.persons p where p.id = api.pid_by_job(r.job);
    -- أفراد الأسرة المدعومون (للمشرف كل خانة "دعم" تخص الأسرة)
    for i in 1..(case when r.supervisor then r.sup else r.sup - 1 end) loop
      n := n + 1;
      insert into activities.booking_people(booking_id, seq, full_name, relation, category, price, full_price, takes_seat, attended)
      values (v_b, n, case when r.job = '107160' then 'الزوجة' else 'فرد أسرة '||i end,
        case when r.job = '107160' then 'زوجة' else 'أسرة' end, 'C', 500, 700, true, true);
    end loop;
    for i in 1..r.bdon loop
      n := n + 1;
      insert into activities.booking_people(booking_id, seq, full_name, relation, category, price, full_price, takes_seat, attended)
      values (v_b, n, 'مرافق '||i, 'مرافق', 'C', 700, 700, true, true);
    end loop;
    update activities.bookings set total = (select sum(price) from activities.booking_people where booking_id = v_b),
      paid = (select sum(price) from activities.booking_people where booking_id = v_b) where id = v_b;
  end loop;
end $$;
alter table activities.activities disable trigger activity_cost_center;
update activities.activities set capacity = (select count(*) from activities.booking_people bp join activities.bookings b on b.id = bp.booking_id
  where b.activity_id = activities.activities.id) where code = 'ACT-2026-00005';
alter table activities.activities enable trigger activity_cost_center;

-- 226: تقرير المجلس الشهري — دعم النقابة والمحصّل والتقييم لكل نشاط + حالة سلامة الدفاتر
select core.patch_function('api.board_month(date)'::regprocedure,
  $a$'present', (select count(*) from activities.booking_people bp join activities.bookings b on b.id = bp.booking_id where b.activity_id = a.id and bp.attended)) order by a.start_date)$a$,
  $n$'present', (select count(*) from activities.booking_people bp join activities.bookings b on b.id = bp.booking_id where b.activity_id = a.id and bp.attended),
            'subsidy', (select coalesce(sum(b.subsidy), 0) from activities.bookings b where b.activity_id = a.id and b.status in ('مؤكد','منتهٍ','بانتظار السداد')),
            'paid', (select coalesce(sum(b.paid), 0) from activities.bookings b where b.activity_id = a.id and b.status in ('مؤكد','منتهٍ','بانتظار السداد')),
            'rating', (select round(avg(f.rating)::numeric, 1) from activities.feedback f where f.activity_id = a.id),
            'ratings', (select count(*) from activities.feedback f where f.activity_id = a.id)) order by a.start_date)$n$);
select core.patch_function('api.board_month(date)'::regprocedure,
  $a$    'devices', jsonb_build_object($a$,
  $n$    'integrity', (select jsonb_build_object('ok', r.ok, 'at', r.run_at, 'issues', jsonb_array_length(r.issues))
                  from finance.integrity_runs r where r.run_at::date <= m.d2 order by r.run_at desc limit 1),
    'devices', jsonb_build_object($n$);
revoke all on all functions in schema api from public, anon, authenticated;

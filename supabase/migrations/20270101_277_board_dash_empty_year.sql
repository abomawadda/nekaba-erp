-- 277: لوحة المجلس — خانات الحضور قائمة فارغة بدل null في سنة بلا جلسات منعقدة (1 يناير 2027، بموافقة المستخدم)
-- دخول 2027 قبل أول جلسة جعل jsonb_agg يرجع null لكل عضو، فتوقف اختبار الانحدار 22.2. قراءة فقط؛ لا تعديل على أي بيانات ولا أثر مالي.
select core.patch_function('api.board_dash(uuid,int)'::regprocedure,
$a$'cells', (select jsonb_agg(case when not exists (select 1 from seats s where s.person_id = y.person_id
                                                    and m.meeting_date between s.from_date and coalesce(s.to_date, m.meeting_date)) then '—'
                                                 else coalesce(a.status, '?') end order by m.meeting_date, m.meeting_no)
                           from ymeet m left join governance.attendance a on a.meeting_id = m.id and a.person_id = y.person_id),$a$,
$b$'cells', coalesce((select jsonb_agg(case when not exists (select 1 from seats s where s.person_id = y.person_id
                                                    and m.meeting_date between s.from_date and coalesce(s.to_date, m.meeting_date)) then '—'
                                                 else coalesce(a.status, '?') end order by m.meeting_date, m.meeting_no)
                           from ymeet m left join governance.attendance a on a.meeting_id = m.id and a.person_id = y.person_id), '[]'),$b$);

revoke all on function api.board_dash(uuid,int) from public, anon, authenticated;

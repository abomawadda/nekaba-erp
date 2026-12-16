-- 258: تقرير عضو المجلس — الجلسات المؤكدة فقط («منعقد»)، والاجتماعات بانتظار التأكيد تُعدّ منفصلة — بطلب المستخدم 16 ديسمبر
select core.patch_function('api.board_member_report(uuid)'::regprocedure,
  $a$    LEFT JOIN governance.attendance a ON a.meeting_id = m.id AND a.person_id = p_person
    ORDER BY m.id, s.from_date DESC$a$,
  $b$    LEFT JOIN governance.attendance a ON a.meeting_id = m.id AND a.person_id = p_person
    WHERE m.status = 'منعقد'
    ORDER BY m.id, s.from_date DESC$b$);
select core.patch_function('api.board_member_report(uuid)'::regprocedure,
  $a$        'excused_count', excused_count,$a$,
  $b$        'excused_count', excused_count,
        'pending_meetings', (SELECT count(DISTINCT m.id) FROM governance.meetings m JOIN my_seats s ON s.from_date <= m.meeting_date
                             AND (s.to_date IS NULL OR s.to_date >= m.meeting_date) WHERE m.status = 'بانتظار التأكيد'),$b$);
revoke all on all functions in schema api from public, anon, authenticated;

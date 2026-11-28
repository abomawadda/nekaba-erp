-- المرحلة 57: استكمال سجل الغياب لعضو مجلس الإدارة في الاجتماعات المنعقدة التي لم يُسجّل بها (يُعد «غائب» بدلاً من «غير مسجّل»)

-- 1) إدراج صفوف الغياب الناقصة في governance.attendance للاجتماعات المنعقدة
INSERT INTO governance.attendance(meeting_id, person_id, seat_id, status)
SELECT m.id, bs.person_id, bs.id, 'غائب'
FROM governance.meetings m
JOIN governance.board_seats bs
  ON bs.from_date <= m.meeting_date
 AND (bs.to_date IS NULL OR bs.to_date >= m.meeting_date)
WHERE exists (SELECT 1 FROM governance.attendance x WHERE x.meeting_id = m.id)
  AND NOT exists (SELECT 1 FROM governance.attendance a WHERE a.meeting_id = m.id AND a.person_id = bs.person_id)
ON CONFLICT (meeting_id, person_id) DO NOTHING;

-- 2) تحديث api.board_member_report ليعتبر عدم التسجيل في اجتماع منعقد «غائب» تلقائياً
CREATE OR REPLACE FUNCTION api.board_member_report(p_person uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path TO 'core', 'public', 'extensions', 'pg_temp'
AS $function$
  WITH my_seats AS (
    SELECT bs.*, t.title AS term_title
    FROM governance.board_seats bs
    JOIN governance.terms t ON t.id = bs.term_id
    WHERE bs.person_id = p_person
    ORDER BY bs.from_date
  ),
  my_meetings AS (
    SELECT DISTINCT ON (m.id)
      m.id, m.meeting_no, m.title, m.meeting_date, m.kind,
      coalesce(a.status, CASE WHEN exists (SELECT 1 FROM governance.attendance x WHERE x.meeting_id = m.id) THEN 'غائب' ELSE 'غير مسجّل' END) AS status,
      a.notes,
      s.role AS role_at_meeting
    FROM governance.meetings m
    JOIN my_seats s ON s.from_date <= m.meeting_date AND (s.to_date IS NULL OR s.to_date >= m.meeting_date)
    LEFT JOIN governance.attendance a ON a.meeting_id = m.id AND a.person_id = p_person
    ORDER BY m.id, s.from_date DESC
  ),
  mt_ordered AS (
    SELECT * FROM my_meetings ORDER BY meeting_date, meeting_no
  ),
  st AS (
    SELECT
      count(*) AS total_meetings,
      count(*) FILTER (WHERE status = 'حاضر') AS present_count,
      count(*) FILTER (WHERE status = 'غائب') AS absent_count,
      count(*) FILTER (WHERE status = 'معتذر') AS excused_count
    FROM mt_ordered
  )
  SELECT jsonb_build_object(
    'person', (
      SELECT jsonb_build_object(
        'id', pc.id, 'full_name', pc.full_name, 'job_id', pc.job_id,
        'workplace', pc.workplace, 'phone', pc.phone,
        'union_org', pc.union_org, 'member_state', pc.member_state,
        'job_title', pc.job_title
      )
      FROM core.person_current pc WHERE pc.id = p_person
    ),
    'seats', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'role', role, 'from_date', from_date, 'to_date', to_date,
        'join_method', join_method, 'end_reason', end_reason, 'term_title', term_title
      ) ORDER BY from_date) FROM my_seats
    ), '[]'),
    'stats', (
      SELECT jsonb_build_object(
        'total_meetings', total_meetings,
        'present_count', present_count,
        'absent_count', absent_count,
        'excused_count', excused_count,
        'attendance_pct', CASE WHEN total_meetings > 0 THEN round(present_count * 100.0 / total_meetings, 1) ELSE 0 END
      ) FROM st
    ),
    'meetings', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'meeting_no', meeting_no, 'title', title, 'meeting_date', meeting_date,
        'kind', kind, 'status', status, 'notes', notes, 'role', role_at_meeting
      ) ORDER BY meeting_date, meeting_no) FROM mt_ordered
    ), '[]'),
    'benefits', api.benefits_of(p_person, NULL)
  )
$function$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA api FROM public, anon, authenticated;

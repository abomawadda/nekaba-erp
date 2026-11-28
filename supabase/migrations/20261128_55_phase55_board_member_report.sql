-- المرحلة 55: تقرير عضو مجلس الإدارة الشامل (جلساته وحضوره وكافة مبالغه ومزاياه)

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
      coalesce(a.status, 'غير مسجّل') AS status,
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

DO $$
DECLARE
  d text := pg_get_functiondef('api.handle_governance(text,jsonb,uuid)'::regprocedure);
BEGIN
  IF position('GOV_BOARD_MEMBER_REPORT' IN d) > 0 THEN RETURN; END IF;
  d := replace(
    d,
    $a$if p_action = 'GOV_OVERVIEW' then$a$,
    $b$if p_action = 'GOV_BOARD_MEMBER_REPORT' then
    if not (core.can(uid,'governance.view') or core.can(uid,'benefits.view') or core.can(uid,'finance.view')) then
      return api.err('غير مسموح.');
    end if;
    return api.ok(jsonb_build_object('report', api.board_member_report((api.t(p,'personId'))::uuid)));
  elsif p_action = 'GOV_OVERVIEW' then$b$
  );
  EXECUTE d;
END $$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA api FROM public, anon, authenticated;

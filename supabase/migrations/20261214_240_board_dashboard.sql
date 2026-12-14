-- 240: لوحة المجلس للإدارة (المرحلة 2 من خطة المجلس، HANDOFF §105)
-- GOV_BOARD_DASH (governance.view): المقاعد والشواغر، حضور كل عضو في الدورة ونسبته، حالة تنفيذ القرارات والمتأخر منها،
--   الاجتماع القادم والمتأخر عن موعده، بنود التصويت المفتوحة، ومصفوفة الحضور السنوية مع بدل الجلسات لكل عضو
--   (يُحسب الحاضر × سعر البدل يوم الاجتماع، ويُبيَّن المصروف فعلاً من meeting_allowances).
-- قراءة فقط؛ لا تعديل على أي بيانات.

create or replace function api.board_dash(p_term uuid, p_year int) returns jsonb
language sql stable security definer set search_path to '' as $$
  with t as (select * from governance.terms where id = p_term),
  today as (select (now() at time zone 'Africa/Cairo')::date td),
  held as (   -- الاجتماعات المنعقدة في الدورة
    select m.* from governance.meetings m, t where m.term_id = t.id and m.status = 'منعقد'),
  seats as (select s.*, p.full_name from governance.board_seats s join core.persons p on p.id = s.person_id, t where s.term_id = t.id),
  att as (    -- لكل صاحب مقعد: الاجتماعات المنعقدة أثناء عضويته وحضوره فيها
    select s.person_id, count(distinct h.id) due,
      count(distinct h.id) filter (where a.status = 'حاضر') present,
      count(distinct h.id) filter (where a.status = 'غائب بعذر') excused,
      count(distinct h.id) filter (where a.status = 'غائب') absent,
      max(h.meeting_date) filter (where a.status = 'حاضر') last_present
    from seats s join held h on h.meeting_date between s.from_date and coalesce(s.to_date, h.meeting_date)
    left join governance.attendance a on a.meeting_id = h.id and a.person_id = s.person_id
    group by s.person_id),
  ymeet as (select h.* from held h where extract(year from h.meeting_date) = p_year),
  yppl as (   -- من شغل مقعداً في أي وقت من السنة
    select distinct on (s.person_id) s.person_id, s.full_name, s.role
    from seats s where s.from_date <= make_date(p_year, 12, 31) and (s.to_date is null or s.to_date >= make_date(p_year, 1, 1))
    order by s.person_id, s.to_date is null desc, s.from_date desc)
  select jsonb_build_object(
    'term', (select jsonb_build_object('id', t.id, 'title', t.title, 'start', t.start_date, 'end', t.end_date, 'target', t.target_seats) from t),
    'today', (select td from today),
    'seats', jsonb_build_object(
      'current', (select count(*) from seats, today where seats.from_date <= today.td and (seats.to_date is null or seats.to_date >= today.td)),
      'target', (select target_seats from t),
      'vacantSince', (select max(s.to_date) from seats s, today where s.to_date < today.td
                        and not exists (select 1 from seats r where r.replaces_seat_id = s.id)
                        and not exists (select 1 from seats c where c.person_id = s.person_id and c.to_date is null))),
    'members', coalesce((select jsonb_agg(jsonb_build_object('person_id', s.person_id, 'full_name', s.full_name, 'role', s.role,
        'from_date', s.from_date, 'to_date', s.to_date, 'join_method', s.join_method,
        'due', coalesce(a.due, 0), 'present', coalesce(a.present, 0), 'excused', coalesce(a.excused, 0), 'absent', coalesce(a.absent, 0),
        'unrecorded', coalesce(a.due, 0) - coalesce(a.present, 0) - coalesce(a.excused, 0) - coalesce(a.absent, 0),
        'pct', case when coalesce(a.due, 0) > 0 then round(100.0 * a.present / a.due) end, 'last_present', a.last_present,
        'account', (select jsonb_build_object('last', u.last_login, 'active', u.active) from core.users u where u.person_id = s.person_id))
      order by s.to_date is not null, case s.role when 'رئيس المجلس' then 1 when 'نائب الرئيس' then 2 when 'الأمين العام' then 3
               when 'أمين الصندوق' then 4 else 5 end, s.from_date)
      from seats s left join att a on a.person_id = s.person_id), '[]'),
    'decisions', (select jsonb_build_object(
        'total', sum(x.n)::int,
        'byExec', coalesce(jsonb_object_agg(x.k, x.n) filter (where x.k is not null), '{}'),
        'overdue', sum(x.ov)::int)
      from (select coalesce(d.exec_status, 'لم يبدأ') k, count(*) n,
                   count(*) filter (where d.due_date < (select td from today) and coalesce(d.exec_status, 'لم يبدأ') in ('لم يبدأ', 'قيد التنفيذ')) ov
            from governance.decisions d join governance.meetings m on m.id = d.meeting_id, t where m.term_id = t.id group by 1) x),
    'pending', coalesce((select jsonb_agg(q order by q.ov desc, q.due_date nulls last, q.meeting_date) from (
        select d.id, d.decision_no, left(d.text, 160) text, d.category, d.exec_status, d.due_date, d.assignee_name, m.meeting_date,
               (d.due_date < (select td from today))::int ov
        from governance.decisions d join governance.meetings m on m.id = d.meeting_id, t
        where m.term_id = t.id and coalesce(d.exec_status, 'لم يبدأ') in ('لم يبدأ', 'قيد التنفيذ')
        order by (d.due_date < (select td from today)) desc nulls last, d.due_date nulls last, m.meeting_date desc limit 8) q), '[]'),
    'pendingCount', (select count(*) from governance.decisions d join governance.meetings m on m.id = d.meeting_id, t
        where m.term_id = t.id and coalesce(d.exec_status, 'لم يبدأ') in ('لم يبدأ', 'قيد التنفيذ')),
    'next', (select jsonb_build_object('id', m.id, 'meeting_no', m.meeting_no, 'title', m.title, 'meeting_date', m.meeting_date,
               'meeting_time', m.meeting_time, 'venue', m.venue, 'agenda', m.agenda)
             from governance.meetings m, today where m.status = 'مجدول' and m.meeting_date >= today.td order by m.meeting_date limit 1),
    'late', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'meeting_no', m.meeting_no, 'title', m.title, 'meeting_date', m.meeting_date) order by m.meeting_date)
             from governance.meetings m, today where m.status = 'مجدول' and m.meeting_date < today.td), '[]'),
    'lastHeld', (select jsonb_build_object('id', h.id, 'meeting_no', h.meeting_no, 'meeting_date', h.meeting_date) from held h order by h.meeting_date desc limit 1),
    'heldCount', (select count(*) from held),
    'votes', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'text', left(v.text, 160), 'meeting_id', v.meeting_id, 'closes_at', v.closes_at,
               'ballots', (select count(*) from governance.vote_ballots b where b.item_id = v.id), 'seats', v.seats) order by v.closes_at nulls last)
             from governance.vote_items v where v.status <> 'مغلق'), '[]'),
    'year', p_year,
    'years', coalesce((select jsonb_agg(distinct extract(year from h.meeting_date)::int) from held h), '[]'),
    'matrix', jsonb_build_object(
      'meetings', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'no', m.meeting_no, 'date', m.meeting_date,
                     'rate', governance.allowance_rate(m.meeting_date), 'paid', exists (select 1 from governance.meeting_allowances ma where ma.meeting_id = m.id))
                   order by m.meeting_date, m.meeting_no) from ymeet m), '[]'),
      'rows', coalesce((select jsonb_agg(jsonb_build_object('person_id', y.person_id, 'full_name', y.full_name, 'role', y.role,
                 'cells', (select jsonb_agg(case when not exists (select 1 from seats s where s.person_id = y.person_id
                                                    and m.meeting_date between s.from_date and coalesce(s.to_date, m.meeting_date)) then '—'
                                                 else coalesce(a.status, '?') end order by m.meeting_date, m.meeting_no)
                           from ymeet m left join governance.attendance a on a.meeting_id = m.id and a.person_id = y.person_id),
                 'present', (select count(*) from ymeet m join governance.attendance a on a.meeting_id = m.id and a.person_id = y.person_id and a.status = 'حاضر'),
                 'allowance', (select coalesce(sum(governance.allowance_rate(m.meeting_date)), 0) from ymeet m
                               join governance.attendance a on a.meeting_id = m.id and a.person_id = y.person_id and a.status = 'حاضر'),
                 'allowancePaid', (select coalesce(sum(governance.allowance_rate(m.meeting_date)), 0) from ymeet m
                               join governance.attendance a on a.meeting_id = m.id and a.person_id = y.person_id and a.status = 'حاضر'
                               where exists (select 1 from governance.meeting_allowances ma where ma.meeting_id = m.id)))
               order by case y.role when 'رئيس المجلس' then 1 when 'نائب الرئيس' then 2 when 'الأمين العام' then 3 when 'أمين الصندوق' then 4 else 5 end, y.full_name)
             from yppl y), '[]')))
$$;

select core.patch_function('api.handle_governance(text,jsonb,uuid)'::regprocedure,
  $a$  elsif p_action = 'GOV_LIST_MEETINGS' then$a$,
  $n$  elsif p_action = 'GOV_BOARD_DASH' then
    if v_term is null then return api.err('لا توجد دورة جارية.'); end if;
    return api.ok(jsonb_build_object('dash', api.board_dash(v_term,
      coalesce(nullif(p->>'year', '')::int, extract(year from (now() at time zone 'Africa/Cairo'))::int)),
      'canManage', core.can(uid, 'governance.manage')));

  elsif p_action = 'GOV_LIST_MEETINGS' then$n$);

revoke all on all functions in schema api from public, anon, authenticated;

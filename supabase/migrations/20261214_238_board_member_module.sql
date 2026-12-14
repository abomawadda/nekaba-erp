-- 238: وحدة «مجلس الإدارة» في تطبيق العضو (HANDOFF §103)
-- BOARD_ME: لصاحب مقعد قائم اليوم فقط (بلا أي صلاحية إدارية) — قراءة فقط: مقعدي والدورة، المجلس الحالي والشواغر،
--   الاجتماعات بحضوري ونسبته، القرارات (والمكلّف بها)، بدلات جلساتي حسب السنة، نتيجة الانتخابات.
--   لا يعرض لغيره إلا الاسم والدور (لا هواتف ولا أرقام قومية ولا بدلات غيره).
-- BOARD_DEC_EXEC: مسئول تنفيذ القرار (assignee) يحدّث حالة التنفيذ وملاحظة المتابعة لقراراته فقط.
-- إصلاح: api.board_member_report كان يعدّ «معتذر» والقيمة المسجّلة «غائب بعذر» ⇒ الغياب بعذر صفر دائماً.

create or replace function api.handle_board_me(p_action text, p jsonb, uid uuid, pid uuid) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare
  today date := (now() at time zone 'Africa/Cairo')::date;
  seat governance.board_seats; t governance.terms; d governance.decisions; v_st text;
begin
  if pid is null then return api.err('هذه الوحدة لأعضاء مجلس الإدارة.'); end if;
  select * into seat from governance.board_seats s where s.person_id = pid and s.from_date <= today and (s.to_date is null or s.to_date >= today)
    order by s.from_date desc limit 1;
  if seat.id is null then return api.err('هذه الوحدة لأعضاء مجلس الإدارة الحاليين.'); end if;
  select * into t from governance.terms where id = seat.term_id;

  if p_action = 'BOARD_DEC_EXEC' then
    select * into d from governance.decisions where id = nullif(p->>'id', '')::uuid for update;
    if d.id is null or d.assignee_id is distinct from pid then return api.err('القرار غير مكلّف به أنت.'); end if;
    v_st := api.t(p, 'exec_status');
    if v_st not in ('لم يبدأ', 'قيد التنفيذ', 'منفّذ') then return api.err('اختر حالة التنفيذ.'); end if;
    update governance.decisions set exec_status = v_st,
      executed_at = case when v_st = 'منفّذ' then coalesce(executed_at, today) else null end,
      follow_up = coalesce(api.t(p, 'follow_up'), follow_up)
    where id = d.id;
    return api.ok();
  elsif p_action <> 'BOARD_ME' then
    return api.err('عملية غير معروفة: ' || p_action);
  end if;

  return api.ok(jsonb_build_object(
    'seat', jsonb_build_object('role', seat.role, 'from_date', seat.from_date, 'join_method', seat.join_method,
      'cand', (select jsonb_build_object('votes', c.votes, 'rank', c.rank, 'position', c.position, 'result', c.result)
               from governance.candidates c where c.term_id = seat.term_id and c.person_id = pid limit 1)),
    'term', jsonb_build_object('title', t.title, 'start_date', t.start_date, 'end_date', t.end_date, 'election_date', t.election_date,
      'target_seats', t.target_seats, 'days_left', greatest(0, t.end_date - today)),
    'board', coalesce((select jsonb_agg(jsonb_build_object('full_name', pc.full_name, 'role', s.role, 'from_date', s.from_date,
                 'join_method', s.join_method, 'me', s.person_id = pid)
               order by case s.role when 'رئيس المجلس' then 1 when 'الأمين العام' then 2 when 'أمين الصندوق' then 3 else 4 end, s.from_date, pc.full_name)
             from governance.board_seats s join core.person_current pc on pc.id = s.person_id
             where s.term_id = seat.term_id and s.from_date <= today and (s.to_date is null or s.to_date >= today)), '[]'),
    'meetings', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'no', m.meeting_no, 'title', m.title, 'kind', m.kind,
                 'date', m.meeting_date, 'time', m.meeting_time, 'venue', m.venue, 'status', m.status,
                 'agenda', case when m.meeting_date >= today then m.agenda end,
                 'present', q.p, 'seats', q.n,
                 'mine', case when m.meeting_date < seat.from_date then null
                              else coalesce(a.status, case when q.r > 0 then 'غائب' end) end,
                 'decisions', (select count(*) from governance.decisions x where x.meeting_id = m.id and x.status <> 'ملغى'),
                 'allowance', case when a.status = 'حاضر' then ma.rate end)
               order by m.meeting_date desc, m.meeting_no desc)
             from governance.meetings m
             left join governance.attendance a on a.meeting_id = m.id and a.person_id = pid
             left join governance.meeting_allowances ma on ma.meeting_id = m.id
             cross join lateral (select count(*) filter (where x.status = 'حاضر')::int p, count(*)::int r,
                 (select count(*)::int from governance.board_seats bs where bs.from_date <= m.meeting_date and (bs.to_date is null or bs.to_date >= m.meeting_date)) n
               from governance.attendance x where x.meeting_id = m.id) q
             where m.term_id = seat.term_id), '[]'),
    'decisions', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'no', x.decision_no, 'date', m.meeting_date, 'meeting_no', m.meeting_no,
                 'text', x.text, 'category', x.category, 'amount', x.amount, 'for', x.votes_for, 'against', x.votes_against, 'abstain', x.votes_abstain,
                 'status', x.status, 'exec_status', x.exec_status, 'due_date', x.due_date, 'executed_at', x.executed_at,
                 'assignee', coalesce(x.assignee_name, (select pc.full_name from core.persons pc where pc.id = x.assignee_id)),
                 'follow_up', case when x.assignee_id = pid then x.follow_up end, 'mine', x.assignee_id = pid)
               order by m.meeting_date desc, x.seq)
             from governance.decisions x join governance.meetings m on m.id = x.meeting_id
             where m.term_id = seat.term_id and x.status <> 'ملغى'), '[]'),
    'allowances', coalesce((select jsonb_agg(jsonb_build_object('year', y, 'count', c, 'total', s) order by y desc)
             from (select extract(year from m.meeting_date)::int y, count(*)::int c, sum(ma.rate) s
                   from governance.attendance a join governance.meetings m on m.id = a.meeting_id
                   join governance.meeting_allowances ma on ma.meeting_id = m.id
                   where a.person_id = pid and a.status = 'حاضر' group by 1) z), '[]'),
    'candidates', coalesce((select jsonb_agg(jsonb_build_object('full_name', pc.full_name, 'position', c.position, 'votes', c.votes,
                 'rank', c.rank, 'result', c.result, 'me', c.person_id = pid)
               order by (c.position = 'رئيس') desc, c.rank nulls last)
             from governance.candidates c join core.persons pc on pc.id = c.person_id where c.term_id = seat.term_id), '[]')
  ));
end $$;

select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$or p_action like 'BVOTE\_%' then$a$,
  $n$or p_action like 'BVOTE\_%' or p_action like 'BOARD\_%' then$n$);
select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$    elsif p_action like 'BVOTE\_%' then return api.handle_bvote(p_action, p, uid, (s->>'pid')::uuid);$a$,
  $n$    elsif p_action like 'BOARD\_%' then return api.handle_board_me(p_action, p, uid, (s->>'pid')::uuid);
    elsif p_action like 'BVOTE\_%' then return api.handle_bvote(p_action, p, uid, (s->>'pid')::uuid);$n$);

select core.patch_function('api.board_member_report(uuid)'::regprocedure,
  $a$count(*) FILTER (WHERE status = 'معتذر') AS excused_count$a$,
  $n$count(*) FILTER (WHERE status IN ('معتذر', 'غائب بعذر')) AS excused_count$n$);

revoke all on all functions in schema api from public, anon, authenticated;

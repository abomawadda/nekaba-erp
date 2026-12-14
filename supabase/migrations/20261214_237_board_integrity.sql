-- 237: مجلس الإدارة — المرحلة 1: قيود السلامة والتنبيهات الذكية (HANDOFF §102)
-- 1) النصاب: governance.quorum(meeting) — المقاعد القائمة يوم الاجتماع، والحاضرون، والمطلوب (أكثر من النصف).
-- 2) governance.assert_meeting(meeting): يُستدعى بعد حفظ الاجتماع أو الحضور ويرفض (بتراجع كامل):
--    اجتماعاً «منعقداً» بتاريخ مستقبلي · «منعقداً» مسجّل الحضور بلا نصاب · قراراً أصواته أكثر من الحاضرين.
-- 3) الحضور يُربط بمقعد العضو يوم الاجتماع تلقائياً (seat_id) للسجلات الجديدة.
-- 4) «لا يُحذف قرار مسجّل» كان return err بعد الكتابة ⇒ يُحفظ جزء من التعديل؛ صار raise فيتراجع كل شيء.
-- 5) governance.board_watch(): تنبيه يومي لرئيس المجلس والأمين العام ومدير النظام: اجتماع فات موعده ولم يُحدَّث،
--    مقعد شاغر (مع الاحتياطي التالي)، قرار تجاوز موعد تنفيذه (ولمسئول التنفيذ). بلا تكرار نفس التنبيه خلال 7 أيام.

create or replace function governance.quorum(p_meeting uuid) returns jsonb
language sql stable set search_path to '' as $$
  select jsonb_build_object('seats', s.n, 'present', a.p, 'recorded', a.r, 'needed', s.n / 2 + 1, 'ok', a.p >= s.n / 2 + 1)
  from governance.meetings m
  cross join lateral (select count(*)::int n from governance.board_seats bs
                      where bs.from_date <= m.meeting_date and (bs.to_date is null or bs.to_date >= m.meeting_date)) s
  cross join lateral (select count(*) filter (where at.status = 'حاضر')::int p, count(*)::int r
                      from governance.attendance at where at.meeting_id = m.id) a
  where m.id = p_meeting
$$;

create or replace function governance.assert_meeting(p_meeting uuid) returns void
language plpgsql stable set search_path to '' as $$
declare m governance.meetings; q jsonb; d record;
begin
  select * into m from governance.meetings where id = p_meeting;
  if m.id is null then return; end if;
  q := governance.quorum(p_meeting);
  if m.status = 'منعقد' and m.meeting_date > (now() at time zone 'Africa/Cairo')::date then
    raise exception 'اجتماع بتاريخ قادم (%) لا يكون «منعقداً» — اجعله «مجدول».', m.meeting_date using errcode = 'check_violation';
  end if;
  if m.status = 'منعقد' and (q->>'recorded')::int > 0 and not (q->>'ok')::boolean then
    raise exception 'لم يكتمل النصاب: حضر % من % والمطلوب % على الأقل — سجّل الاجتماع «مؤجل» أو صحّح الحضور.',
      q->>'present', q->>'seats', q->>'needed' using errcode = 'check_violation';
  end if;
  if (q->>'recorded')::int > 0 then
    select x.decision_no, coalesce(x.votes_for,0) + coalesce(x.votes_against,0) + coalesce(x.votes_abstain,0) v into d
    from governance.decisions x where x.meeting_id = p_meeting and x.status <> 'ملغى'
      and coalesce(x.votes_for,0) + coalesce(x.votes_against,0) + coalesce(x.votes_abstain,0) > (q->>'present')::int limit 1;
    if d.decision_no is not null then
      raise exception 'القرار %: مجموع الأصوات (%) أكثر من عدد الحاضرين (%).', d.decision_no, d.v, q->>'present' using errcode = 'check_violation';
    end if;
  end if;
end $$;

-- ربط الحضور الجديد بالمقعد القائم يوم الاجتماع
select core.patch_function('governance.check_attendance_tenure()'::regprocedure,
  $a$
  RETURN new;
END$a$,
  $n$
  IF new.seat_id IS NULL THEN
    SELECT bs.id INTO new.seat_id FROM governance.board_seats bs
    WHERE bs.person_id = new.person_id AND bs.from_date <= v_date AND (bs.to_date IS NULL OR bs.to_date >= v_date)
    ORDER BY bs.from_date DESC LIMIT 1;
  END IF;
  RETURN new;
END$n$);

select core.patch_function('api.handle_governance(text,jsonb,uuid)'::regprocedure,
  $a$        return api.err('لا يُحذف قرار مسجّل — غيّر حالته إلى «ملغى».');
      end if;
    end if;
    return api.ok(jsonb_build_object('meeting', api.meeting_json(v_id)));$a$,
  $n$        raise exception 'لا يُحذف قرار مسجّل — غيّر حالته إلى «ملغى».' using errcode = 'check_violation';
      end if;
    end if;
    perform governance.assert_meeting(v_id);
    return api.ok(jsonb_build_object('meeting', api.meeting_json(v_id)));$n$);

select core.patch_function('api.handle_governance(text,jsonb,uuid)'::regprocedure,
  $a$    from jsonb_array_elements(coalesce(p->'attendance','[]')) a;
    return api.ok(jsonb_build_object('meeting', api.meeting_json(v_id)));$a$,
  $n$    from jsonb_array_elements(coalesce(p->'attendance','[]')) a;
    perform governance.assert_meeting(v_id);
    return api.ok(jsonb_build_object('meeting', api.meeting_json(v_id)));$n$);

create or replace function governance.board_watch(p_notify boolean default true) returns jsonb
language plpgsql set search_path to '' as $$
declare
  today date := (now() at time zone 'Africa/Cairo')::date;
  t governance.terms; items jsonb := '[]'; r record; n int := 0; seats int; nxt record;
begin
  select * into t from governance.terms where status = 'جارية' order by start_date desc limit 1;
  -- اجتماعات فات موعدها وما زالت «مجدول»
  for r in select m.meeting_no, m.meeting_date from governance.meetings m where m.status = 'مجدول' and m.meeting_date < today order by m.meeting_date loop
    items := items || jsonb_build_object('kind', 'meeting', 'title', format('🗓️ الاجتماع رقم %s فات موعده', r.meeting_no),
      'body', format('بتاريخ %s وما زال «مجدول» — حدّث حالته (منعقد/مؤجل) وسجّل الحضور والقرارات.', r.meeting_date), 'link', '#/meetings', 'to', null);
  end loop;
  -- مقعد شاغر
  if t.id is not null then
    select count(*) into seats from governance.board_seats s where s.term_id = t.id and s.from_date <= today and (s.to_date is null or s.to_date >= today);
    if seats < coalesce(t.target_seats, 0) then
      select c.rank, p.full_name into nxt from governance.candidates c join core.person_current p on p.id = c.person_id
      where c.term_id = t.id and c.result = 'احتياطي' and p.member_state = 'نشط'
        and not exists (select 1 from governance.board_seats s where s.person_id = c.person_id and (s.to_date is null or s.to_date >= today))
      order by c.rank nulls last limit 1;
      items := items || jsonb_build_object('kind', 'vacancy', 'title', format('🪑 مقعد شاغر في المجلس (%s من %s)', seats, t.target_seats),
        'body', case when nxt.full_name is not null then format('الاحتياطي التالي حسب نتيجة الانتخابات: %s (ترتيب %s) — يلزم قرار التصعيد ثم إضافة المقعد.', nxt.full_name, nxt.rank)
                     else 'لا يوجد احتياطي متاح — راجع اللائحة.' end, 'link', '#/board', 'to', null);
    end if;
  end if;
  -- قرارات تجاوزت موعد التنفيذ
  for r in select d.decision_no, d.due_date, d.assignee_id from governance.decisions d
           where d.due_date < today and d.status <> 'ملغى' and coalesce(d.exec_status, '') not in ('منفّذ', 'لا يتطلب تنفيذ') order by d.due_date loop
    items := items || jsonb_build_object('kind', 'decision', 'title', format('⚖️ القرار %s تجاوز موعد تنفيذه', r.decision_no),
      'body', format('موعد التنفيذ كان %s ولم يُسجَّل تنفيذه.', r.due_date), 'link', '#/decisions', 'to', r.assignee_id);
  end loop;
  if p_notify then
    for r in
      select i->>'title' title, i->>'body' body, i->>'link' link, x.person_id, x.user_id
      from jsonb_array_elements(items) i
      cross join lateral (
        select s.person_id, null::uuid user_id from governance.board_seats s
          where s.role in ('رئيس المجلس', 'الأمين العام') and s.from_date <= today and (s.to_date is null or s.to_date >= today)
        union select (i->>'to')::uuid, null where i->>'to' is not null
        union select u.person_id, case when u.person_id is null then u.id end from core.user_roles ur join core.users u on u.id = ur.user_id
          where ur.role = 'SYS_ADMIN' and u.active and (ur.expires_at is null or ur.expires_at > now())) x
      where not exists (select 1 from core.notifications nt where nt.title = i->>'title' and nt.created_at > now() - interval '7 days'
                          and (nt.person_id = x.person_id or nt.user_id = x.user_id))
    loop
      insert into core.notifications(person_id, user_id, kind, title, body, link) values (r.person_id, r.user_id, 'المجلس', r.title, r.body, r.link);
      n := n + 1;
    end loop;
  end if;
  return jsonb_build_object('items', items, 'sent', n);
end $$;

revoke all on all functions in schema governance from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;
select cron.unschedule('board-watch-daily') where exists (select 1 from cron.job where jobname = 'board-watch-daily');
select cron.schedule('board-watch-daily', '29 6 * * *', $c$select governance.board_watch(true)$c$);

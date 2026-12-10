-- 198: تصويت المجلس الإلكتروني على بنود جدول الأعمال + محضر تلقائي للتوقيع.
--      الرئيس/الأمين العام (أو governance.manage) يضيف بنود الجلسة ويفتح التصويت بمدة → إشعار لأعضاء المجلس الحاليين،
--      كل عضو مجلس يصوّت (موافق/غير موافق/ممتنع) ويقدر يغيّر صوته طول ما البند مفتوح،
--      عند الإقفال (يدوياً أو بانتهاء المدة): لا نصاب (أقل من أغلبية المقاعد صوّتوا) = مؤجل، موافق > غير موافق = معتمد ويُسجَّل قراراً
--      برقم الجلسة/المسلسل في governance.decisions، غير ذلك = مرفوض. المحضر يُبنى من البيانات ويوقّعه كل عضو إلكترونياً.
--      بلا DROP ولا DELETE (يُطبَّق على جزأين 198a/198b).

-- ===== 198a: الجداول =====
create table if not exists governance.vote_items (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references governance.meetings(id),
  seq int not null,
  text text not null,
  category text not null default 'إداري' check (category in ('صرف','دعم نشاط','منحة','إعفاء','تكليف','موازنة','لائحة','إداري','أخرى')),
  amount numeric check (amount is null or amount >= 0),
  status text not null default 'مسودة' check (status in ('مسودة','مفتوح','مغلق','ملغى')),
  opened_at timestamptz, closes_at timestamptz, closed_at timestamptz,
  result text check (result is null or result in ('معتمد','مرفوض','مؤجل')),
  votes_for int, votes_against int, votes_abstain int, seats int,
  decision_id uuid references governance.decisions(id),
  created_by uuid, created_at timestamptz not null default now(),
  unique (meeting_id, seq));
create table if not exists governance.vote_ballots (
  item_id uuid not null references governance.vote_items(id),
  person_id uuid not null references core.persons(id),
  choice text not null check (choice in ('موافق','غير موافق','ممتنع')),
  note text,
  at timestamptz not null default now(),
  primary key (item_id, person_id));
create table if not exists governance.minutes_signs (
  meeting_id uuid not null references governance.meetings(id),
  person_id uuid not null references core.persons(id),
  signed_at timestamptz not null default now(),
  primary key (meeting_id, person_id));
alter table governance.vote_items enable row level security;
alter table governance.vote_ballots enable row level security;
alter table governance.minutes_signs enable row level security;
revoke all on governance.vote_items, governance.vote_ballots, governance.minutes_signs from public, anon, authenticated;

-- ===== 198b: الدوال =====
create or replace function governance.board_now() returns table(person_id uuid, role text, full_name text)
language sql stable set search_path = core, public, pg_temp as $$
  select distinct on (s.person_id) s.person_id, s.role, p.full_name from governance.board_seats s join core.persons p on p.id = s.person_id
  where s.person_id is not null and s.from_date <= current_date and (s.to_date is null or s.to_date >= current_date)
  order by s.person_id, s.from_date desc
$$;

-- إقفال بند: الفرز + تسجيل القرار المعتمد + إشعار المجلس
create or replace function governance.vote_close(p_item uuid, p_uid uuid) returns void
language plpgsql security definer set search_path = core, public, pg_temp as $$
declare v governance.vote_items; f int; a int; ab int; n int; v_seats int; v_res text; m governance.meetings; v_seq int; v_dec uuid; b record;
begin
  select * into v from governance.vote_items where id = p_item for update;
  if not found or v.status <> 'مفتوح' then return; end if;
  select count(*) filter (where choice = 'موافق'), count(*) filter (where choice = 'غير موافق'), count(*) filter (where choice = 'ممتنع'), count(*)
    into f, a, ab, n from governance.vote_ballots where item_id = v.id;
  select count(*) into v_seats from governance.board_now();
  v_res := case when n < floor(v_seats / 2.0) + 1 then 'مؤجل' when f > a then 'معتمد' else 'مرفوض' end;
  if v_res = 'معتمد' then
    select * into m from governance.meetings where id = v.meeting_id;
    v_seq := (select coalesce(max(seq), 0) + 1 from governance.decisions where meeting_id = m.id);
    insert into governance.decisions(meeting_id, decision_no, seq, text, category, amount, votes_for, votes_against, votes_abstain, status, exec_status, follow_up)
    values (m.id, m.meeting_no || '/' || v_seq, v_seq, v.text, v.category, v.amount, f, a, ab, 'معتمد', 'لم يبدأ', 'بالتصويت الإلكتروني')
    returning id into v_dec;
  end if;
  update governance.vote_items set status = 'مغلق', closed_at = now(), result = v_res, votes_for = f, votes_against = a, votes_abstain = ab,
    seats = v_seats, decision_id = v_dec where id = v.id;
  for b in select person_id from governance.board_now() loop
    perform core.notify(b.person_id, 'governance', '🗳️ نتيجة التصويت: ' || v_res,
      left(v.text, 90) || ' — موافق ' || f || ' · غير موافق ' || a || ' · ممتنع ' || ab, '#/boardvote/' || v.meeting_id);
  end loop;
end $$;

create or replace function governance.vote_autoclose() returns integer
language plpgsql security definer set search_path = core, public, pg_temp as $$
declare r record; n int := 0;
begin
  for r in select id from governance.vote_items where status = 'مفتوح' and closes_at is not null and closes_at <= now() loop
    perform governance.vote_close(r.id, null); n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function governance.vote_close(uuid, uuid), governance.vote_autoclose(), governance.board_now() from public, anon, authenticated;

create or replace function api.bvote_meeting(p_id uuid, pid uuid, p_mg boolean) returns jsonb
language sql stable set search_path = core, public, pg_temp as $$
  select jsonb_build_object('id', m.id, 'meeting_no', m.meeting_no, 'title', m.title, 'kind', m.kind, 'meeting_date', m.meeting_date,
    'meeting_time', m.meeting_time, 'venue', m.venue, 'status', m.status, 'term_title', t.title,
    'board', coalesce((select jsonb_agg(jsonb_build_object('person_id', b.person_id, 'full_name', b.full_name, 'role', b.role,
        'signed_at', (select signed_at from governance.minutes_signs s where s.meeting_id = m.id and s.person_id = b.person_id)) order by b.role <> 'رئيس المجلس', b.role <> 'الأمين العام', b.role <> 'أمين الصندوق', b.full_name)
      from governance.board_now() b), '[]'),
    'attendance', coalesce((select jsonb_agg(jsonb_build_object('full_name', p.full_name, 'status', a.status) order by p.full_name)
      from governance.attendance a join core.persons p on p.id = a.person_id where a.meeting_id = m.id), '[]'),
    'mySigned', (select signed_at from governance.minutes_signs s where s.meeting_id = m.id and s.person_id = pid),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'seq', v.seq, 'text', v.text, 'category', v.category, 'amount', v.amount,
        'status', v.status, 'opened_at', v.opened_at, 'closes_at', v.closes_at, 'closed_at', v.closed_at, 'result', v.result,
        'votes_for', v.votes_for, 'votes_against', v.votes_against, 'votes_abstain', v.votes_abstain, 'seats', v.seats,
        'decision_no', (select decision_no from governance.decisions d where d.id = v.decision_id),
        'voted', (select count(*) from governance.vote_ballots x where x.item_id = v.id),
        'myChoice', (select choice from governance.vote_ballots x where x.item_id = v.id and x.person_id = pid),
        'voters', case when v.status = 'مغلق' or p_mg then (select jsonb_agg(jsonb_build_object('full_name', pp.full_name,
            'choice', case when v.status = 'مغلق' then x.choice end) order by pp.full_name)
          from governance.vote_ballots x join core.persons pp on pp.id = x.person_id where x.item_id = v.id) end) order by v.seq)
      from governance.vote_items v where v.meeting_id = m.id and v.status <> 'ملغى'), '[]'))
  from governance.meetings m left join governance.terms t on t.id = m.term_id where m.id = p_id
$$;

create or replace function api.handle_bvote(p_action text, p jsonb, uid uuid, pid uuid) returns jsonb
language plpgsql security definer set search_path = core, public, pg_temp as $$
declare v_role text := case when pid is not null then governance.board_role_at(pid) end;
  v_voter boolean; v_mg boolean; v_view boolean; v_it governance.vote_items; v_mid uuid; v_term uuid; v_no int; v_hours numeric; b record; n int;
begin
  v_voter := v_role is not null;
  v_mg := core.can(uid, 'governance.manage') or coalesce(v_role in ('رئيس المجلس','الأمين العام'), false);
  v_view := v_voter or v_mg or core.can(uid, 'governance.view');
  if not v_view then return api.err('التصويت الإلكتروني لأعضاء المجلس فقط.'); end if;
  perform governance.vote_autoclose();

  if p_action = 'BVOTE_HOME' then
    return api.ok(jsonb_build_object('isVoter', v_voter, 'canManage', v_mg, 'role', v_role,
      'pending', case when v_voter then (select count(*) from governance.vote_items v where v.status = 'مفتوح'
          and not exists (select 1 from governance.vote_ballots x where x.item_id = v.id and x.person_id = pid)) else 0 end,
      'meetings', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'meeting_no', m.meeting_no, 'title', m.title, 'meeting_date', m.meeting_date,
          'status', m.status, 'items', (select count(*) from governance.vote_items v where v.meeting_id = m.id and v.status <> 'ملغى'),
          'open', (select count(*) from governance.vote_items v where v.meeting_id = m.id and v.status = 'مفتوح'),
          'myPending', case when v_voter then (select count(*) from governance.vote_items v where v.meeting_id = m.id and v.status = 'مفتوح'
              and not exists (select 1 from governance.vote_ballots x where x.item_id = v.id and x.person_id = pid)) else 0 end,
          'signed', (select count(*) from governance.minutes_signs s where s.meeting_id = m.id)) order by m.meeting_date desc, m.meeting_no desc)
        from governance.meetings m where m.status <> 'ملغى' and (m.meeting_date >= current_date - 120
          or exists (select 1 from governance.vote_items v where v.meeting_id = m.id and v.status in ('مسودة','مفتوح')))), '[]')));

  elsif p_action = 'BVOTE_MEETING' then
    if not exists (select 1 from governance.meetings where id = (p->>'id')::uuid) then return api.err('الجلسة غير موجودة.'); end if;
    return api.ok(jsonb_build_object('meeting', api.bvote_meeting((p->>'id')::uuid, pid, v_mg), 'isVoter', v_voter, 'canManage', v_mg));

  elsif p_action = 'BVOTE_CAST' then
    if not v_voter then return api.err('التصويت لأعضاء المجلس الحاليين فقط.'); end if;
    select * into v_it from governance.vote_items where id = (p->>'id')::uuid for update;
    if not found then return api.err('البند غير موجود.'); end if;
    if v_it.status <> 'مفتوح' then return api.err('التصويت على البند ده مقفول.'); end if;
    if coalesce(p->>'choice','') not in ('موافق','غير موافق','ممتنع') then return api.err('اختار: موافق أو غير موافق أو ممتنع.'); end if;
    insert into governance.vote_ballots(item_id, person_id, choice, note) values (v_it.id, pid, p->>'choice', nullif(btrim(coalesce(p->>'note','')), ''))
    on conflict (item_id, person_id) do update set choice = excluded.choice, note = excluded.note, at = now();
    -- لو كل المجلس صوّت يُقفل البند تلقائياً
    if (select count(*) from governance.vote_ballots where item_id = v_it.id) >= (select count(*) from governance.board_now()) then perform governance.vote_close(v_it.id, uid); end if;
    return api.ok(jsonb_build_object('meeting', api.bvote_meeting(v_it.meeting_id, pid, v_mg)));

  elsif p_action = 'BVOTE_SIGN' then
    if not v_voter then return api.err('التوقيع لأعضاء المجلس الحاليين فقط.'); end if;
    v_mid := (p->>'meetingId')::uuid;
    if not exists (select 1 from governance.vote_items where meeting_id = v_mid and status = 'مغلق') then return api.err('مفيش بنود اتقفلت في الجلسة دي لسه.'); end if;
    if exists (select 1 from governance.vote_items where meeting_id = v_mid and status in ('مسودة','مفتوح')) then return api.err('فيه بنود لسه مفتوحة — التوقيع بعد إقفال كل البنود.'); end if;
    insert into governance.minutes_signs(meeting_id, person_id) values (v_mid, pid) on conflict do nothing;
    return api.ok(jsonb_build_object('meeting', api.bvote_meeting(v_mid, pid, v_mg)));
  end if;

  if not v_mg then return api.err('غير مسموح.'); end if;

  if p_action = 'BVOTE_NEW_MEETING' then
    v_term := (select id from governance.terms where status = 'جارية' limit 1);
    if v_term is null then return api.err('مفيش دورة مجلس جارية.'); end if;
    if nullif(btrim(coalesce(p->>'title','')), '') is null or nullif(p->>'meeting_date','') is null then return api.err('العنوان والتاريخ مطلوبان.'); end if;
    v_no := (select coalesce(max(meeting_no), 0) + 1 from governance.meetings where term_id = v_term);
    insert into governance.meetings(term_id, meeting_no, title, kind, meeting_date, meeting_time, venue, agenda, status, notes)
    values (v_term, v_no, btrim(p->>'title'), case when p->>'kind' in ('عادي','طارئ') then p->>'kind' else 'عادي' end, (p->>'meeting_date')::date,
      nullif(btrim(coalesce(p->>'meeting_time','')), ''), nullif(btrim(coalesce(p->>'venue','')), ''), '[]', 'مجدول', 'أُنشئت من التصويت الإلكتروني')
    returning id into v_mid;
    return api.ok(jsonb_build_object('id', v_mid));

  elsif p_action = 'BVOTE_SAVE_ITEM' then
    if nullif(btrim(coalesce(p->>'text','')), '') is null then return api.err('اكتب نص البند.'); end if;
    if coalesce(p->>'category','إداري') not in ('صرف','دعم نشاط','منحة','إعفاء','تكليف','موازنة','لائحة','إداري','أخرى') then return api.err('فئة غير صالحة.'); end if;
    if (p->>'id') is null then
      v_mid := (p->>'meetingId')::uuid;
      if not exists (select 1 from governance.meetings where id = v_mid and status <> 'ملغى') then return api.err('الجلسة غير موجودة.'); end if;
      insert into governance.vote_items(meeting_id, seq, text, category, amount, created_by)
      values (v_mid, (select coalesce(max(seq), 0) + 1 from governance.vote_items where meeting_id = v_mid), btrim(p->>'text'),
        coalesce(nullif(p->>'category',''), 'إداري'), nullif(p->>'amount','')::numeric, uid);
    else
      select * into v_it from governance.vote_items where id = (p->>'id')::uuid for update;
      if not found then return api.err('البند غير موجود.'); end if;
      if v_it.status <> 'مسودة' then return api.err('مينفعش تعدّل بند بعد فتح التصويت.'); end if;
      update governance.vote_items set text = btrim(p->>'text'), category = coalesce(nullif(p->>'category',''), 'إداري'), amount = nullif(p->>'amount','')::numeric where id = v_it.id;
      v_mid := v_it.meeting_id;
    end if;
    -- جدول أعمال الجلسة = نصوص البنود
    update governance.meetings set agenda = (select coalesce(jsonb_agg(text order by seq), '[]') from governance.vote_items where meeting_id = v_mid and status <> 'ملغى') where id = v_mid;
    return api.ok(jsonb_build_object('meeting', api.bvote_meeting(v_mid, pid, v_mg)));

  elsif p_action = 'BVOTE_OPEN' then
    v_mid := (p->>'meetingId')::uuid; v_hours := coalesce(nullif(p->>'hours','')::numeric, 48);
    if v_hours < 1 or v_hours > 336 then return api.err('مدة التصويت من ساعة لـ 14 يوم.'); end if;
    update governance.vote_items set status = 'مفتوح', opened_at = now(), closes_at = now() + make_interval(secs => v_hours * 3600)
    where meeting_id = v_mid and status = 'مسودة' and ((p->>'id') is null or id = (p->>'id')::uuid);
    get diagnostics n = row_count;
    if n = 0 then return api.err('مفيش بنود مسودة للفتح.'); end if;
    for b in select person_id from governance.board_now() loop
      perform core.notify(b.person_id, 'governance', '🗳️ تصويت إلكتروني جديد',
        n || ' بند في جلسة «' || (select title from governance.meetings where id = v_mid) || '» — صوّت قبل ' || to_char((now() + make_interval(secs => v_hours * 3600)) at time zone 'Africa/Cairo', 'YYYY/MM/DD HH12:MI'), '#/boardvote/' || v_mid);
    end loop;
    return api.ok(jsonb_build_object('opened', n, 'meeting', api.bvote_meeting(v_mid, pid, v_mg)));

  elsif p_action = 'BVOTE_CLOSE' then
    select * into v_it from governance.vote_items where id = (p->>'id')::uuid;
    if not found or v_it.status <> 'مفتوح' then return api.err('البند مش مفتوح.'); end if;
    perform governance.vote_close(v_it.id, uid);
    return api.ok(jsonb_build_object('meeting', api.bvote_meeting(v_it.meeting_id, pid, v_mg)));

  elsif p_action = 'BVOTE_CANCEL' then
    select * into v_it from governance.vote_items where id = (p->>'id')::uuid for update;
    if not found or v_it.status not in ('مسودة','مفتوح') then return api.err('مينفعش إلغاء البند ده.'); end if;
    update governance.vote_items set status = 'ملغى', closed_at = now() where id = v_it.id;
    update governance.meetings set agenda = (select coalesce(jsonb_agg(text order by seq), '[]') from governance.vote_items where meeting_id = v_it.meeting_id and status <> 'ملغى') where id = v_it.meeting_id;
    return api.ok(jsonb_build_object('meeting', api.bvote_meeting(v_it.meeting_id, pid, v_mg)));
  end if;
  return api.err('عملية غير معروفة: ' || p_action);
end $$;

select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
$a$or p_action like 'RET\_%' then$a$,
$a$or p_action like 'RET\_%' or p_action like 'BVOTE\_%' then$a$);
select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
$a$    elsif p_action like 'RET\_%' then$a$,
$a$    elsif p_action like 'BVOTE\_%' then return api.handle_bvote(p_action, p, uid, (s->>'pid')::uuid);
    elsif p_action like 'RET\_%' then$a$);

-- إقفال البنود المنتهية مدتها حتى لو محدش فتح الشاشة
select cron.schedule('board-vote-autoclose', '*/15 * * * *', $c$select governance.vote_autoclose()$c$)
where not exists (select 1 from cron.job where jobname = 'board-vote-autoclose');

revoke all on all functions in schema api from public, anon, authenticated;

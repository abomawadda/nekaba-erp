-- 242: استكمال سجل اجتماعات المجلس بقرارات المستخدم 14 ديسمبر (HANDOFF §107)
-- 1) الاجتماع 32 «مستوفى» مثل 30 و31: «الموافقة على جدول الأعمال» = 32/1 (موافق 10)، وقرار زيادة دعم الإفطار ⇒ 32/2 (موافق 10، معترض 0، ممتنع 0).
-- 2) حذف اجتماع التجربة 33 (2026-12-11، جدول أعماله «تجربة»، بلا حضور ولا قرارات) وبند تصويته التجريبي.
-- 3) اجتماع شهري منعقد يوم الأحد الأول من كل شهر من أبريل حتى ديسمبر 2026 (33–41): 10:00 صباحاً، مكتب الأستاذ محمود صالح،
--    جدول الأعمال وقرار وحيد «الموافقة على جدول الأعمال» (موافق = عدد الحاضرين)، حضور كل أصحاب المقاعد القائمة يومها (10).
--    البدل يظهر مستحقاً غير مصروف (قرار المستخدم) — لا قيود ولا صرف هنا.

-- 1) الاجتماع 32
update governance.decisions d set seq = 2, decision_no = '32/2', votes_for = 10, votes_against = 0, votes_abstain = 0
  from governance.meetings m
 where m.id = d.meeting_id and m.meeting_no = 32 and m.term_id = (select id from governance.terms where status = 'جارية')
   and d.seq = 1 and d.text like 'الموافقة على زيادة الدعم المقدم لإفطار رمضان%';
insert into governance.decisions(meeting_id, decision_no, seq, text, category, votes_for, votes_against, votes_abstain, status, exec_status)
select m.id, '32/1', 1, 'الموافقة على جدول الأعمال', 'إداري', 10, 0, 0, 'معتمد', 'لا يتطلب تنفيذ'
  from governance.meetings m
 where m.meeting_no = 32 and m.term_id = (select id from governance.terms where status = 'جارية')
   and not exists (select 1 from governance.decisions x where x.meeting_id = m.id and x.seq = 1);
update governance.meetings set agenda = '["الموافقة على جدول الأعمال", "الموافقة على زيادة الدعم المقدم لإفطار رمضان 2026 بمبلغ 16000"]'::jsonb
 where meeting_no = 32 and term_id = (select id from governance.terms where status = 'جارية');

-- 2) اجتماع التجربة 33
delete from governance.vote_ballots where item_id in (select v.id from governance.vote_items v join governance.meetings m on m.id = v.meeting_id
  where m.meeting_no = 33 and m.status = 'مجدول' and m.agenda = '["تجربة"]'::jsonb);
delete from governance.vote_items where meeting_id in (select id from governance.meetings where meeting_no = 33 and status = 'مجدول' and agenda = '["تجربة"]'::jsonb);
delete from governance.meetings where meeting_no = 33 and status = 'مجدول' and agenda = '["تجربة"]'::jsonb
  and not exists (select 1 from governance.attendance a where a.meeting_id = governance.meetings.id)
  and not exists (select 1 from governance.decisions d where d.meeting_id = governance.meetings.id);

-- 3) الاجتماعات الشهرية 33–41
do $$
declare t uuid := (select id from governance.terms where status = 'جارية'); mo int; d date; n int := 33; mid uuid; pres int;
begin
  for mo in 4..12 loop
    d := make_date(2026, mo, 1); d := d + ((7 - extract(dow from d)::int) % 7);   -- أول أحد في الشهر
    if exists (select 1 from governance.meetings where term_id = t and meeting_date = d) then raise exception 'يوجد اجتماع بتاريخ %', d; end if;
    insert into governance.meetings(term_id, meeting_no, title, kind, meeting_date, meeting_time, venue, agenda, status)
    values (t, n, 'اجتماع رقم ' || n, 'عادي', d, '10:00', 'مكتب الأستاذ محمود صالح', '["الموافقة على جدول الأعمال"]'::jsonb, 'منعقد')
    returning id into mid;
    insert into governance.attendance(meeting_id, person_id, status) select mid, b.person_id, 'حاضر' from governance.board_at(d) b;
    get diagnostics pres = row_count;
    insert into governance.decisions(meeting_id, decision_no, seq, text, category, votes_for, votes_against, votes_abstain, status, exec_status)
    values (mid, n || '/1', 1, 'الموافقة على جدول الأعمال', 'إداري', pres, 0, 0, 'معتمد', 'لا يتطلب تنفيذ');
    perform governance.assert_meeting(mid);
    n := n + 1;
  end loop;
end $$;

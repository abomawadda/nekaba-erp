-- 1) وصف بدل الجلسات/الضيافة بلا تكرار التاريخ (التاريخ في حقله): «اجتماع N لمجلس الإدارة»
update benefits.ledger set notes = 'اجتماع ' || substring(notes from 'اجتماع (\d+)') || ' لمجلس الإدارة'
where category in ('بدل جلسات', 'بدل ضيافة') and notes ~ 'اجتماع \d+'
  and notes is distinct from 'اجتماع ' || substring(notes from 'اجتماع (\d+)') || ' لمجلس الإدارة';

-- 2) رحلة الفيوم: وصف مختصر موحّد
update benefits.ledger set basis = 'رحلة الفيوم والحسين — قرار المجلس 29/2',
  notes = case when source_ref = 'EV:6' then 'بدل إشراف الرحلة'
               else 'دعم ' || replace(regexp_replace(notes, '\s*\(العضو ببدل إشراف\)', ''), '1 من الأسرة', 'فرد من الأسرة') end
where source_ref in ('EV:5', 'EV:6') and basis like 'رحلة الفيوم والحسين%' and basis <> 'رحلة الفيوم والحسين — قرار المجلس 29/2';

-- 3) المنهجية للمستقبل: أي بدل جلسات/ضيافة من تسوية يُسجَّل بتاريخ الاجتماع ووصف موحّد
select core.patch_function('benefits.from_settlement_line()'::regprocedure,
$o$perform benefits.record(v_pid, coalesce(new.doc_date, s.settle_date), v_kind, new.category,$o$,
$n$perform benefits.record(v_pid, coalesce((select m.meeting_date from governance.meetings m
        where new.category in ('بدل جلسات','بدل ضيافة') and m.meeting_no = substring(new.notes from 'اجتماع (\d+)')::int
        order by m.meeting_date desc limit 1), new.doc_date, s.settle_date), v_kind, new.category,$n$);
select core.patch_function('benefits.from_settlement_line()'::regprocedure,
$o$coalesce(v_nos, 'بدون رقم'), v_dec, new.notes);$o$,
$n$coalesce(v_nos, 'بدون رقم'), v_dec,
      case when new.category in ('بدل جلسات','بدل ضيافة') and new.notes ~ 'اجتماع \d+'
           then 'اجتماع ' || substring(new.notes from 'اجتماع (\d+)') || ' لمجلس الإدارة' else new.notes end);$n$);
revoke all on all functions in schema api from public, anon, authenticated;

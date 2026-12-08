-- منهجية ثابتة لبدل الجلسات وبدل الضيافة لكل الأعضاء:
-- التاريخ = تاريخ الاجتماع، والوصف موحّد «اجتماع N بتاريخ dd/mm/yyyy»، والمبالغ والسجلات كما هي (كشف المصروف هو المعتمد).
update benefits.ledger l set benefit_date = m.meeting_date,
  notes = 'اجتماع ' || m.meeting_no || ' بتاريخ ' || to_char(m.meeting_date, 'DD/MM/YYYY')
from governance.meetings m
where l.category in ('بدل جلسات', 'بدل ضيافة')
  and m.meeting_no = substring(l.notes from 'اجتماع (\d+)')::int
  and (l.benefit_date is distinct from m.meeting_date or l.notes is distinct from 'اجتماع ' || m.meeting_no || ' بتاريخ ' || to_char(m.meeting_date, 'DD/MM/YYYY'));
-- كشف الحضور يتبع كشف بدل الجلسات المصروف (اجتماعا 2 و3)
update governance.attendance a set status = 'حاضر'
from governance.meetings m, benefits.ledger l
where a.meeting_id = m.id and l.person_id = a.person_id and l.category = 'بدل جلسات'
  and substring(l.notes from 'اجتماع (\d+)')::int = m.meeting_no and m.meeting_no in (2, 3) and a.status <> 'حاضر';

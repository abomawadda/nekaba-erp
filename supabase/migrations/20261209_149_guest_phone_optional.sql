-- ضيوف السجلات التاريخية قد لا يُعرف موبايلهم
alter table core.guests alter column phone drop not null;
-- رحلة المتحف: ضيفان من خارج النقابة العامة (G-2026-00002 فردان 900، G-2026-00003 فرد 450) أُدرجا مباشرة في قاعدة البيانات
-- (بياناتهما الشخصية لا تُرفع للمستودع)، والسعة صارت 98.
update activities.activities set capacity = 98 where code = 'ACT-2025-00002';
-- رحلة المتحف: حذف وصف الفئة (طفل/طالب) من صلة المرافقين، ونقطة التجمع أمام الاستاد
update activities.booking_people bp set relation = regexp_replace(relation, '\s*\((طفل|طالب)\)$', '')
  from activities.bookings b join activities.activities a on a.id = b.activity_id
  where b.id = bp.booking_id and a.code = 'ACT-2025-00002' and bp.relation ~ '\((طفل|طالب)\)$';
update activities.activities set program = '[{"text":"أمام الاستاد"}]'::jsonb where code = 'ACT-2025-00002';

-- ضيوف السجلات التاريخية قد لا يُعرف موبايلهم
alter table core.guests alter column phone drop not null;
-- رحلة المتحف: ضيفان من خارج النقابة العامة (G-2026-00002 فردان 900، G-2026-00003 فرد 450) أُدرجا مباشرة في قاعدة البيانات
-- (بياناتهما الشخصية لا تُرفع للمستودع)، والسعة صارت 98.
update activities.activities set capacity = 98 where code = 'ACT-2025-00002';

-- حذف الفعاليات السابقة المستوردة (رحلات MyNekaba/Excel، الإفطارات، التذاكر، المسابقات غير المصروفة من الخزينة، إعفاء الإشراف)
-- وكل بنود الكتب، تمهيداً لإعادة بنائها من الكشوف — مع نسخة احتياطية في legacy. لا أثر على الخزينة أو القيود.
alter table benefits.ledger drop constraint ledger_amount_check;
alter table benefits.ledger add constraint ledger_amount_check check (amount >= 0);

create table if not exists legacy.benefits_purged_20261209 as select * from benefits.ledger where false;

with del as (select id from benefits.ledger where status = 'فعّالة' and source_module in ('MyNekaba','يدوي') and (
  (source_module = 'MyNekaba' and category in ('دعم رحلة','إعفاء إشراف فعالية','جوائز نقدية'))
  or source_ref like 'XLS2025:TRIP:%' or source_ref like 'XLS2025:MEAL:%' or source_ref like 'XLS2025:TKT:%'
  or source_ref like 'XLS2025:COMP:%' or source_ref like 'XLS2025:BOOKS:%'
  or category in ('دعم إفطار رمضان ٢٠٢٥','دعم إفطار رمضان ٢٠٢٦','خصم مبادرة الكتب حتى ٢٠٢٦')))
insert into legacy.benefits_purged_20261209 select l.* from benefits.ledger l join del using (id);

delete from benefits.ledger where id in (select id from legacy.benefits_purged_20261209);

update benefits.ledger set notes = 'تسليم ' || amount::int || ' إقرار ذمة مالية', amount = 0
 where category = 'إقرار ذمة مالية' and amount > 0;

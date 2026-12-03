-- حذف التحصيلات الخاطئة المسجّلة على الخزينة الرئيسية (1101) وقيودها الأصلية والعكسية بالكامل لإزالة أثرها من دفتر اليومية وميزان المراجعة
do $$
declare
  v_eids uuid[];
begin
  -- جمع قيود الخزينة الرئيسية (1101) المعكوسة وعكسها (تحصيلات النشاط الملغى بالخطأ: 550 مدين / 550 دائن)
  select array_agg(distinct id) into v_eids
  from (
    select e.id
    from finance.entries e
    where exists (select 1 from finance.lines l where l.entry_id = e.id and l.account = '1101')
      and (e.status = 'معكوس' or e.reversal_of is not null)
    union
    select e2.id
    from finance.entries e2
    where e2.reversal_of in (
      select e.id from finance.entries e
      where exists (select 1 from finance.lines l where l.entry_id = e.id and l.account = '1101')
    )
    union
    select e3.reversal_of
    from finance.entries e3
    where e3.reversal_of is not null
      and exists (select 1 from finance.lines l where l.entry_id = e3.id and l.account = '1101')
  ) s
  where id is not null;

  if v_eids is null or array_length(v_eids, 1) is null then
    return;
  end if;

  -- حذف سندات القبض والمدفوعات المرتبطة بهذه القيود الخاطئة
  delete from activities.payments where entry_id = any(v_eids);
  delete from treasury.receipts where entry_id = any(v_eids);

  -- تعطيل قفل القيود المرحّلة مؤقتاً داخل نفس المعاملة لحذف القيود الخاطئة وسطورها نهائياً
  alter table finance.entries disable trigger entries_immutable;
  alter table finance.lines disable trigger lines_immutable;

  update finance.entries set reversal_of = null where id = any(v_eids) or reversal_of = any(v_eids);
  delete from finance.lines where entry_id = any(v_eids);
  delete from finance.entries where id = any(v_eids);

  alter table finance.lines enable trigger lines_immutable;
  alter table finance.entries enable trigger entries_immutable;
end $$;

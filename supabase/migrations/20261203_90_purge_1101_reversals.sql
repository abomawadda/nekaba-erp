-- حذف قيود العكس المتبقية على الخزينة الرئيسية (1101) التي أُنشئت بـ source = 'عكس' (550 ج دائن) لإزالة أثرها بالكامل من ميزان المراجعة ودفتر اليومية
do $$
declare
  v_eids uuid[];
begin
  select array_agg(distinct e.id) into v_eids
  from finance.entries e
  where e.source = 'عكس'
    and exists (select 1 from finance.lines l where l.entry_id = e.id and l.account = '1101');

  if v_eids is null or array_length(v_eids, 1) is null then
    return;
  end if;

  alter table finance.entries disable trigger entries_immutable;
  alter table finance.lines disable trigger lines_immutable;

  delete from finance.lines where entry_id = any(v_eids);
  delete from finance.entries where id = any(v_eids);

  alter table finance.lines enable trigger lines_immutable;
  alter table finance.entries enable trigger entries_immutable;
end $$;

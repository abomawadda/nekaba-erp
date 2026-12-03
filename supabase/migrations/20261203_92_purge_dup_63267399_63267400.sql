-- حذف الشيكين المكررين الملغيين من الاستيراد القديم (63267399 / 63267400) مع قيودهما المكررة وقيود العكس المقابلة لها
-- بصافي أثر محاسبي = صفر تماماً على جميع الحسابات والمركز المالي، مع إبقاء الشيكين الصحيحين وتسويتهما المجمّعة بلا أي مساس
do $$
declare
  v_cids uuid[];
  v_eids uuid[];
  v_imbalance numeric;
begin
  -- 1) تحديد صفّي الشيكين المكررين الملغيين فقط (مع ضمان وجود شيك صحيح مطابق لكل رقم)
  select array_agg(c.id) into v_cids
  from treasury.cheques c
  where c.cheque_no in ('63267399', '63267400')
    and treasury.is_dup_void(c.id);

  if v_cids is null or array_length(v_cids, 1) is null then
    return;
  end if;

  -- 2) جمع القيود الأصلية المكررة + قيود العكس المقابلة لها
  select array_agg(distinct eid) into v_eids
  from (
    select c.entry_id as eid from treasury.cheques c where c.id = any(v_cids) and c.entry_id is not null
    union
    select c.void_entry_id as eid from treasury.cheques c where c.id = any(v_cids) and c.void_entry_id is not null
    union
    select e.id as eid
    from finance.entries e
    where e.source = 'عكس'
      and e.source_ref in (select c.entry_id::text from treasury.cheques c where c.id = any(v_cids) and c.entry_id is not null)
  ) s;

  -- 3) صمام أمان محاسبي: التأكد من أن صافي أثر القيود المحذوفة = 0.00 على كل حساب (المركز المالي لا يتغير بقرش واحد)
  select coalesce(max(abs(net)), 0) into v_imbalance
  from (
    select l.account, sum(l.debit - l.credit) as net
    from finance.lines l
    where l.entry_id = any(v_eids)
    group by l.account
  ) t;

  if v_imbalance >= 0.005 then
    raise exception 'تم الإيقاف لحماية المركز المالي: صافي أثر القيود المحددة غير صفري (%)', v_imbalance;
  end if;

  -- 4) حذف الصفين المكررين الملغيين (وليس الشيكين الصحيحين) ثم حذف القيود المكررة وعكسها
  delete from treasury.cheques where id = any(v_cids);

  if v_eids is not null and array_length(v_eids, 1) > 0 then
    alter table finance.entries disable trigger entries_immutable;
    alter table finance.lines disable trigger lines_immutable;

    update finance.entries set reversal_of = null where id = any(v_eids) or reversal_of = any(v_eids);
    delete from finance.lines where entry_id = any(v_eids);
    delete from finance.entries where id = any(v_eids);

    alter table finance.lines enable trigger lines_immutable;
    alter table finance.entries enable trigger entries_immutable;
  end if;
end $$;

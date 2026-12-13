-- قرار المستخدم (13 ديسمبر): عكس قيد من سنة أُقفلت يُحسب في سنة القيد الأصلي لا في سنة العكس.
-- بما أن السنة المقفلة لا يُرحّل فيها، فبنود الإيرادات/المصروفات (4/5) في القيد العكسي تُحمَّل على
-- حـ/ 3201 «فائض/عجز سنوات سابقة» (تسوية سنوات سابقة)، وباقي الحسابات (البنك/العهد…) تُعكس كما هي.

create or replace function finance.year_closed(p_year int) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from finance.entries where entry_date = make_date(p_year, 12, 31)
                 and description like 'قيد الإقفال السنوي%' and status = 'مرحّل')
$$;

select core.patch_function('finance.reverse_safe(uuid,text,text)',
  'declare e finance.entries; v_date date;', 'declare e finance.entries; v_date date; v_id uuid;');
select core.patch_function('finance.reverse_safe(uuid,text,text)',
  $a$  return finance.reverse(e.id, v_date, p_reason, p_actor);$a$,
  $b$  if extract(year from e.entry_date)::int < extract(year from v_date)::int and finance.year_closed(extract(year from e.entry_date)::int) then
    v_id := finance.post(jsonb_build_object('date', v_date,
      'description', 'عكس ' || e.entry_no || ' (سنة ' || extract(year from e.entry_date) || ' المقفلة ⇒ حـ/ 3201): ' || p_reason,
      'source', 'عكس', 'source_ref', e.id,
      'lines', (select jsonb_agg(jsonb_build_object(
        'account', case when left(account, 1) in ('4', '5') then '3201' else account end,
        'debit', credit, 'credit', debit,
        'cost_center', case when left(account, 1) in ('4', '5') then null else cost_center end,
        'person_id', person_id, 'party', party, 'memo', memo)) from finance.lines where entry_id = e.id)), p_actor);
    update finance.entries set status = 'معكوس' where id = e.id;
    return v_id;
  end if;
  return finance.reverse(e.id, v_date, p_reason, p_actor);$b$);

-- ملاحظة: العكوس القائمة لشيكات ملغاة (8 شيكات 2024–2025 = 2,600) لا تحتاج تسوية: التقارير تستبعد الشيك الملغى
-- وقيد عكسه معاً (finance.entry_is_effective، migration 101) فيختفي من سنة الشيك. هذه القاعدة لمسارات
-- الحذف/التعديل التي لا تُبقي الشيك «ملغى» (BANK_*_ADMIN_DELETE/EDIT عبر finance.reverse_safe).

revoke all on function finance.year_closed(int), finance.reverse_safe(uuid,text,text) from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;

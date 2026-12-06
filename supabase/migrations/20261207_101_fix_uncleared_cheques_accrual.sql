-- تصحيح الترحيل 100 (5 ديسمبر): الشيك الصادر غير المصروف بعد هو مصروف مستحق يُثبت يوم إصداره.
-- استبعاده من ميزان المراجعة والموازنة والعهد ولوحة المؤشرات يُخفي مصروفات حقيقية.
-- القاعدة بعد التصحيح:
--   • finance.entry_is_effective  → يستبعد الشيكات الملغاة فقط (القيد وعكسه)، ويُستخدم في كل التقارير.
--   • finance.entry_in_bank       → يستبعد أيضاً الشيكات التي لم تُصرف، ويُستخدم في كشف البنك النهائي (ops_statement) فقط.
--   • مطابقة البنك تعود للصيغة القياسية: الرصيد الدفتري الكامل + شيكات معلّقة − إيداعات بالطريق.

create or replace function finance.entry_in_bank(p_entry_id uuid)
returns boolean language sql stable as $$
  select not exists (
    select 1 from treasury.cheques c
    where (c.entry_id = p_entry_id or c.void_entry_id = p_entry_id)
      and (c.status = 'ملغى' or c.cleared_date is null)
  );
$$;

create or replace function finance.entry_is_effective(p_entry_id uuid)
returns boolean language sql stable as $$
  select not exists (
    select 1 from treasury.cheques c
    where (c.entry_id = p_entry_id or c.void_entry_id = p_entry_id)
      and c.status = 'ملغى'
  );
$$;

do $$
declare d text := pg_get_functiondef('api.ops_statement(jsonb)'::regprocedure);
begin
  if position('finance.entry_in_bank' in d) = 0 then
    execute replace(d, 'finance.entry_is_effective(e.id)', 'finance.entry_in_bank(e.id)');
  end if;

  d := pg_get_functiondef('api.bank_recon(text,date,numeric)'::regprocedure);
  if position('bk.bal - (select coalesce(sum(amount), 0) from dit)' in d) > 0 then
    d := replace(d, 'bk.bal - (select coalesce(sum(amount), 0) from dit)',
                    'bk.bal + (select coalesce(sum(amount), 0) from oc) - (select coalesce(sum(amount), 0) from dit)');
    execute d;
  end if;
end $$;

revoke all on all functions in schema core, api, treasury, finance from public, anon, authenticated;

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

-- ملاحظة: core.patch_function تستبدل كل مواضع المرساة (مرتان في كل دالة) وترفض إن غابت.
do $$
begin
  if position('finance.entry_in_bank' in pg_get_functiondef('api.ops_statement(jsonb)'::regprocedure)) = 0 then
    perform core.patch_function('api.ops_statement(jsonb)'::regprocedure,
      $a$finance.entry_is_effective(e.id)$a$, $b$finance.entry_in_bank(e.id)$b$);
  end if;

  if position('bk.bal - (select coalesce(sum(amount), 0) from dit)' in pg_get_functiondef('api.bank_recon(text,date,numeric)'::regprocedure)) > 0 then
    perform core.patch_function('api.bank_recon(text,date,numeric)'::regprocedure,
      $a$bk.bal - (select coalesce(sum(amount), 0) from dit)$a$,
      $b$bk.bal + (select coalesce(sum(amount), 0) from oc) - (select coalesce(sum(amount), 0) from dit)$b$);
  end if;
end $$;

revoke all on all functions in schema core, api, treasury, finance from public, anon, authenticated;

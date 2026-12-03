-- تعديل وحذف سندات القبض وإشعارات الخصم البنكي من خلال المدير (مع تحديث أو حذف القيد المحاسبي المرتبط بالكامل)
create or replace function treasury.admin_edit_receipt(p jsonb, p_uid uuid)
returns jsonb language plpgsql as $$
declare
  r treasury.receipts;
  v_date date;
  v_amt numeric;
  v_kind text;
  v_acc text;
  v_cash text;
  v_is_fee boolean;
  v_desc text;
begin
  if not core.is_admin(p_uid) then
    return api.err('غير مسموح — يتطلب صلاحية المدير.');
  end if;

  select * into r from treasury.receipts where id = (api.t(p, 'id'))::uuid for update;
  if r.id is null then return api.err('السند غير موجود.'); end if;

  v_date := coalesce((nullif(api.t(p, 'receipt_date'), ''))::date, r.receipt_date);
  v_amt := coalesce((nullif(trim(coalesce(p->>'amount', '')), ''))::numeric, r.amount);
  if v_amt <= 0 then return api.err('المبلغ يجب أن يكون أكبر من صفر.'); end if;

  v_kind := coalesce(nullif(trim(coalesce(p->>'kind', '')), ''), r.kind);
  v_acc := coalesce(nullif(trim(coalesce(p->>'account', '')), ''), r.account);
  v_cash := coalesce(nullif(trim(coalesce(p->>'cash_account', '')), ''), r.cash_account);

  if not exists (select 1 from finance.accounts where code = v_acc and postable) then
    return api.err('الحساب المقابل غير صالح للترحيل.');
  end if;
  if not exists (select 1 from finance.accounts where code = v_cash and postable) then
    return api.err('حساب البنك/الخزينة غير صالح.');
  end if;

  update treasury.receipts set
    receipt_date = v_date,
    amount = v_amt,
    kind = v_kind,
    party = case when p ? 'party' then nullif(trim(p->>'party'), '') else party end,
    account = v_acc,
    cash_account = v_cash,
    notes = case when p ? 'notes' then nullif(trim(p->>'notes'), '') else notes end
  where id = r.id
  returning * into r;

  if r.entry_id is not null then
    v_is_fee := (r.kind = 'رسوم بنكية' or r.account = '5502');
    v_desc := r.kind || coalesce(' — ' || r.party, '') || coalesce(' — ' || r.notes, '');

    alter table finance.entries disable trigger entries_immutable;
    alter table finance.lines disable trigger lines_immutable;

    update finance.entries set
      entry_date = r.receipt_date,
      description = v_desc
    where id = r.entry_id;

    -- تحديث سطري القيد (للمقبوضات: مدين البنك/الخزينة ودائن الحساب المقابل؛ وللرسوم البنكية: مدين المصروف ودائن البنك)
    update finance.lines set
      account = case when debit > 0 then (case when v_is_fee then r.account else r.cash_account end)
                     else (case when v_is_fee then r.cash_account else r.account end) end,
      debit = case when debit > 0 then r.amount else 0 end,
      credit = case when credit > 0 then r.amount else 0 end,
      party = case when (v_is_fee and debit > 0) or (not v_is_fee and credit > 0) then r.party else party end
    where entry_id = r.entry_id;

    alter table finance.lines enable trigger lines_immutable;
    alter table finance.entries enable trigger entries_immutable;
  end if;

  return api.ok(jsonb_build_object('id', r.id, 'receipt_no', r.receipt_no, 'amount', r.amount));
end $$;

create or replace function treasury.admin_delete_receipt(p jsonb, p_uid uuid)
returns jsonb language plpgsql as $$
declare
  r treasury.receipts;
  v_eids uuid[];
begin
  if not core.is_admin(p_uid) then
    return api.err('غير مسموح — يتطلب صلاحية المدير.');
  end if;

  select * into r from treasury.receipts where id = (api.t(p, 'id'))::uuid for update;
  if r.id is null then return api.err('السند غير موجود.'); end if;

  if r.entry_id is not null then
    select array_agg(distinct eid) into v_eids
    from (
      select r.entry_id as eid
      union
      select e.id as eid from finance.entries e where e.source = 'عكس' and e.source_ref = r.entry_id
    ) s where eid is not null;
  end if;

  if v_eids is not null then
    delete from activities.payments where entry_id = any(v_eids);
  end if;
  delete from treasury.receipts where id = r.id;

  if v_eids is not null and array_length(v_eids, 1) > 0 then
    alter table finance.entries disable trigger entries_immutable;
    alter table finance.lines disable trigger lines_immutable;

    update finance.entries set reversal_of = null where id = any(v_eids) or reversal_of = any(v_eids);
    delete from finance.lines where entry_id = any(v_eids);
    delete from finance.entries where id = any(v_eids);

    alter table finance.lines enable trigger lines_immutable;
    alter table finance.entries enable trigger entries_immutable;
  end if;

  return api.ok(jsonb_build_object('deleted', r.receipt_no));
end $$;

do $$
begin
  if position('treasury.admin_edit_receipt' in pg_get_functiondef('api.handle_bank(text,jsonb,uuid)'::regprocedure)) = 0 then
    perform core.patch_function(
      'api.handle_bank(text,jsonb,uuid)'::regprocedure,
      $a$  elsif p_action = 'BANK_CLEAR' then$a$,
      $b$  elsif p_action = 'BANK_RCPT_ADMIN_EDIT' then
    return treasury.admin_edit_receipt(p, uid);

  elsif p_action = 'BANK_RCPT_ADMIN_DELETE' then
    return treasury.admin_delete_receipt(p, uid);

  elsif p_action = 'BANK_RCPT_BY_ENTRY' then
    return api.ok(jsonb_build_object('receipt', (select to_jsonb(r) from treasury.receipts r where r.entry_id = (api.t(p, 'entry_id'))::uuid limit 1)));

  elsif p_action = 'BANK_CLEAR' then$b$
    );
  end if;
end $$;

revoke all on all functions in schema core, api, treasury, finance from public, anon, authenticated;

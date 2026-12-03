-- تعديل شامل للشيك وبياناته المحاسبية من خلال المدير (مع تحديث القيد المرتبط وجلب الشيك من القيد)
create or replace function treasury.admin_edit_cheque(p jsonb, p_uid uuid)
returns jsonb language plpgsql as $$
declare
  v_admin boolean := core.is_admin(p_uid);
  c treasury.cheques;
  v_date date;
  v_amt numeric;
  v_acc text;
  v_desc text;
  v_has_stl boolean;
begin
  if not (v_admin or core.can(p_uid, 'treasury.cheque.issue')) then
    return api.err('غير مسموح — يتطلب صلاحية المدير أو إصدار الشيكات.');
  end if;

  select * into c from treasury.cheques where id = (api.t(p, 'id'))::uuid for update;
  if c.id is null then return api.err('الشيك غير موجود.'); end if;
  if c.status = 'ملغى' then return api.err('لا يمكن تعديل شيك ملغى.'); end if;

  v_date := coalesce((nullif(api.t(p, 'issue_date'), ''))::date, c.issue_date);
  if nullif(api.t(p, 'cleared_date'), '') is not null and (api.t(p, 'cleared_date'))::date < v_date then
    return api.err('تاريخ الصرف قبل تاريخ الإصدار.');
  end if;

  if nullif(api.t(p, 'cheque_no'), '') is not null and exists (
    select 1 from treasury.cheques x where x.cheque_no = api.t(p, 'cheque_no') and x.id <> c.id and x.status <> 'ملغى'
  ) then
    return api.err('رقم الشيك مسجّل على شيك آخر.');
  end if;

  v_amt := case when v_admin and nullif(trim(coalesce(p->>'amount', '')), '') is not null then (p->>'amount')::numeric else c.amount end;
  if v_amt <= 0 then return api.err('المبلغ يجب أن يكون أكبر من صفر.'); end if;

  v_acc := case when v_admin then nullif(trim(coalesce(p->>'debit_account', '')), '') else null end;
  if v_acc is not null and not exists (select 1 from finance.accounts where code = v_acc and postable) then
    return api.err('الحساب المحاسبي غير صالح للترحيل.');
  end if;

  select exists (
    select 1 from treasury.settlements s
    left join treasury.settlement_cheques sc on sc.settlement_id = s.id
    where (s.cheque_id = c.id or sc.cheque_id = c.id) and s.status = 'معتمدة'
  ) into v_has_stl;

  if v_has_stl and (v_amt <> c.amount or (v_acc is not null and v_acc <> '1103')) then
    return api.err('لا يمكن تغيير المبلغ أو الحساب لشيك عليه تسوية معتمدة — استرجع التسوية أولاً.');
  end if;

  update treasury.cheques set
    cheque_no = case when p ? 'cheque_no' then nullif(trim(p->>'cheque_no'), '') else cheque_no end,
    issue_date = v_date,
    cleared_date = case when p ? 'cleared_date' then (nullif(trim(p->>'cleared_date'), ''))::date else cleared_date end,
    payee_name = coalesce(nullif(trim(p->>'payee_name'), ''), payee_name),
    purpose = coalesce(nullif(trim(p->>'purpose'), ''), purpose),
    notes = case when p ? 'notes' then nullif(trim(p->>'notes'), '') else notes end,
    amount = v_amt,
    requires_settlement = case when v_acc is not null then (v_acc = '1103') else requires_settlement end
  where id = c.id
  returning * into c;

  -- المدير يحدّث القيد المحاسبي المرتبط تلقائياً (التاريخ، البيان، الطرف، المبلغ، الحساب المدين)
  if v_admin and c.entry_id is not null then
    v_desc := 'شيك ' || coalesce(c.cheque_no, 'بدون رقم') || ' — ' || coalesce(c.purpose, '') || ' — ' || coalesce(c.payee_name, '')
      || case when c.notes is not null then ' — ' || c.notes else '' end;

    alter table finance.entries disable trigger entries_immutable;
    alter table finance.lines disable trigger lines_immutable;

    update finance.entries set
      entry_date = c.issue_date,
      description = v_desc
    where id = c.entry_id;

    update finance.lines set
      party = c.payee_name,
      debit = case when debit > 0 then c.amount else 0 end,
      credit = case when credit > 0 then c.amount else 0 end,
      account = case when debit > 0 and v_acc is not null then v_acc else account end
    where entry_id = c.entry_id;

    alter table finance.lines enable trigger lines_immutable;
    alter table finance.entries enable trigger entries_immutable;
  end if;

  return api.ok(jsonb_build_object('id', c.id, 'cheque_no', c.cheque_no, 'amount', c.amount));
end $$;

do $$
begin
  if position('treasury.admin_edit_cheque' in pg_get_functiondef('api.handle_bank(text,jsonb,uuid)'::regprocedure)) = 0 then
    perform core.patch_function(
      'api.handle_bank(text,jsonb,uuid)'::regprocedure,
      $a$  elsif p_action = 'BANK_CLEAR' then$a$,
      $b$  elsif p_action = 'BANK_CHQ_ADMIN_EDIT' then
    return treasury.admin_edit_cheque(p, uid);

  elsif p_action = 'BANK_CHQ_BY_ENTRY' then
    select * into c from treasury.cheques where entry_id = (api.t(p, 'entry_id'))::uuid limit 1;
    if c.id is null then return api.err('لا يوجد شيك مرتبط بهذا القيد.'); end if;
    return api.ok(jsonb_build_object('cheque', to_jsonb(c)));

  elsif p_action = 'BANK_CLEAR' then$b$
    );
  end if;
end $$;

revoke all on all functions in schema core, api, treasury, finance from public, anon, authenticated;

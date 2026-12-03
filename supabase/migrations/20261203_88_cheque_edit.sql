-- تعديل بيانات الشيك (رقم الشيك، تاريخ الإصدار، تاريخ الصرف، المستفيد، الغرض، البيان) مع تحديث القيد المرتبط
select core.patch_function(
  'api.handle_bank(text,jsonb,uuid)'::regprocedure,
  $a$  elsif p_action = 'BANK_CLEAR' then$a$,
  $b$  elsif p_action = 'BANK_CHQ_EDIT' then
    select * into c from treasury.cheques where id = (api.t(p,'id'))::uuid for update;
    if c.id is null then return api.err('الشيك غير موجود.'); end if;
    if c.status = 'ملغى' then return api.err('لا يمكن تعديل شيك ملغى.'); end if;
    v_date := coalesce((nullif(api.t(p,'issue_date'),''))::date, c.issue_date);
    if nullif(api.t(p,'cleared_date'),'') is not null and (api.t(p,'cleared_date'))::date < v_date then
      return api.err('تاريخ الصرف قبل تاريخ الإصدار.');
    end if;
    if nullif(api.t(p,'cheque_no'),'') is not null and exists (
      select 1 from treasury.cheques x where x.cheque_no = api.t(p,'cheque_no') and x.id <> c.id and x.status <> 'ملغى'
    ) then
      return api.err('رقم الشيك مسجّل على شيك آخر.');
    end if;
    update treasury.cheques set
      cheque_no = case when p ? 'cheque_no' then nullif(trim(p->>'cheque_no'),'') else cheque_no end,
      issue_date = v_date,
      cleared_date = case when p ? 'cleared_date' then (nullif(trim(p->>'cleared_date'),''))::date else cleared_date end,
      payee_name = coalesce(nullif(trim(p->>'payee_name'),''), payee_name),
      purpose = coalesce(nullif(trim(p->>'purpose'),''), purpose),
      notes = case when p ? 'notes' then nullif(trim(p->>'notes'),'') else notes end
    where id = c.id
    returning * into c;
    if c.entry_id is not null then
      update finance.entries set
        description = 'شيك ' || coalesce(c.cheque_no, 'بدون رقم') || ' — ' || coalesce(c.purpose, '') || ' — ' || coalesce(c.payee_name, '') || case when c.notes is not null then ' — ' || c.notes else '' end
      where id = c.entry_id;
    end if;
    return api.ok(jsonb_build_object('id', c.id, 'cheque_no', c.cheque_no));

  elsif p_action = 'BANK_CLEAR' then$b$,
  'BANK_CHQ_EDIT'
);

revoke all on all functions in schema core, api, treasury, finance from public, anon, authenticated;

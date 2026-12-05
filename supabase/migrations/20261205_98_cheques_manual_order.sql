-- إضافة الترتيب اليدوي لسجل الشيكات (أعلى / أسفل مع الحفظ الدائم في القاعدة لمطابقة كشف البنك الورقي)
alter table treasury.cheques add column if not exists sort_order integer;

create or replace function treasury.reorder_cheques(p jsonb, p_uid uuid)
returns jsonb language plpgsql as $$
declare
  v_cnt integer := 0;
begin
  if not (core.can(p_uid, 'treasury.cheque.issue') or core.can(p_uid, 'finance.journal')) then
    return api.err('غير مسموح.');
  end if;

  if coalesce((p->>'reset')::boolean, false) then
    update treasury.cheques set sort_order = null where sort_order is not null;
    get diagnostics v_cnt = row_count;
    return api.ok(jsonb_build_object('reset', true, 'updated', v_cnt));
  end if;

  if p->'ids' is null or jsonb_typeof(p->'ids') <> 'array' or jsonb_array_length(p->'ids') = 0 then
    return api.err('قائمة الشيكات فارغة.');
  end if;

  with ord as (
    select (val)::uuid as id, idx::integer as pos
    from jsonb_array_elements_text(p->'ids') with ordinality as t(val, idx)
  )
  update treasury.cheques c
  set sort_order = ord.pos
  from ord
  where c.id = ord.id;

  get diagnostics v_cnt = row_count;
  return api.ok(jsonb_build_object('updated', v_cnt));
end $$;

do $$
begin
  -- إرجاع sort_order ضمن نتائج FIN_CHEQUES
  if position('c.sort_order' in pg_get_functiondef('api.handle_finance(text,jsonb,uuid)'::regprocedure)) = 0 then
    perform core.patch_function(
      'api.handle_finance(text,jsonb,uuid)'::regprocedure,
      $a$c.cleared_date, c.void_reason,$a$,
      $b$c.cleared_date, c.void_reason, c.sort_order,$b$
    );
  end if;

  -- إضافة مسار BANK_CHQ_REORDER في api.handle_bank
  if position('treasury.reorder_cheques' in pg_get_functiondef('api.handle_bank(text,jsonb,uuid)'::regprocedure)) = 0 then
    perform core.patch_function(
      'api.handle_bank(text,jsonb,uuid)'::regprocedure,
      $a$  elsif p_action = 'BANK_CLEAR' then$a$,
      $b$  elsif p_action = 'BANK_CHQ_REORDER' then
    return treasury.reorder_cheques(p, uid);

  elsif p_action = 'BANK_CLEAR' then$b$
    );
  end if;
end $$;

revoke all on all functions in schema core, api, treasury, finance from public, anon, authenticated;

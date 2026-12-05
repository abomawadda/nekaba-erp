-- الترتيب اليدوي لكشف الحساب (دفتر الأستاذ المجمع: الإيداعات والشيكات والعمولات) مع الحفظ الدائم في القاعدة
create table if not exists finance.ledger_order (
  account text not null,
  line_id bigint not null references finance.lines(id) on delete cascade,
  sort_order integer not null,
  updated_at timestamptz not null default now(),
  primary key (account, line_id)
);

create or replace function finance.reorder_ledger(p jsonb, p_uid uuid)
returns jsonb language plpgsql as $$
declare
  v_acc text := api.t(p, 'account');
  v_cnt integer := 0;
begin
  if not (core.can(p_uid, 'treasury.cheque.issue') or core.can(p_uid, 'finance.journal')) then
    return api.err('غير مسموح.');
  end if;

  if v_acc is null then
    return api.err('رقم الحساب مطلوب.');
  end if;

  if coalesce((p->>'reset')::boolean, false) then
    delete from finance.ledger_order where account = v_acc;
    get diagnostics v_cnt = row_count;
    return api.ok(jsonb_build_object('reset', true, 'updated', v_cnt));
  end if;

  if p->'line_ids' is null or jsonb_typeof(p->'line_ids') <> 'array' or jsonb_array_length(p->'line_ids') = 0 then
    return api.err('قائمة الحركات فارغة.');
  end if;

  delete from finance.ledger_order where account = v_acc;

  insert into finance.ledger_order (account, line_id, sort_order)
  select v_acc, (val)::bigint, idx::integer
  from jsonb_array_elements_text(p->'line_ids') with ordinality as t(val, idx)
  where exists (
    select 1 from finance.lines fl where fl.id = (val)::bigint and fl.account = v_acc
  )
  on conflict (account, line_id) do update set sort_order = excluded.sort_order, updated_at = now();

  get diagnostics v_cnt = row_count;
  return api.ok(jsonb_build_object('updated', v_cnt));
end $$;

do $$
begin
  -- إرجاع line_id و sort_order ضمن نتائج FIN_LEDGER
  if position('finance.ledger_order' in pg_get_functiondef('api.handle_finance(text,jsonb,uuid)'::regprocedure)) = 0 then
    perform core.patch_function(
      'api.handle_finance(text,jsonb,uuid)'::regprocedure,
      $a$jsonb_agg(jsonb_build_object('entry_id', e.id,$a$,
      $b$jsonb_agg(jsonb_build_object('line_id', l.id, 'sort_order', lo.sort_order, 'entry_id', e.id,$b$
    );
    perform core.patch_function(
      'api.handle_finance(text,jsonb,uuid)'::regprocedure,
      $a$from finance.lines l join finance.entries e on e.id=l.entry_id left join core.persons pp on pp.id = l.person_id$a$,
      $b$from finance.lines l join finance.entries e on e.id=l.entry_id left join core.persons pp on pp.id = l.person_id left join finance.ledger_order lo on lo.account = l.account and lo.line_id = l.id$b$
    );
  end if;

  -- إضافة مسار FIN_LEDGER_REORDER في api.handle_finance
  if position('FIN_LEDGER_REORDER' in pg_get_functiondef('api.handle_finance(text,jsonb,uuid)'::regprocedure)) = 0 then
    perform core.patch_function(
      'api.handle_finance(text,jsonb,uuid)'::regprocedure,
      $a$  elsif p_action = 'FIN_LEDGER' then$a$,
      $b$  elsif p_action = 'FIN_LEDGER_REORDER' then
    return finance.reorder_ledger(p, uid);
  elsif p_action = 'FIN_LEDGER' then$b$
    );
  end if;
end $$;

revoke all on table finance.ledger_order from public, anon, authenticated;
revoke all on all functions in schema core, api, treasury, finance from public, anon, authenticated;

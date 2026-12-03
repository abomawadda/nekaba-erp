-- حذف نهائي لشيك خاطئ مع قيده وسطوره من خلال المدير (لأغراض المطابقة التاريخية، مع منع الحذف إن كان عليه تسوية معتمدة)
create or replace function treasury.admin_delete_cheque(p jsonb, p_uid uuid)
returns jsonb language plpgsql as $$
declare
  c treasury.cheques;
  v_eids uuid[];
  v_has_stl boolean;
begin
  if not core.is_admin(p_uid) then
    return api.err('غير مسموح — يتطلب صلاحية المدير.');
  end if;

  select * into c from treasury.cheques where id = (api.t(p, 'id'))::uuid for update;
  if c.id is null then return api.err('الشيك غير موجود.'); end if;

  select exists (
    select 1 from treasury.settlements s
    left join treasury.settlement_cheques sc on sc.settlement_id = s.id
    where (s.cheque_id = c.id or sc.cheque_id = c.id) and s.status = 'معتمدة'
  ) into v_has_stl;

  if v_has_stl then
    return api.err('لا يمكن حذف شيك عليه تسوية معتمدة — استرجع التسوية أولاً.');
  end if;

  -- جمع القيد الأصلي وأي قيد عكس مرتبط به
  select array_agg(distinct eid) into v_eids
  from (
    select c.entry_id as eid where c.entry_id is not null
    union
    select c.void_entry_id as eid where c.void_entry_id is not null
    union
    select e.id as eid from finance.entries e where e.source = 'عكس' and c.entry_id is not null and e.source_ref = c.entry_id
  ) s where eid is not null;

  -- فك الارتباط مع الطلبات والمزايا ومسودات التسوية
  update grants.requests set status = 'معتمد', cheque_id = null where cheque_id = c.id;
  update treasury.payment_requests set status = 'معتمد', cheque_id = null where cheque_id = c.id;
  delete from benefits.ledger where source_module = 'الخزينة' and source_ref = 'CHQ:' || c.id;
  delete from treasury.settlement_cheques where cheque_id = c.id;
  delete from treasury.settlements where cheque_id = c.id and status <> 'معتمدة';
  delete from treasury.cheques where id = c.id;

  if v_eids is not null and array_length(v_eids, 1) > 0 then
    alter table finance.entries disable trigger entries_immutable;
    alter table finance.lines disable trigger lines_immutable;

    update finance.entries set reversal_of = null where id = any(v_eids) or reversal_of = any(v_eids);
    delete from finance.lines where entry_id = any(v_eids);
    delete from finance.entries where id = any(v_eids);

    alter table finance.lines enable trigger lines_immutable;
    alter table finance.entries enable trigger entries_immutable;
  end if;

  return api.ok(jsonb_build_object('deleted', coalesce(c.cheque_no, c.id::text)));
end $$;

do $$
begin
  if position('treasury.admin_delete_cheque' in pg_get_functiondef('api.handle_bank(text,jsonb,uuid)'::regprocedure)) = 0 then
    perform core.patch_function(
      'api.handle_bank(text,jsonb,uuid)'::regprocedure,
      $a$  elsif p_action = 'BANK_CLEAR' then$a$,
      $b$  elsif p_action = 'BANK_CHQ_ADMIN_DELETE' then
    return treasury.admin_delete_cheque(p, uid);

  elsif p_action = 'BANK_CLEAR' then$b$
    );
  end if;
end $$;

revoke all on all functions in schema core, api, treasury, finance from public, anon, authenticated;

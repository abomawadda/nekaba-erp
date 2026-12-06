-- حوكمة الحذف النهائي للشيكات (مراجعة 6 ديسمبر)
-- كان: حذف الشيك وقيده وسطوره بتعطيل حماية القيود، بلا سبب، وبلا نسخة من السطور، ومسموح في الفترات المقفولة.
-- صار: (1) سبب إجباري (10 أحرف على الأقل) يُسجَّل في التدقيق.
--       (2) نسخة كاملة قبل الحذف في audit.log (action = 'PURGE'): الشيك، القيود، السطور، والارتباطات (منح، طلبات صرف، مزايا، تسويات).
--       (3) ممنوع لو أي قيد للشيك في فترة مقفولة — التصحيح هناك بالإلغاء (قيد عكسي) فقط.
--       (4) رقم الشيك المحذوف يبقى مُوثَّقاً في النسخة فتُفسَّر فجوة التسلسل.
-- الترتيب اليدوي لكشف الحساب يُسجَّل في التدقيق (من رتّب، أي حساب، كم حركة، أو إعادة الضبط).

create or replace function treasury.admin_delete_cheque(p jsonb, p_uid uuid)
returns jsonb language plpgsql
set search_path = core, public, extensions, pg_temp as $$
declare
  c treasury.cheques;
  v_eids uuid[];
  v_has_stl boolean;
  v_reason text := btrim(coalesce(p->>'reason', ''));
  v_closed text;
  v_snap jsonb;
begin
  if not core.is_admin(p_uid) then
    return api.err('غير مسموح — يتطلب صلاحية المدير.');
  end if;
  if length(v_reason) < 10 then
    return api.err('اكتب سبب الحذف النهائي بوضوح (10 أحرف على الأقل) — يُحفظ في سجل التدقيق.');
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

  select array_agg(distinct eid) into v_eids
  from (
    select c.entry_id as eid where c.entry_id is not null
    union select c.void_entry_id where c.void_entry_id is not null
    union select e.id from finance.entries e where e.source = 'عكس' and c.entry_id is not null and e.source_ref = c.entry_id
  ) s where eid is not null;

  -- الفترات المقفولة: لا حذف
  select string_agg(distinct lpad(p2.month::text, 2, '0') || '/' || p2.year, '، ') into v_closed
  from finance.entries e join finance.periods p2
    on p2.year = extract(year from e.entry_date) and p2.month = extract(month from e.entry_date) and p2.status = 'مقفولة'
  where e.id = any(coalesce(v_eids, '{}'));
  if v_closed is not null then
    return api.err('قيد الشيك في فترة مقفولة (' || v_closed || ') — لا يُحذف. استخدم «إلغاء الشيك» (قيد عكسي في فترة مفتوحة).');
  end if;

  -- نسخة كاملة قبل الحذف
  v_snap := jsonb_build_object(
    'cheque', to_jsonb(c),
    'entries', coalesce((select jsonb_agg(to_jsonb(e)) from finance.entries e where e.id = any(coalesce(v_eids, '{}'))), '[]'),
    'lines', coalesce((select jsonb_agg(to_jsonb(l)) from finance.lines l where l.entry_id = any(coalesce(v_eids, '{}'))), '[]'),
    'grants', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'req_no', req_no, 'status', status)) from grants.requests where cheque_id = c.id), '[]'),
    'payment_requests', coalesce((select jsonb_agg(to_jsonb(x)) from treasury.payment_requests x where cheque_id = c.id), '[]'),
    'benefits', coalesce((select jsonb_agg(to_jsonb(b)) from benefits.ledger b where source_module = 'الخزينة' and source_ref = 'CHQ:' || c.id), '[]'),
    'settlements', coalesce((select jsonb_agg(to_jsonb(s)) from treasury.settlements s where cheque_id = c.id), '[]'),
    'settlement_cheques', coalesce((select jsonb_agg(to_jsonb(sc)) from treasury.settlement_cheques sc where cheque_id = c.id), '[]'));
  insert into audit.log(at, actor, entity, entity_id, action, before, after, reason)
  values (now(), p_uid::text, 'treasury.cheques', c.id::text, 'PURGE', v_snap, null, v_reason);
  perform set_config('erp.reason', 'حذف نهائي: ' || v_reason, true);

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

-- الترتيب اليدوي لكشف الحساب: تسجيل في التدقيق
do $$
begin
  if position('LEDGER_REORDER' in pg_get_functiondef('finance.reorder_ledger(jsonb,uuid)'::regprocedure)) = 0 then
    perform core.patch_function('finance.reorder_ledger(jsonb,uuid)'::regprocedure,
      $a$    delete from finance.ledger_order where account = v_acc;
    get diagnostics v_cnt = row_count;$a$,
      $b$    delete from finance.ledger_order where account = v_acc;
    get diagnostics v_cnt = row_count;
    insert into audit.log(at, actor, entity, entity_id, action, before, after, reason)
    values (now(), p_uid::text, 'finance.ledger_order', v_acc, 'LEDGER_REORDER', null, jsonb_build_object('reset', true, 'rows', v_cnt), 'إعادة ضبط الترتيب اليدوي');$b$);
    perform core.patch_function('finance.reorder_ledger(jsonb,uuid)'::regprocedure,
      $a$  on conflict (account, line_id) do update set sort_order = excluded.sort_order, updated_at = now();

  get diagnostics v_cnt = row_count;$a$,
      $b$  on conflict (account, line_id) do update set sort_order = excluded.sort_order, updated_at = now();

  get diagnostics v_cnt = row_count;
  insert into audit.log(at, actor, entity, entity_id, action, before, after, reason)
  values (now(), p_uid::text, 'finance.ledger_order', v_acc, 'LEDGER_REORDER', null, jsonb_build_object('rows', v_cnt), 'ترتيب يدوي لكشف الحساب (عرض فقط — لا يغيّر القيود)');$b$);
  end if;
end $$;

revoke all on all functions in schema core, api, treasury, finance from public, anon, authenticated;

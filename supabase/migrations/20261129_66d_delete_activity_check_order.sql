-- حذف النشاط: فحص القيود الأخرى قبل العكس (finance.reverse لا يملأ reversal_of فكان قيد العكس الجديد يُحسب قيداً آخر)
create or replace function activities.delete_activity(p_act uuid, p_actor text)
returns jsonb language plpgsql set search_path to 'core','public','extensions','pg_temp' as $$
declare a activities.activities; v_fin int; r record; v_rev int := 0; v_amt numeric := 0;
begin
  select * into a from activities.activities where id = p_act for update;
  if a.id is null then raise exception 'النشاط غير موجود' using errcode = 'check_violation'; end if;
  if exists (select 1 from treasury.cheques where cost_center = a.code and status <> 'ملغى')
     or exists (select 1 from treasury.settlements where activity_id = p_act and status = 'معتمدة') then
    raise exception 'لا يمكن حذف النشاط لوجود شيكات صرف أو تسويات معتمدة عليه — ألغِ الشيكات أو استرجع التسويات أولاً.' using errcode = 'check_violation';
  end if;
  -- أي قيد آخر مرحّل بمركز تكلفة النشاط (يُفحص قبل العكس) يمنع الحذف
  select count(*) into v_fin from finance.lines l join finance.entries e on e.id = l.entry_id
  where l.cost_center = a.code and e.status = 'مرحّل' and e.reversal_of is null
    and e.id not in (select pm.entry_id from activities.payments pm join activities.bookings bk on bk.id = pm.booking_id where bk.activity_id = p_act and pm.entry_id is not null);
  if v_fin > 0 then raise exception 'يوجد قيود مالية أخرى على مركز تكلفة النشاط — راجعها أولاً.' using errcode = 'check_violation'; end if;
  -- رد كل مقبوضات/ردود النشاط بقيد عكسي بتاريخ اليوم
  for r in select distinct pm.entry_id, pm.amount, pm.kind, pm.receipt_no from activities.payments pm
           join activities.bookings bk on bk.id = pm.booking_id join finance.entries e on e.id = pm.entry_id
           where bk.activity_id = p_act and e.status = 'مرحّل' loop
    perform finance.reverse(r.entry_id, current_date, 'حذف نشاط ' || a.code || ' — رد ' || coalesce(r.kind,'') || ' ' || coalesce(r.receipt_no,''), p_actor);
    v_rev := v_rev + 1; v_amt := v_amt + case when r.kind = 'سداد' then r.amount else -r.amount end;
  end loop;

  update benefits.ledger set status = 'ملغاة', notes = concat_ws(' — ', notes, 'حُذف النشاط (' || coalesce(p_actor,'?') || ')')
  where source_module = 'الأنشطة' and status = 'فعّالة'
    and (source_ref like 'ACT:' || p_act || ':%' or source_ref like 'ACTSUP:' || p_act || ':%' or source_ref like 'ACTBULK:' || p_act || ':%' or source_ref like 'SUP:' || p_act || ':%');
  delete from activities.payments where booking_id in (select id from activities.bookings where activity_id = p_act);
  delete from activities.bookings where activity_id = p_act;
  delete from activities.activities where id = p_act;
  return jsonb_build_object('deleted', true, 'code', a.code, 'reversed_entries', v_rev, 'refunded', v_amt);
end $$;
revoke all on all functions in schema activities from public, anon, authenticated;

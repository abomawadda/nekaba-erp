-- 216: إيصالات الرحلات — تحصيل مجمّع بإيصال قبض مرقّم واحد + منع «التحصيل خارج الصندوق» للأنشطة الجديدة

-- (1) التحصيل خارج الصندوق مسموح للأنشطة التاريخية فقط (قبل 13-12-2026)
create or replace function activities.direct_paid_guard() returns trigger
language plpgsql set search_path to 'core','public','pg_temp' as $$
declare v_start date;
begin
  if coalesce(new.direct_paid,0) > coalesce(case when tg_op='UPDATE' then old.direct_paid end,0) then
    select start_date into v_start from activities.activities where id = new.activity_id;
    if v_start is null or v_start >= date '2026-12-13' then
      raise exception 'التحصيل من الأعضاء بإيصال قبض مرقّم («تحصيل» أو «تحصيل مجمّع») — التسجيل خارج الصندوق للأنشطة التاريخية فقط'
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end $$;
create or replace trigger bookings_direct_paid_guard before insert or update of direct_paid on activities.bookings
  for each row execute function activities.direct_paid_guard();

-- (2) تحصيل مجمّع: مستند قبض واحد، قيد واحد (مدين الصندوق بالإجمالي / دائن 4201 لكل حجز)
create or replace function activities.pay_batch(p_items jsonb, p_cash text, p_actor text)
returns jsonb language plpgsql set search_path to 'core','public','extensions','pg_temp' as $$
declare it jsonb; b activities.bookings; a activities.activities; v_act uuid; v_amt numeric; v_total numeric := 0;
  v_lines jsonb := '[]'; v_no text; v_entry uuid; v_names jsonb := '[]';
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'اختر حجزاً واحداً على الأقل' using errcode = 'check_violation'; end if;
  if (select count(distinct x->>'bookingId') from jsonb_array_elements(p_items) x) <> jsonb_array_length(p_items) then
    raise exception 'حجز مكرر في القائمة' using errcode = 'check_violation'; end if;
  v_no := core.next_doc_no('RCPT', 'قبض', extract(year from current_date)::int);
  for it in select * from jsonb_array_elements(p_items) loop
    select * into b from activities.bookings where id = (it->>'bookingId')::uuid for update;
    if b.id is null then raise exception 'الحجز غير موجود' using errcode = 'check_violation'; end if;
    if v_act is null then v_act := b.activity_id; select * into a from activities.activities where id = v_act;
    elsif v_act <> b.activity_id then raise exception 'كل الحجوزات يجب أن تكون لنفس النشاط' using errcode = 'check_violation'; end if;
    v_amt := (it->>'amount')::numeric;
    if b.status not in ('بانتظار السداد','مؤكد') then
      raise exception 'لا يمكن السداد لحجز % حالته «%»', b.booking_no, b.status using errcode = 'check_violation'; end if;
    if coalesce(v_amt,0) <= 0 or b.paid + v_amt > b.total then
      raise exception 'مبلغ الحجز % غير صحيح — المتبقي %', b.booking_no, b.total - b.paid using errcode = 'check_violation'; end if;
    v_total := v_total + v_amt;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object('account','4201','credit',v_amt,'cost_center',a.code,'person_id',b.person_id));
  end loop;
  v_entry := finance.post(jsonb_build_object('date', current_date, 'source', 'إيصال', 'source_ref', v_act,
    'description', 'تحصيل مجمّع اشتراكات ' || a.title || ' — ' || jsonb_array_length(p_items) || ' حجز — إيصال ' || v_no,
    'lines', jsonb_build_array(jsonb_build_object('account', p_cash, 'debit', v_total, 'cost_center', a.code)) || v_lines), p_actor);
  for it in select * from jsonb_array_elements(p_items) loop
    v_amt := (it->>'amount')::numeric;
    insert into activities.payments(booking_id, kind, amount, cash_account, entry_id, receipt_no, created_by)
    values ((it->>'bookingId')::uuid, 'سداد', v_amt, p_cash, v_entry, v_no, p_actor);
    update activities.bookings set paid = paid + v_amt,
      status = case when paid + v_amt >= total then 'مؤكد' else status end,
      priority_at = case when priority_at is null and paid + v_amt >= total then clock_timestamp() else priority_at end,
      hold_until = case when paid + v_amt >= total then null else hold_until end
    where id = (it->>'bookingId')::uuid
    returning v_names || jsonb_build_array(jsonb_build_object('booking_no', booking_no, 'person_id', person_id, 'amount', v_amt)) into v_names;
  end loop;
  return jsonb_build_object('receipt_no', v_no, 'entry_id', v_entry, 'total', v_total, 'activity', a.title, 'code', a.code, 'items', v_names);
end $$;

-- (3) الإجراء ACT_PAY_BATCH
select core.patch_function('api.handle_activities(text,jsonb,uuid,uuid)',
$a$  if p_action = 'ACT_PAY' then$a$,
$b$  if p_action = 'ACT_PAY_BATCH' then
    if not core.can(uid,'treasury.receipt') then return api.err('غير مسموح.'); end if;
    return api.ok(activities.pay_batch(p->'items', coalesce(api.t(p,'cash_account'),'1101'), a));
  end if;
  if p_action = 'ACT_PAY' then$b$);

revoke all on all functions in schema api from public, anon, authenticated;
revoke all on all functions in schema activities from public, anon, authenticated;

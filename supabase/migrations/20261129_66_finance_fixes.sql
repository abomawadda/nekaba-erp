-- إصلاحات مالية (29 نوفمبر): حذف دفتر الشيكات · حذف النشاط مع رد مقبوضاته · إخفاء أزواج القيود المعكوسة في كشوف الحساب

-- 1) حذف دفتر شيكات (لم تكن العملية موجودة أصلاً): يُسمح فقط إن لم يصدر من نطاقه أي شيك؛ الأوراق التالفة المسجّلة عليه تُحذف معه
select core.patch_function('api.handle_bank(text,jsonb,uuid)'::regprocedure,
  $a$elsif p_action = 'BANK_VOID' then$a$,
  $b$elsif p_action = 'BANK_BOOK_DELETE' then
    declare bk treasury.cheque_books; n int;
    begin
      if not (core.is_admin(uid) or core.can(uid,'treasury.cheque.issue')) then return api.err('غير مسموح.'); end if;
      select * into bk from treasury.cheque_books where id = (api.t(p,'id'))::uuid for update;
      if bk.id is null then return api.err('الدفتر غير موجود.'); end if;
      select count(*) into n from treasury.cheques c where c.bank_account = bk.bank_account and c.cheque_no ~ '^\d{1,18}$'
        and c.cheque_no::numeric between bk.first_no and bk.last_no;
      if n > 0 then return api.err('لا يمكن حذف الدفتر: صدر منه ' || n || ' شيك. يمكن تعليمه «منتهي» بدلاً من الحذف.'); end if;
      delete from treasury.cheque_spoiled where book_id = bk.id;
      delete from treasury.cheque_books where id = bk.id;
      return api.ok(jsonb_build_object('deleted', bk.book_no));
    end;
  elsif p_action = 'BANK_VOID' then$b$);

-- 2) حذف النشاط بالكامل: يرد كل مقبوضاته بقيود عكسية (القيود لا تُحذف) ثم يحذف الحجوزات والنشاط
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

-- 3) كشف الحساب: علامة للقيد العكسي ليُخفى مع أصله افتراضياً
select core.patch_function('api.handle_finance(text,jsonb,uuid)'::regprocedure,
  $a$'cleared_date', (select c.cleared_date from treasury.cheques c where c.entry_id = e.id limit 1)) order by e.entry_date, e.entry_no)$a$,
  $b$'cleared_date', (select c.cleared_date from treasury.cheques c where c.entry_id = e.id limit 1),
          'reversal', e.reversal_of is not null) order by e.entry_date, e.entry_no)$b$);

-- 4) كشف حساب العمليات: الشيك الملغى وقيد إلغائه (زوج داخل الفترة) لا يظهران كحركتين — صافيهما صفر فالرصيد لا يتغير
select core.patch_function('api.ops_statement(jsonb)'::regprocedure,
  $a$v_unc_dep_amt numeric := 0;
begin
$a$, $b$v_unc_dep_amt numeric := 0; v_hide uuid[];
begin
  v_hide := array(select e.id from finance.entries e where e.entry_date between coalesce((nullif(p->>'from',''))::date, make_date(extract(year from current_date)::int, 1, 1)) and coalesce((nullif(p->>'to',''))::date, current_date)
    and ((e.status = 'معكوس' and exists (select 1 from finance.entries r where r.reversal_of = e.id and r.entry_date between coalesce((nullif(p->>'from',''))::date, make_date(extract(year from current_date)::int, 1, 1)) and coalesce((nullif(p->>'to',''))::date, current_date)))
      or (e.reversal_of is not null and exists (select 1 from finance.entries o where o.id = e.reversal_of and o.entry_date between coalesce((nullif(p->>'from',''))::date, make_date(extract(year from current_date)::int, 1, 1)) and coalesce((nullif(p->>'to',''))::date, current_date)))));
$b$);
select core.patch_function('api.ops_statement(jsonb)'::regprocedure,
  $a$coalesce(sum(case when e.entry_date between v_from and v_to then l.debit else 0 end), 0),
         coalesce(sum(case when e.entry_date between v_from and v_to then l.credit else 0 end), 0)$a$,
  $b$coalesce(sum(case when e.entry_date between v_from and v_to and not (e.id = any(v_hide)) then l.debit else 0 end), 0),
         coalesce(sum(case when e.entry_date between v_from and v_to and not (e.id = any(v_hide)) then l.credit else 0 end), 0)$b$);
select core.patch_function('api.ops_statement(jsonb)'::regprocedure,
  $a$where l.account = any(v_accs) and e.entry_date between v_from and v_to
    ), '[]'::jsonb),$a$,
  $b$where l.account = any(v_accs) and e.entry_date between v_from and v_to and not (e.id = any(v_hide))
    ), '[]'::jsonb),$b$);

revoke all on all functions in schema api from public, anon, authenticated;
revoke all on all functions in schema activities from public, anon, authenticated;

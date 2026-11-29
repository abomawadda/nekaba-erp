-- اختبار مراجعة المراحل 35–62 (يرجع كل شيء بالـ exception النهائي)
do $$
declare
  v_admin uuid := (select id from core.users where username = 'admin');
  r jsonb; n int; e uuid;
begin
  -- 1) لا دالة في schemas المنصة قابلة للتنفيذ من anon/authenticated
  select count(*) into n from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
  where ns.nspname in ('core','governance','finance','treasury','benefits','activities','grants','audit','api')
    and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'));
  if n > 0 then raise exception 'FAIL revoke: % exposed', n; end if;

  -- 2) إقفال السنة: إيراد 1000 ومصروف 300 في سنة اختبار ⇒ فائض 700 إلى 3201 + 12 فترة مقفولة
  perform finance.post(jsonb_build_object('date','2099-03-01','source','ZZ-test','description','ZZ إيراد',
    'lines', jsonb_build_array(jsonb_build_object('account','1101','debit',1000), jsonb_build_object('account','4101','credit',1000))), 'zz_test');
  perform finance.post(jsonb_build_object('date','2099-04-01','source','ZZ-test','description','ZZ مصروف',
    'lines', jsonb_build_array(jsonb_build_object('account','5101','debit',300), jsonb_build_object('account','1101','credit',300))), 'zz_test');
  r := finance.close_fiscal_year(2099, 'zz_test');
  if (r->>'net_surplus')::numeric <> 700 then raise exception 'FAIL year close surplus %', r; end if;
  e := (r->>'entry_id')::uuid;
  if (select sum(credit) - sum(debit) from finance.lines where entry_id = e and account = '3201') <> 700 then raise exception 'FAIL 3201'; end if;
  if (select sum(debit) - sum(credit) from finance.lines l join finance.entries x on x.id = l.entry_id
      where x.entry_date between '2099-01-01' and '2099-12-31' and x.status = 'مرحّل' and (l.account like '4%' or l.account like '5%')) <> 0
    then raise exception 'FAIL nominal accounts not zeroed'; end if;
  select count(*) into n from finance.periods where year = 2099 and status = 'مقفولة';
  if n <> 12 then raise exception 'FAIL periods closed %', n; end if;
  begin
    perform finance.close_fiscal_year(2099, 'zz_test');
    raise exception 'FAIL double close allowed';
  exception when check_violation then null;
  end;

  -- 3) صلاحية إعادة فتح الفترة مسجّلة لمدير النظام
  if not core.can(v_admin, 'finance.period.reopen') then raise exception 'FAIL reopen perm'; end if;

  -- 4) كشف الدعم المجمّع يعمل
  r := api.ben_matrix('{}'::jsonb, v_admin);
  if coalesce((r->>'success')::boolean, (r->>'ok')::boolean, false) is not true then raise exception 'FAIL ben_matrix %', left(r::text, 200); end if;

  -- 5) توحيد تصنيف المسابقات
  if exists (select 1 from benefits.ledger where category = 'جوائز مسابقات') then raise exception 'FAIL old category'; end if;

  -- 6) إلغاء الشيك يمنع التسويات المجمّعة (cheque_settlement) ويعيد طلبات الصرف
  if position('treasury.cheque_settlement(c.id)' in pg_get_functiondef('api.handle_bank(text,jsonb,uuid)'::regprocedure)) = 0
    or position('update treasury.payment_requests set status' in pg_get_functiondef('api.handle_bank(text,jsonb,uuid)'::regprocedure)) = 0
    then raise exception 'FAIL BANK_VOID guards'; end if;

  -- 7) القيود كلها متوازنة
  if exists (select 1 from finance.lines group by entry_id having abs(sum(debit) - sum(credit)) > 0.005) then raise exception 'FAIL unbalanced'; end if;

  raise exception 'ALL_PHASES_35_62_PASSED';
end $$;

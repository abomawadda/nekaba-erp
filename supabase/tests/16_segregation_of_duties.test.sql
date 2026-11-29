-- فصل المهام في الصرف: مقدّم ≠ معتمد ≠ مُصدِر، ولا شيك منحة مباشر (يرجع كل شيء بالـ exception النهائي)
do $$
declare u_req uuid; u_app uuid; u_iss uuid; v_req uuid; r jsonb; ok boolean; acc text;
begin
  insert into core.users(username,password_hash,must_change) values ('zz_sod_req','x',false) returning id into u_req;
  insert into core.users(username,password_hash,must_change) values ('zz_sod_app','x',false) returning id into u_app;
  insert into core.users(username,password_hash,must_change) values ('zz_sod_iss','x',false) returning id into u_iss;
  insert into core.user_roles(user_id, role) values (u_req,'TREASURER'),(u_app,'TREASURER'),(u_iss,'TREASURER');
  insert into treasury.cheque_books(bank_account, book_no, first_no, last_no, status) values ('1102','ZZ-SOD',999999901,999999910,'نشط');
  select code into acc from finance.accounts where code like '52%' and length(code) = 4 order by code limit 1;

  v_req := treasury.pay_request_create(jsonb_build_object('purpose','مصروف','payee_name','ZZ مورد','amount',50,
    'expense_account',acc,'description','ZZ اختبار فصل المهام'), u_req::text);

  -- 1) المقدّم لا يعتمد طلبه
  begin perform treasury.pay_request_decide(jsonb_build_object('id',v_req,'approve',true), u_req); ok := false;
  exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL requester approved own request'; end if;

  perform treasury.pay_request_decide(jsonb_build_object('id',v_req,'approve',true), u_app);

  -- 2) المعتمد لا يصدر الشيك
  begin perform treasury.pay_request_issue(jsonb_build_object('id',v_req,'cheque_no','999999901'), u_app); ok := false;
  exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL approver issued cheque'; end if;

  -- 3) طرف ثالث يصدر بنجاح
  perform treasury.pay_request_issue(jsonb_build_object('id',v_req,'cheque_no','999999901'), u_iss);
  if (select status from treasury.payment_requests where id = v_req) <> 'مصروف' then raise exception 'FAIL third party issue'; end if;

  -- 4) لا شيك منحة مباشر
  r := api.handle_finance('FIN_ISSUE_CHEQUE', jsonb_build_object('purpose','منحة','amount',300,'payee_name','ZZ'), u_iss);
  if coalesce((r->>'success')::boolean, true) or r::text not like '%شاشة المنح%' then raise exception 'FAIL direct grant cheque: %', r; end if;

  raise exception 'ALL_SOD_PASSED';
end $$;

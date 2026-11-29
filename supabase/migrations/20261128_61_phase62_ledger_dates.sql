-- المرحلة 62: كشف الحساب يعيد رقم الشيك وتاريخ الإصدار وتاريخ الصرف
do $$
declare d text;
begin
  d := pg_get_functiondef('api.handle_finance(text,jsonb,uuid)'::regprocedure);
  d := replace(d, $a$'memo', l.memo, 'status', e.status)$a$,
    $a$'memo', l.memo, 'status', e.status,
          'cheque_no', (select c.cheque_no from treasury.cheques c where c.entry_id = e.id limit 1),
          'issue_date', (select c.issue_date from treasury.cheques c where c.entry_id = e.id limit 1),
          'cleared_date', (select c.cleared_date from treasury.cheques c where c.entry_id = e.id limit 1))$a$);
  execute d;
end $$;

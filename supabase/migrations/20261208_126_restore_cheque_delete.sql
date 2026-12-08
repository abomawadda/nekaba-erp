-- 126: استعادة فرع BANK_CHQ_ADMIN_DELETE في api.handle_bank (فُقد عند إعادة كتابة الدالة لاحقاً بعد migration 97)
do $$
begin
  if position('treasury.admin_delete_cheque' in pg_get_functiondef('api.handle_bank(text,jsonb,uuid)'::regprocedure)) = 0 then
    perform core.patch_function('api.handle_bank(text,jsonb,uuid)'::regprocedure,
      $a$  elsif p_action = 'BANK_CLEAR' then$a$,
      $b$  elsif p_action = 'BANK_CHQ_ADMIN_DELETE' then
    return treasury.admin_delete_cheque(p, uid);

  elsif p_action = 'BANK_CLEAR' then$b$);
  end if;
end $$;
revoke all on all functions in schema api from public, anon, authenticated;

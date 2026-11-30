-- سجل الأعضاء: البريد الإلكتروني
select core.patch_function('api.member_list(jsonb)'::regprocedure,
  $a$'national_id', b.national_id,$a$, $b$'national_id', b.national_id, 'email', b.email,$b$);
revoke all on all functions in schema api from public, anon, authenticated;

-- 125: إصلاح PADM_NID_ISSUES — «column reference r is ambiguous» (تعارض اسم العمود r مع متغير plpgsql)
select core.patch_function('api.handle_profile_admin(text,jsonb,uuid)'::regprocedure,
  $a$jsonb_agg(r order by r->>'kind', r->>'job_id') from ($a$,
  $b$jsonb_agg(q.nr order by q.nr->>'kind', q.nr->>'job_id') from ($b$);
select core.patch_function('api.handle_profile_admin(text,jsonb,uuid)'::regprocedure,
  $a$'error', i->>'error') r
$a$,
  $b$'error', i->>'error') nr
$b$);
revoke all on all functions in schema api from public, anon, authenticated;

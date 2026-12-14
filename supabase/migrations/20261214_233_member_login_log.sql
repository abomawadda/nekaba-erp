-- 233: تسجيل دخول الأعضاء في core.login_log (كان يُسجَّل دخول المسؤولين فقط؛ دخول العضو ورابط التحديث يحدّثان last_login دون سجل).
select core.patch_function('api.login_member(jsonb)'::regprocedure,
$a$  update core.users set last_login = now() where id = u.id;
  return api.ok(jsonb_build_object('session', jsonb_build_object('uid', u.id, 'pid', per.id, 'kind', 'member'$a$,
$b$  update core.users set last_login = now() where id = u.id;
  insert into core.login_log(user_id, account, kind, ok, note, ip, device) values (u.id, v_job, 'member', true, 'دخول عضو', p->>'_ip', left(p->>'_ua', 300));
  return api.ok(jsonb_build_object('session', jsonb_build_object('uid', u.id, 'pid', per.id, 'kind', 'member'$b$);
select core.patch_function('api.login_link(jsonb)'::regprocedure,
$a$  update core.join_links set uses = uses + 1 where token = l.token;$a$,
$b$  update core.join_links set uses = uses + 1 where token = l.token;
  insert into core.login_log(user_id, account, kind, ok, note, ip, device) values (u.id, v_job, 'member', true, 'دخول برابط تحديث البيانات', p->>'_ip', left(p->>'_ua', 300));$b$);
revoke all on all functions in schema api from public, anon, authenticated;

-- 180: سجل إسناد الصفات الإدارية (من أسند أي صفة لمن ومتى) — من audit.log لأدوار staff/admin فقط
select core.patch_function('api.sys_officers(text,jsonb,uuid)'::regprocedure,
  $a$  if p_action = 'SYS_OFFICERS' then$a$,
  $b$  if p_action = 'SYS_GRANT_LOG' then
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(x order by (x->>'at') desc) from (
      select jsonb_build_object('at', l.at, 'action', l.action, 'role', r.name, 'mfa', r.mfa_required,
        'until', coalesce(l.after, l.before)->>'expires_at', 'note', coalesce(l.after, l.before)->>'note',
        'by', coalesce(nullif(coalesce(l.after, l.before)->>'granted_by',''), (select coalesce(u2.username, p2.full_name) from core.users u2 left join core.persons p2 on p2.id = u2.person_id where u2.id::text = l.actor)),
        'actor', (select coalesce(u2.username, p2.full_name) from core.users u2 left join core.persons p2 on p2.id = u2.person_id where u2.id::text = l.actor),
        'full_name', coalesce(pe.full_name, u.username), 'job_id', pe.job_id) x
      from audit.log l
      join core.roles r on r.code = coalesce(l.after, l.before)->>'role' and r.kind in ('staff','admin')
      left join core.users u on u.id::text = coalesce(l.after, l.before)->>'user_id'
      left join core.persons pe on pe.id = u.person_id
      where l.entity = 'core.user_roles' and l.at > now() - make_interval(days => least(coalesce(nullif(p->>'days','')::int, 365), 3650))
      order by l.at desc limit 500) q), '[]')));
  elsif p_action = 'SYS_OFFICERS' then$b$);
select core.patch_function('api.handle_system(text,jsonb,uuid)'::regprocedure,
  $a$  elsif p_action in ('SYS_OFFICERS','SYS_OFFICER_SAVE','SYS_MY_ROLES') then$a$,
  $b$  elsif p_action in ('SYS_OFFICERS','SYS_OFFICER_SAVE','SYS_MY_ROLES','SYS_GRANT_LOG') then$b$);
revoke all on all functions in schema api from public, anon, authenticated;

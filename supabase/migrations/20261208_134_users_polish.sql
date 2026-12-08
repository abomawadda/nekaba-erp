-- 134: تحسينات المراجعة: تحويل الدور المؤقت لدائم عند إسناده دائماً + تنبيهات الأمان ومراجعة الصلاحيات في جرس المهام
select core.patch_function('api.handle_system(text,jsonb,uuid)'::regprocedure,
  $a$    insert into core.user_roles(user_id, role, granted_by) select v_id, r, v_user from unnest(coalesce(v_roles,'{}')) r on conflict do nothing;$a$,
  $b$    update core.user_roles set expires_at = null, note = null, acting_for = null, granted_by = v_user, granted_at = now()
      where user_id = v_id and expires_at is not null and role = any(coalesce(v_roles,'{}'));
    insert into core.user_roles(user_id, role, granted_by) select v_id, r, v_user from unnest(coalesce(v_roles,'{}')) r on conflict do nothing;$b$);

select core.patch_function('api.staff_tasks(uuid)'::regprocedure,
  $a$      where core.can(uid,'finance.view')$a$,
  $b$      where core.can(uid,'finance.view')
    union all select jsonb_build_object('title','🔔 تنبيهات أمان جديدة (أدوار مالية/إدارية أو أجهزة جديدة)','count',(select count(*) from core.security_alerts where seen_at is null),'link','#/users','level','bad')
      where core.can(uid,'users.manage')
    union all select jsonb_build_object('title','🛡️ مراجعة الصلاحيات الدورية مستحقة','count',case when coalesce((select max(at) from core.access_reviews), '-infinity') < now() - interval '90 days' then 1 else 0 end,'link','#/users','level','warn')
      where core.can(uid,'users.manage')$b$);
revoke all on all functions in schema api from public, anon, authenticated;

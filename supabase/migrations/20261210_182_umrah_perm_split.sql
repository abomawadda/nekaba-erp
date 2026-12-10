-- 182: فصل «عروض العمرة والحج» (DEV_*) عن حجز الأجهزة: صلاحية umrah.manage مستقلة
-- مسئول حجز الأجهزة (devices.manage) يدير الأجهزة فقط؛ العمرة والحج لمدير المنظومة ومسئول الرحلات
insert into core.permissions (code, module, name) values ('umrah.manage', 'activities', 'إدارة عروض العمرة والحج')
  on conflict (code) do nothing;
insert into core.role_permissions (role, permission)
  select r, 'umrah.manage' from unnest(array['SYS_ADMIN','TRIPS_OFFICER']) r
  where not exists (select 1 from core.role_permissions where role = r and permission = 'umrah.manage');

select core.patch_function_re('api.handle_devices(text,jsonb,uuid,uuid)'::regprocedure, $r$'devices\.manage'$r$, $n$'umrah.manage'$n$);
select core.patch_function('api.staff_tasks(uuid)'::regprocedure,
  $a$'link','#/devadmin') where core.can(uid,'devices.manage')$a$,
  $b$'link','#/devadmin') where core.can(uid,'umrah.manage')$b$);
select core.patch_function('api.wf_items(uuid)'::regprocedure,
  $a$'link','#/devadmin','mylink','#/devices'),
    'devices.manage'$a$,
  $b$'link','#/devadmin','mylink','#/devices'),
    'umrah.manage'$b$);

revoke all on all functions in schema api from public, anon, authenticated;

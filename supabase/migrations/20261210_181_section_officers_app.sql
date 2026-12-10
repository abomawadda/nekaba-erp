-- 181: المسئول المختص (أجهزة، رعاية طبية، شئون عاملين، موارد بشرية، أجور، رحلات) يدخل تطبيق العضو وحده + قسمه فقط
-- core.roles.app: admin = لوحة الإدارة كاملة (حسب صلاحياته) · section = تطبيق العضو + صفحات قسمه
alter table core.roles add column if not exists app text not null default 'admin';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'roles_app_chk') then
    alter table core.roles add constraint roles_app_chk check (app in ('admin','section'));
  end if;
end $$;
update core.roles set app = 'section'
 where code in ('DEVICES_OFFICER','MEDICAL_OFFICER','HR_OFFICER','PAYROLL_OFFICER','PERSONNEL_OFFICER','TRIPS_OFFICER');

-- مسئول حجز الأجهزة لا علاقة له بالمجلس والقرارات (لا تستخدمها أي عملية DVB_*)
delete from core.role_permissions where role = 'DEVICES_OFFICER' and permission = 'governance.view';

-- api.perms يرجع app: admin لو معه أي دور إداري عام، section لو كل أدواره الإدارية أدوار أقسام، وإلا member
select core.patch_function('api.perms(uuid)'::regprocedure,
  $a$    'roles', coalesce((select jsonb_agg(role) from live), '[]'),$a$,
  $b$    'roles', coalesce((select jsonb_agg(role) from live), '[]'),
    'app', case when core.is_admin(p_user) or exists (select 1 from live join core.roles r on r.code = live.role where r.kind in ('staff','admin') and r.app = 'admin') then 'admin'
                when exists (select 1 from live join core.roles r on r.code = live.role where r.kind in ('staff','admin')) then 'section'
                else 'member' end,$b$);

revoke all on all functions in schema api from public, anon, authenticated;

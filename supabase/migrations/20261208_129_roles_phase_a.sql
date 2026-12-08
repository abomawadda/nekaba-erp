-- 129: وحدة المستخدمين والصلاحيات — المرحلة أ
-- أدوار جديدة حسب الهيكل المعتمد + وصف لكل دور + علامة «يتطلب تحققاً بخطوتين» (للمالية والإدارة) + أدوار مخصّصة من الواجهة
alter table core.roles add column if not exists description text;
alter table core.roles add column if not exists mfa_required boolean not null default false;
alter table core.roles add column if not exists custom boolean not null default false;

insert into core.permissions(code, module, name) values
  ('payroll.manage', 'hr', 'إدارة الأجور والمرتبات'),
  ('hr.manage', 'hr', 'إدارة الموارد البشرية')
on conflict (code) do nothing;

insert into core.roles(code, name, kind, description) values
  ('BOARD_CHAIR', 'رئيس مجلس الإدارة', 'staff', 'رئاسة المجلس واعتماد الصرف والمنح والقرارات'),
  ('SECRETARY_GEN', 'الأمين العام', 'staff', 'الاجتماعات والقرارات والمراسلات والأخبار وملفات الأعضاء'),
  ('MEDICAL_OFFICER', 'مسئول الرعاية الطبية', 'staff', 'الدليل الطبي وطلبات الرعاية الطبية'),
  ('PERSONNEL_OFFICER', 'مسئول شئون العاملين', 'staff', 'بيانات الأعضاء والحركات واعتماد طلبات التعديل'),
  ('HR_OFFICER', 'مسئول الموارد البشرية', 'staff', 'الترقيات والدرجات وتقارير العاملين'),
  ('PAYROLL_OFFICER', 'مسئول الأجور والمرتبات', 'staff', 'الأجور والاستقطاعات والاشتراكات')
on conflict (code) do nothing;
update core.roles set name = 'مسئول حجز الأجهزة' where code = 'DEVICES_OFFICER';

insert into core.role_permissions(role, permission, max_amount) values
  ('BOARD_CHAIR','profile.view',null),('BOARD_CHAIR','governance.view',null),('BOARD_CHAIR','governance.manage',null),
  ('BOARD_CHAIR','finance.view',null),('BOARD_CHAIR','treasury.payment.approve',null),('BOARD_CHAIR','grants.review',null),
  ('BOARD_CHAIR','grants.approve',null),('BOARD_CHAIR','benefits.view',null),('BOARD_CHAIR','reports.view',null),('BOARD_CHAIR','news.manage',null),
  ('SECRETARY_GEN','profile.view',null),('SECRETARY_GEN','governance.view',null),('SECRETARY_GEN','governance.manage',null),
  ('SECRETARY_GEN','grants.review',null),('SECRETARY_GEN','benefits.view',null),('SECRETARY_GEN','reports.view',null),
  ('SECRETARY_GEN','news.manage',null),('SECRETARY_GEN','social.manage',null),
  ('MEDICAL_OFFICER','profile.view',null),('MEDICAL_OFFICER','medical.manage',null),('MEDICAL_OFFICER','benefits.view',null),
  ('PERSONNEL_OFFICER','profile.view',null),('PERSONNEL_OFFICER','profile.edit',null),('PERSONNEL_OFFICER','profile.movement',null),
  ('PERSONNEL_OFFICER','profile.change.approve',null),('PERSONNEL_OFFICER','reports.view',null),
  ('HR_OFFICER','profile.view',null),('HR_OFFICER','promo.manage',null),('HR_OFFICER','hr.manage',null),('HR_OFFICER','reports.view',null),
  ('PAYROLL_OFFICER','profile.view',null),('PAYROLL_OFFICER','payroll.manage',null),('PAYROLL_OFFICER','reports.view',null)
on conflict do nothing;

-- التحقق بخطوتين إلزامي للمالية والإدارة فقط (يُفعَّل الإلزام في المرحلة ب)
update core.roles set mfa_required = true where code in ('SYS_ADMIN','TREASURER','BOARD_CHAIR','SECRETARY_GEN','PAYROLL_OFFICER');

-- SYS_USERS: إرجاع الوصف والإلزام والمخصّص وعدد المستخدمين لكل دور
select core.patch_function('api.handle_system(text,jsonb,uuid)'::regprocedure,
  $a$'roles', (select jsonb_agg(jsonb_build_object('code', r.code, 'name', r.name, 'kind', r.kind,$a$,
  $b$'roles', (select jsonb_agg(jsonb_build_object('code', r.code, 'name', r.name, 'kind', r.kind, 'description', r.description,
          'mfa', r.mfa_required, 'custom', r.custom, 'users', (select count(*) from core.user_roles ur join core.users u on u.id = ur.user_id where ur.role = r.code and u.active),$b$);

-- SYS_ROLE_SAVE / SYS_ROLE_DELETE
select core.patch_function('api.handle_system(text,jsonb,uuid)'::regprocedure,
  $a$  elsif p_action = 'SYS_CARD' then$a$,
  $b$  elsif p_action = 'SYS_ROLE_SAVE' then
    if not core.can(uid,'users.manage') then return api.err('غير مسموح.'); end if;
    declare v_code text := upper(coalesce(api.t(p,'code'), '')); v_name text := btrim(coalesce(api.t(p,'name'), ''));
    begin
      if v_code = 'SYS_ADMIN' or exists (select 1 from core.roles where code = v_code and kind <> 'staff') then return api.err('هذا الدور لا يُعدَّل.'); end if;
      if v_code !~ '^[A-Z][A-Z0-9_]{2,29}$' then return api.err('رمز الدور: 3–30 حرفاً إنجليزياً كبيراً أو أرقام أو _.'); end if;
      if length(v_name) < 3 then return api.err('اسم الدور مطلوب.'); end if;
      if exists (select 1 from jsonb_array_elements(coalesce(p->'perms','[]')) x where not exists (select 1 from core.permissions where code = x->>'code'))
        then return api.err('صلاحية غير معروفة.'); end if;
      if exists (select 1 from jsonb_array_elements(coalesce(p->'perms','[]')) x where x->>'code' in ('users.manage','settings.manage'))
        then return api.err('إدارة المستخدمين والإعدادات لمدير المنظومة فقط.'); end if;
      insert into core.roles(code, name, kind, description, mfa_required, custom)
      values (v_code, v_name, 'staff', api.t(p,'description'), coalesce((p->>'mfa')::boolean, false), true)
      on conflict (code) do update set name = excluded.name, description = excluded.description, mfa_required = excluded.mfa_required;
      delete from core.role_permissions where role = v_code;
      insert into core.role_permissions(role, permission, max_amount)
      select v_code, x->>'code', nullif(x->>'max','')::numeric from jsonb_array_elements(coalesce(p->'perms','[]')) x on conflict do nothing;
      return api.ok(jsonb_build_object('code', v_code));
    end;
  elsif p_action = 'SYS_ROLE_DELETE' then
    if not core.can(uid,'users.manage') then return api.err('غير مسموح.'); end if;
    if not exists (select 1 from core.roles where code = api.t(p,'code') and custom) then return api.err('يُحذف الدور المخصّص فقط.'); end if;
    if exists (select 1 from core.user_roles where role = api.t(p,'code')) then return api.err('الدور مسند لمستخدمين — اسحبه منهم أولاً.'); end if;
    delete from core.role_permissions where role = api.t(p,'code');
    delete from core.roles where code = api.t(p,'code');
    return api.ok('{}'::jsonb);
  elsif p_action = 'SYS_CARD' then$b$);

revoke all on all functions in schema api from public, anon, authenticated;

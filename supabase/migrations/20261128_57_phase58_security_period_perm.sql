-- المرحلة 58: تحصين RLS + صلاحية إعادة فتح الفترات المالية
alter table core.activation_requests enable row level security;
alter table core.member_tickets enable row level security;

insert into core.permissions(code,module,name) values ('finance.period.reopen','finance','إعادة فتح فترة مالية مقفولة')
on conflict do nothing;
insert into core.role_permissions(role,permission) values ('SYS_ADMIN','finance.period.reopen') on conflict do nothing;

do $$
declare d text;
begin
  d := pg_get_functiondef('api.handle_phase35(text,jsonb,uuid)'::regprocedure);
  d := replace(d, $a$if not core.is_admin(uid) then return api.err('إعادة فتح فترة مقفولة متاحة لمدير النظام فقط.');$a$, $a$if not (core.is_admin(uid) or core.can(uid,'finance.period.reopen')) then return api.err('إعادة فتح الفترة تتطلب صلاحية مخوّلة من مدير النظام.');$a$);
  d := replace(d, $a$'isAdmin', core.is_admin(uid),$a$, $a$'isAdmin', (core.is_admin(uid) or core.can(uid,'finance.period.reopen')),$a$);
  execute d;
end $$;

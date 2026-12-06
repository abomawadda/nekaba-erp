-- غير العاملين (معاش/استقالة/وفاة/انتهاء/نقل): يُستبعدون من الكشوف الافتراضية، ويبقون في الماليات والتاريخ،
-- ولهم سجل مرجعي خاص (scope=former)، ويدخلون التطبيق بصلاحية «عضو سابق» للقراءة فقط (الوفاة ممنوعة أصلاً).
insert into core.settings(key, year, value)
values ('INACTIVE_MEMBER_STATES', 0, '["معاش","استقالة","وفاة","انتهاء","نقل"]'::jsonb)
on conflict do nothing;

create or replace function core.is_former_state(p_state text)
returns boolean language sql stable set search_path to 'core', 'public' as $$
  select coalesce(p_state in (select jsonb_array_elements_text(coalesce(core.setting('INACTIVE_MEMBER_STATES'),
         '["معاش","استقالة","وفاة","انتهاء","نقل"]'::jsonb))), false)
$$;

create or replace function core.is_current_member(p_person uuid)
returns boolean language sql stable set search_path to 'core', 'public' as $$
  select not core.is_former_state(core.state_at(p_person, 'member_state'))
$$;

-- دور «عضو سابق»: عرض الملف الشخصي فقط
insert into core.roles(code, name, kind) values ('FORMER_MEMBER', 'عضو سابق (قراءة فقط)', 'member') on conflict do nothing;
insert into core.role_permissions(role, permission) values ('FORMER_MEMBER', 'profile.self.view') on conflict do nothing;

create or replace function api.sync_member_role(p_user uuid, p_person uuid)
returns void language plpgsql set search_path to 'core', 'public', 'extensions', 'pg_temp' as $function$
declare want text := case
  when core.is_former_state(core.state_at(p_person, 'member_state')) then 'FORMER_MEMBER'
  when core.state_at(p_person, 'union_org') = 'النقابة العامة' then 'MEMBER'
  else 'NON_MEMBER' end;
begin
  delete from core.user_roles where user_id = p_user and role in ('MEMBER','NON_MEMBER','FORMER_MEMBER') and role <> want;
  insert into core.user_roles(user_id, role, granted_by) values (p_user, want, 'SYSTEM') on conflict do nothing;
end $function$;

-- سجل الأعضاء: النطاق الافتراضي «الحاليون»؛ former = غير العاملين؛ all = الكل. تحديد حالة صريحة يتجاوز النطاق.
do $$
begin
  if position('is_former_state' in pg_get_functiondef('api.member_list(jsonb)'::regprocedure)) = 0 then
    perform core.patch_function('api.member_list(jsonb)'::regprocedure,
      $a$and (api.t(p,'member_state') is null or c.member_state = api.t(p,'member_state'))$a$,
      $b$and (api.t(p,'member_state') is null or c.member_state = api.t(p,'member_state'))
      and (api.t(p,'member_state') is not null or case coalesce(api.t(p,'scope'), 'current')
             when 'all' then true
             when 'former' then core.is_former_state(c.member_state)
             else not core.is_former_state(c.member_state) end)$b$);
    perform core.patch_function('api.member_list(jsonb)'::regprocedure,
      $a$'family', (select count(*) from core.family_members f where f.person_id = b.id)) order by b.full_name)$a$,
      $b$'family', (select count(*) from core.family_members f where f.person_id = b.id),
        'was_board', exists (select 1 from governance.board_seats s where s.person_id = b.id),
        'state_since', (select max(m.effective_date) from core.person_movements m where m.person_id = b.id and m.field = 'member_state')) order by b.full_name)$b$);
  end if;
end $$;

-- تحديث أدوار الحسابات الحالية
select api.sync_member_role(u.id, u.person_id) from core.users u where u.person_id is not null;

revoke all on all functions in schema core, api from public, anon, authenticated;

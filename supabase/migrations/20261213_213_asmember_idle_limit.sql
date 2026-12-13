-- سدّ ثغرة ترحيل 212: جلسة المسئول الداخل برقمه الوظيفي (asMember) صالحة 180 يوماً وكانت تحمل كل صلاحياته (ومنها المالية).
-- الآن: بعد 12 ساعة بلا نشاط يضع erp-api العلامة mo=1 في الجلسة، فتسقط على الخادم كل الأدوار الإدارية لهذا المستخدم
-- ولا يبقى إلا أدوار العضو (MEMBER/NON_MEMBER/FORMER_MEMBER) حتى يسجّل دخول الإدارة من جديد.
create or replace function core.member_only(p_user uuid) returns boolean
language sql stable set search_path = '' as $$
  select p_user::text = coalesce(current_setting('erp.member_only', true), '')
$$;

select core.patch_function('api.session_user(jsonb)',
  $a$perform set_config('erp.actor', uid::text, true);$a$,
  $b$perform set_config('erp.actor', uid::text, true);
  perform set_config('erp.member_only', case when s->>'mo' = '1' then coalesce(s->>'uid', '') else '' end, true);$b$);

-- وفي مدخل api.handle نفسه، حتى لا يفلت مسار لا يمر بـ session_user
select core.patch_function('api.handle(text,jsonb,jsonb)',
  $a$declare uid uuid;
begin
$a$,
  $b$declare uid uuid;
begin
  perform set_config('erp.member_only', case when s->>'mo' = '1' then coalesce(s->>'uid', '') else '' end, true);
$b$);

select core.patch_function('core.is_admin(uuid)',
  $a$where ur.user_id = p_user and ur.role = 'SYS_ADMIN'$a$,
  $b$where ur.user_id = p_user and ur.role = 'SYS_ADMIN' and not core.member_only(p_user)$b$);

select core.patch_function('core.can(uuid,text,numeric)',
  $a$where ur.user_id = p_user
$a$,
  $b$where ur.user_id = p_user
      and (not core.member_only(p_user) or ur.role in ('MEMBER','NON_MEMBER','FORMER_MEMBER'))
$b$);

revoke all on function core.member_only(uuid) from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;

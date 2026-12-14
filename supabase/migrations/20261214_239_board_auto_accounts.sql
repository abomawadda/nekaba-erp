-- 239: حسابات أعضاء مجلس الإدارة جاهزة تلقائياً بصفتهم (HANDOFF §104)
-- الفحص: دخول العضو (LOGIN_MEMBER) يُنشئ حسابه من أول دخول، و«طلب التفعيل» فقط لمن ليس له رقم قومي.
--   أعضاء المجلس الستة بلا حساب بياناتهم كاملة ولم يحاولوا الدخول قط ⇒ لا عائق تفعيل؛ المطلوب أن يكون الحساب جاهزاً.
-- 1) core.ensure_member_account(person): حساب عضو (بلا اسم مستخدم ولا كلمة سر، دور العضوية فقط) إن لم يوجد.
--    الدخول يبقى ببيانات العضو المعتادة؛ last_login يبقى فارغاً حتى أول دخول فعلي (تقرير الاستخدام لا يتأثر).
-- 2) مُشغّل على governance.board_seats: أي مقعد قائم/قادم ⇒ حساب جاهز لصاحبه. + إنشاء حسابات أصحاب المقاعد الحاليين.
-- 3) قرار المستخدم (الأدوار الإدارية/المالية يدوية): governance.sync_board_roles لم تعد تمنح BOARD/TREASURER تلقائياً؛
--    تبقى إزالة ما منحته هي سابقاً (granted_by = BOARD_SYNC) عند انتهاء المقعد. الأدوار القائمة لم تُعدَّل.
-- 4) api.term_json: حالة حساب كل صاحب مقعد (أُنشئ/آخر دخول) لشاشة «تشكيل المجلس».

create or replace function core.ensure_member_account(p_person uuid) returns uuid
language plpgsql security definer set search_path to '' as $$
declare v_uid uuid;
begin
  if p_person is null or core.state_at(p_person, 'member_state') = 'وفاة' then return null; end if;
  select id into v_uid from core.users where person_id = p_person;
  if v_uid is null then
    insert into core.users(person_id, must_change) values (p_person, false)
      on conflict (person_id) where person_id is not null do nothing
      returning id into v_uid;
    if v_uid is null then select id into v_uid from core.users where person_id = p_person; end if;
    perform api.sync_member_role(v_uid, p_person);
  end if;
  return v_uid;
end $$;

create or replace function governance.trg_seat_account() returns trigger
language plpgsql security definer set search_path to '' as $$
begin
  perform core.ensure_member_account(new.person_id);
  return null;
end $$;

drop trigger if exists seats_account on governance.board_seats;
create trigger seats_account after insert or update of person_id, to_date on governance.board_seats
  for each row when (new.to_date is null or new.to_date >= current_date)
  execute function governance.trg_seat_account();

revoke all on all functions in schema core from public, anon, authenticated;
revoke all on all functions in schema governance from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;

-- 3) لا منح تلقائي لأدوار المجلس الإدارية/المالية (كل تعديل صالح وحده)
select core.patch_function('governance.sync_board_roles()'::regprocedure,
  $a$  insert into core.user_roles(user_id, role, granted_by)
  select u.id, 'BOARD', 'BOARD_SYNC' from core.users u join governance.board_at() b on b.person_id = u.person_id on conflict do nothing;
$a$,
  $n$  -- 239: لا منح تلقائي لدور BOARD (قرار المستخدم: الأدوار الإدارية/المالية يدوية)
$n$);
select core.patch_function('governance.sync_board_roles()'::regprocedure,
  $a$  insert into core.user_roles(user_id, role, granted_by)
  select u.id, 'TREASURER', 'BOARD_SYNC' from core.users u join governance.board_at() b on b.person_id = u.person_id
  where b.role = 'أمين الصندوق' on conflict do nothing;
$a$,
  $n$  -- 239: لا منح تلقائي لدور TREASURER
$n$);

-- 4) حالة الحساب في بيانات المقاعد
select core.patch_function('api.term_json(uuid)'::regprocedure,
  $a$'workplace', core.state_at(p.id,'workplace'), 'phone', p.phone)$a$,
  $n$'workplace', core.state_at(p.id,'workplace'), 'phone', p.phone,
        'account', (select jsonb_build_object('created', u.created_at, 'last', u.last_login, 'active', u.active) from core.users u where u.person_id = p.id))$n$);

-- 2) حسابات أصحاب المقاعد القائمة والقادمة الآن
select core.ensure_member_account(s.person_id) from governance.board_seats s
 where s.to_date is null or s.to_date >= current_date;

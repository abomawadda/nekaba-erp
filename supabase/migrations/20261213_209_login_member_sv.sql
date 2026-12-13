-- إصلاح جذري لانتهاء الجلسة أثناء التصفح (أعضاء + مسئولون):
-- 1) تضمين sv (session_ver) في جلسة العضو العادي في api.login_member حتى لا يُرفض أي عضو ارتفع لديه session_ver
-- 2) وسم جلسة المسئول الداخل برقمه الوظيفي بـ asMember=true ليحصل على مدة جلسة العضو (180 يوماً) مع بقاء قفل لوحة الإدارة بعد ساعة خمول
select core.patch_function('api.login_member(jsonb)',
  $a$jsonb_build_object('uid', u.id, 'pid', per.id, 'kind', 'staff', 'sv', u.session_ver)$a$,
  $b$jsonb_build_object('uid', u.id, 'pid', per.id, 'kind', 'staff', 'sv', u.session_ver, 'asMember', true)$b$);

select core.patch_function('api.login_member(jsonb)',
  $a$jsonb_build_object('uid', u.id, 'pid', per.id, 'kind', 'member')$a$,
  $b$jsonb_build_object('uid', u.id, 'pid', per.id, 'kind', 'member', 'sv', u.session_ver)$b$);

revoke all on all functions in schema api from public, anon, authenticated;

-- 118: الإدارة تعدّل أقسام ملف العضو (السكن، المؤهل، اللغات، الطوارئ…) على ملف العضو نفسه
-- كانت شاشة الإدارة ترسل UPDATE_MY_PROFILE فيُحفظ على حساب المستخدم لا العضو، فلا تظهر التعديلات.
-- الآن: personId + صلاحية profile.edit ⇒ الحفظ على ملف ذلك العضو (نفس الحقول ونفس التحقق ونفس التدقيق).
select core.patch_function('api.handle_member_self(text,jsonb,uuid,uuid)'::regprocedure,
$a$elsif p_action = 'UPDATE_MY_PROFILE' then
    if pid is null or not core.can(uid,'profile.self.edit') then return api.err('غير مسموح.'); end if;$a$,
$b$elsif p_action = 'UPDATE_MY_PROFILE' then
    if nullif(p->>'personId','') is not null then
      if not core.can(uid,'profile.edit') then return api.err('غير مسموح.'); end if;
      pid := (p->>'personId')::uuid;
      if not exists (select 1 from core.persons where id = pid) then return api.err('العضو غير موجود.'); end if;
    elsif pid is null or not core.can(uid,'profile.self.edit') then return api.err('غير مسموح.'); end if;$b$);

revoke all on all functions in schema api from public, anon, authenticated;
revoke all on all functions in schema core from public, anon, authenticated;

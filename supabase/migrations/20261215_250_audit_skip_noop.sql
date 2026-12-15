-- 250: تخفيف حجم القاعدة — لا يُسجَّل في سجل التدقيق «تعديل» لم يغيّر شيئاً فعلياً (عدا updated_at).
-- (السجل نفسه يبقى غير قابل للتعديل أو الحذف كما هو.)
select core.patch_function('audit.track()'::regprocedure,
  $a$  v_id := coalesce((case when tg_op = 'DELETE'$a$,
  $a$  if tg_op = 'UPDATE' and (to_jsonb(old) - 'updated_at') = (to_jsonb(new) - 'updated_at') then return new; end if;
  v_id := coalesce((case when tg_op = 'DELETE'$a$);
revoke all on all functions in schema audit from public, anon, authenticated;

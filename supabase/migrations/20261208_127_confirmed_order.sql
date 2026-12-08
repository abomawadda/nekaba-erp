-- 127: قائمة «أكّدوا/حدّثوا» بترتيب آخر نشاط (تأكيد أو تعديل) من الأحدث، ورفع الحد من 200 إلى 3000
select core.patch_function('api.handle_join_admin(text,jsonb,uuid)'::regprocedure,
  $a$'at', p3.profile_confirmed_at, 'link'$a$,
  $b$'at', greatest(p3.profile_confirmed_at, (select max(u.at) from core.profile_updates u where u.person_id = p3.id)), 'confirmed_at', p3.profile_confirmed_at, 'link'$b$);
select core.patch_function('api.handle_join_admin(text,jsonb,uuid)'::regprocedure,
  $a$where p3.profile_confirmed_at is not null order by p3.profile_confirmed_at desc limit 200) y)$a$,
  $b$where p3.profile_confirmed_at is not null limit 3000) y)$b$);
select core.patch_function('api.handle_join_admin(text,jsonb,uuid)'::regprocedure,
  $a$jsonb_agg(x order by x->>'at' desc)$a$,
  $b$jsonb_agg(x order by (x->>'at')::timestamptz desc)$b$);
revoke all on all functions in schema api from public, anon, authenticated;

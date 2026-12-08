-- إصلاح: حفظ «المركز / المدينة» كان يُمسح فوراً.
-- UPDATE_MY_PROFILE يكتب الحقول أبجدياً فيُكتب district قبل gov، ثم كتابة gov تمسح district دائماً.
-- 1) gov يمسح المركز فقط إذا تغيّرت المحافظة فعلاً.
-- 2) ترتيب الكتابة: university و gov أولاً (الحقول التابعة تُفحص على الأب الجديد).
select core.patch_function('api.set_person_field(uuid,text,text)'::regprocedure,
  $o$update core.persons set gov = nullif(p_value,''), district = null where id = p_id;$o$,
  $n$update core.persons set gov = nullif(p_value,''),
      district = case when gov is distinct from nullif(p_value,'') then null else district end where id = p_id;$n$);

select core.patch_function('api.handle_member_self(text,jsonb,uuid,uuid)'::regprocedure,
  $o$jsonb_object_keys(coalesce(p->'fields','{}')) x order by x <> 'university', x loop$o$,
  $n$jsonb_object_keys(coalesce(p->'fields','{}')) x order by x not in ('university','gov'), x loop$n$);
revoke all on all functions in schema api from public, anon, authenticated;

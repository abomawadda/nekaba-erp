-- 248: «مجلسك» — بقرار المستخدم: تظهر للأعضاء بيانات التواصل الرسمية لأعضاء المجلس (الاسم الكامل، الموبايل، الواتساب، البريد) بدون شرط الموافقة
select core.patch_function('api.handle_council(text,jsonb,uuid,uuid)'::regprocedure,
  $a$'name', array_to_string((regexp_split_to_array(btrim(pr.full_name), '\s+'))[1:3], ' '),$a$,
  $a$'name', btrim(pr.full_name), 'phone', nullif(btrim(pr.phone), ''), 'email', nullif(btrim(pr.email), ''),$a$);
select core.patch_function('api.handle_council(text,jsonb,uuid,uuid)'::regprocedure,
  $a$'wa', case when bp.show_whatsapp then coalesce(pr.whatsapp, pr.phone) end,$a$,
  $a$'wa', nullif(btrim(coalesce(nullif(pr.whatsapp, ''), pr.phone)), ''),$a$);
revoke all on all functions in schema api from public, anon, authenticated;
-- 248b: الاسم الكامل أيضاً في «رسائلي للمجلس»
select core.patch_function('api.handle_council(text,jsonb,uuid,uuid)'::regprocedure,
  $a$'toName', array_to_string((regexp_split_to_array(btrim(pr.full_name), '\s+'))[1:3], ' '),$a$,
  $a$'toName', btrim(pr.full_name),$a$);
revoke all on all functions in schema api from public, anon, authenticated;

-- 241: الحجز الملغى (أو حجز نشاط ملغى) لا يظهر كطلب جارٍ في «مستنيك»/طلباتي
-- كان greatest(idx,1) يحوّل -1 (ملغى) إلى 1 «السداد»
select core.patch_function('api.wf_items(uuid)'::regprocedure, $a$'idx',greatest(idx,1),$a$, $b$'idx',case when idx < 0 then -1 else greatest(idx,1) end,$b$);
revoke all on all functions in schema api from public, anon, authenticated;
-- الأنشطة الملغاة تظهر للأعضاء في قائمة الأنشطة (بوسم «ملغى»)
select core.patch_function('api.handle_activities(text,jsonb,uuid,uuid)'::regprocedure, $a$where ac.status in ('الحجز مفتوح','الحجز مقفول','انتهى','مغلق') or$a$, $b$where ac.status in ('الحجز مفتوح','الحجز مقفول','انتهى','مغلق','ملغى') or$b$);
revoke all on all functions in schema api from public, anon, authenticated;

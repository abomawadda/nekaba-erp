-- رابط تحديث البيانات: السماح بالمؤهلات الأعلى (HQ_SAVE/HQ_DELETE) وطلب تعديل البيانات الوظيفية (REQUEST_CHANGE)
select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$'PHOTO_GET','PHOTO_UPLOAD','PHOTO_REMOVE','PROFILE_CONFIRM','NTF_MINE') then$a$,
  $b$'PHOTO_GET','PHOTO_UPLOAD','PHOTO_REMOVE','PROFILE_CONFIRM','NTF_MINE',
                        'HQ_SAVE','HQ_DELETE','REQUEST_CHANGE') then$b$);

revoke all on all functions in schema api from public, anon, authenticated;

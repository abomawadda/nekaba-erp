-- 186: صورة الجهاز في بطاقة الحجز لدى العضو (image_url ضمن item في dvb_req_json)
select core.patch_function('api.dvb_req_json(uuid,boolean)'::regprocedure,
  $a$'capacity', i.capacity, 'type_code', i.type_code,$a$,
  $b$'capacity', i.capacity, 'type_code', i.type_code, 'image_url', i.image_url, 'specs', i.specs,$b$);

revoke all on all functions in schema api from public, anon, authenticated;

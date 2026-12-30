-- رحلة بأكثر من فندق وبلا مقدم محدد + حالة «انتهى الحجز» (migration 276) — من المدخل الرئيسي api.handle
begin;
do $test$
declare u uuid; who uuid; usv int; m uuid; msv int; f uuid; n text; p jsonb; r jsonb; us jsonb; ms jsonb; je bigint;
begin
  select id,person_id,session_ver into u,who,usv from core.users where active and person_id is not null and core.can(id,'activities.book.self') and not core.can(id,'umrah.manage')
    and not exists(select 1 from core.push_subs s where s.person_id=core.users.person_id) limit 1;
  select id,session_ver into m,msv from core.users where active and core.can(id,'umrah.manage') limit 1;
  if u is null or m is null then raise exception 'تحتاج التجربة لعضو ومسؤول رحلات'; end if;
  us:=jsonb_build_object('uid',u,'pid',who,'sv',usv); ms:=jsonb_build_object('uid',m,'sv',msv);
  select count(*) into je from finance.entries;
  n:='{"pilgrimage":1,"months":12,"pct":null,"includes":"","depart":"2099-01-19","hotels":[{"name":"فندق أ"},{"name":"فندق ب"}],"prices":[["فندق أ — رباعي",45500,0,"رباعي"],["فندق ب — رباعي",50400,1,"رباعي"]]}';
  r:=api.handle('DEV_SAVE',jsonb_build_object('offer',jsonb_build_object('title','اختبار فنادق','supplier','جهة اختبار','category','عمرة','contact','','notes',n)),ms);
  f:=(r->>'id')::uuid; if f is null then raise exception 'save %',r; end if;
  if (api.handle('DEV_OFFERS','{}',us)->>'items') like '%اختبار فنادق%' then raise exception 'المسودة ظهرت للعضو'; end if;
  p:=jsonb_build_object('offerId',f,'travelers',2,'companions','مرافق','choice',1,'price',50400,'room','فندق ب — رباعي','pct',null,'months',12);
  if api.handle('DEV_PJ_STATE',p||'{"op":"publish"}',ms)->>'success'<>'true' then raise exception 'publish'; end if;
  if api.handle('DEV_PJ_BOOK',p,us)->>'success'<>'false' then raise exception 'حجز قبل الفتح'; end if;
  if (select pj_ended_at from activities.dev_offers where id=f) is not null then raise exception 'نُشرت كأنها منتهية'; end if;
  if api.handle('DEV_PJ_STATE',p||'{"op":"open"}',us)->>'success'<>'false' then raise exception 'عضو فتح الحجز'; end if;
  if api.handle('DEV_PJ_STATE',p||'{"op":"open"}',ms)->>'success'<>'true' then raise exception 'open'; end if;
  if api.handle('DEV_PJ_BOOK',p||'{"choice":0}',us)->>'success'<>'false' then raise exception 'خلط الفندق بالسعر'; end if;
  if api.handle('DEV_PJ_BOOK',p||'{"pct":25}',us)->>'success'<>'false' then raise exception 'مقدم لم تعلنه الرحلة'; end if;
  r:=api.handle('DEV_PJ_BOOK',p,us); if r->>'ref' is null then raise exception 'book %',r; end if;
  r:=api.handle('DEV_PJ_MINE','{}',us);
  if not exists(select 1 from jsonb_array_elements(r->'items') x where x->>'offer_id'=f::text and x->'pct'='null'::jsonb and x->>'room'='فندق ب — رباعي') then raise exception 'mine %',r; end if;
  -- حُدد المقدم لاحقاً: يظهر على الحجز القائم ثم يثبت عند التأكيد
  update activities.dev_offers set notes=jsonb_set(notes::jsonb,'{pct}','25')::text where id=f;
  r:=api.handle('DEV_PJ_REPORT',p,ms); if (r#>>'{items,0,pct}')::numeric<>25 then raise exception 'pct %',r; end if;
  p:=p||jsonb_build_object('bookingId',r#>>'{items,0,id}');
  if api.handle('DEV_PJ_DECIDE',p||'{"op":"مؤكد"}',ms)->>'success'<>'true' then raise exception 'confirm'; end if;
  if (select pct from activities.pj_bookings where offer_id=f)<>25 then raise exception 'لم يثبت المقدم'; end if;
  if api.handle('DEV_PJ_STATE',p||'{"op":"close"}',ms)->>'success'<>'true' then raise exception 'close'; end if;
  if not exists(select 1 from activities.dev_offers where id=f and pj_ended_at is not null and not pj_open and status='الطلب مقفول') then raise exception 'ended'; end if;
  if (api.handle('DEV_OFFERS','{}',us)->>'items') not like '%اختبار فنادق%' then raise exception 'المنتهية اختفت عن العضو'; end if;
  if api.handle('DEV_PJ_STATE',p||'{"op":"open"}',ms)->>'success'<>'true' then raise exception 'reopen'; end if;
  if (select pj_ended_at from activities.dev_offers where id=f) is not null then raise exception 'ظلت منتهية بعد إعادة الفتح'; end if;
  if (select count(*) from finance.entries)<>je then raise exception 'قيد مالي'; end if;
end $test$;
rollback;

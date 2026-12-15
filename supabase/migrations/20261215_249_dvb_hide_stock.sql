-- 249: إخفاء المخزون المتبقي من الخادم — العضو يستلم فقط الحد الذي يحق له حجزه (≤ حده الشخصي)، ولا يُرسل العدد الحقيقي.
-- العروض غير المرتبطة بالمخزون (until_stock=false) لا تُرسل left إطلاقاً. منطق المنع على الخادم كما هو.
select core.patch_function((select p.oid::regprocedure from pg_proc p where p.oid = 'api.handle_dvb_member'::regproc),
  $a$'left', greatest(i.quantity - activities.dvb_active(i.id), 0),$a$,
  $a$'left', case when o.until_stock then least(greatest(i.quantity - activities.dvb_active(i.id), 0), coalesce(activities.dvb_limit(pid), 2)) end,$a$);
revoke all on all functions in schema api from public, anon, authenticated;

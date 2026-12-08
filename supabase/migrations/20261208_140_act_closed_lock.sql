-- النشاط «مغلق»: كل أدوات التعديل مقفلة على الخادم إلا لمدير المنظومة (users.manage)؛ وإظهاره للأعضاء
select core.patch_function('api.handle_activities(text,jsonb,uuid,uuid)'::regprocedure,
$o$begin
  if v_act is not null then perform activities.housekeep(v_act); end if;$o$,
$n$begin
  if p_action not in ('ACT_LIST','ACT_GET','ACT_MY_BOOKINGS','ACT_BOOKINGS') and not core.can(uid,'users.manage') and exists (
       select 1 from activities.activities ac where ac.status = 'مغلق' and ac.id in (
         v_act, (case when p->>'id' ~* '^[0-9a-f-]{36}$' then (p->>'id')::uuid end), (case when p#>>'{activity,id}' ~* '^[0-9a-f-]{36}$' then (p#>>'{activity,id}')::uuid end),
         (select b.activity_id from activities.bookings b where b.id = (case when p->>'bookingId' ~* '^[0-9a-f-]{36}$' then (p->>'bookingId')::uuid end)))) then
    return api.err('النشاط مغلق — التعديل متاح لمدير المنظومة فقط.');
  end if;
  if v_act is not null then perform activities.housekeep(v_act); end if;$n$);
select core.patch_function('api.handle_activities(text,jsonb,uuid,uuid)'::regprocedure,
$o$where ac.status in ('الحجز مفتوح','الحجز مقفول','انتهى')$o$, $n$where ac.status in ('الحجز مفتوح','الحجز مقفول','انتهى','مغلق')$n$);
-- رحلة الفيوم والحسين: مغلق (بدون مشغّل مركز التكلفة)
alter table activities.activities disable trigger activity_cost_center;
update activities.activities set status = 'مغلق' where code = 'ACT-2026-00005' and title = 'رحلة الفيوم والحسين';
alter table activities.activities enable trigger activity_cost_center;
revoke all on all functions in schema api from public, anon, authenticated;

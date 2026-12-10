-- 185: طلبات الأجهزة في تطبيق العضو: «طلباتي» (wf_items) + «حجوزاتي» (DVB_MY) + اسم دور المسئول (roleNames)

-- 1) DVB_MY: كل طلبات العضو للأجهزة (كل العروض، بما فيها المستلمة) — بيانات العضو نفسه فقط
select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$  elsif p_action = 'DVB_OFFERS' then$a$,
  $b$  elsif p_action = 'DVB_MY' then
    if pid is null then return api.ok(jsonb_build_object('items', '[]'::jsonb)); end if;
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(api.dvb_req_json(z.id, false) order by z.requested_at desc)
      from activities.dvb_requests z where z.person_id = pid), '[]')));

  elsif p_action = 'DVB_OFFERS' then$b$);

-- 2) طلب الجهاز يظهر في «طلباتي ومتابعتها» بمراحله (للعضو فقط — open=false فلا يدخل صندوق الاعتمادات)
select core.patch_function('api.wf_items(uuid)'::regprocedure,
  $a$    where only_pid is null or k.person_id = only_pid)
  select$a$,
  $b$    where only_pid is null or k.person_id = only_pid),
  v as (
    select r.id, r.req_no, r.person_id, r.status, r.requested_at, r.cancel_reason, r.price_total, p.full_name, o.title otitle,
      concat_ws(' ', i.brand, i.product, i.capacity) iname,
      case r.status when 'انتظار' then 0 when 'طلب' then 1 when 'مؤكد' then 2 when 'جاهز للاستلام' then 3 when 'مستلم' then 4 else -1 end idx,
      case when r.status = 'انتظار' then (select count(*) from activities.dvb_requests z where z.item_id = r.item_id and z.status = 'انتظار' and z.requested_at <= r.requested_at) end wpos
    from activities.dvb_requests r join core.persons p on p.id = r.person_id join activities.dvb_offers o on o.id = r.offer_id join activities.dvb_items i on i.id = r.item_id
    where only_pid is not null and r.person_id = only_pid)
  select$b$);

select core.patch_function('api.wf_items(uuid)'::regprocedure,
  $a$    'treasury.receipt', idx = 1
  from b
$a$,
  $b$    'treasury.receipt', idx = 1
  from b
  union all
  select jsonb_build_object('module','حجز جهاز','icon','📱','ref',req_no,'title',iname || ' — ' || otitle,
      'person',full_name,'person_id',person_id,'at',requested_at,'status',status,'amount',price_total,'idx',idx,
      'stages',jsonb_build_array('تسجيل الطلب','تأكيد الحجز','تجهيز الجهاز','الاستلام','تم'),
      'actor',case idx when 0 then 'قائمة الانتظار' when 1 then 'مسئول حجز الأجهزة' when 2 then 'الشركة / مسئول حجز الأجهزة' when 3 then 'أنت — توجّه لاستلام الجهاز' end,
      'note',case when idx = 0 then 'ترتيبك في الانتظار #' || wpos when idx < 0 then cancel_reason end,
      'link','#/dvbadmin','mylink','#/mytrips'),
    'devices.manage', false
  from v
$b$);

-- 3) أسماء أدوار المستخدم (لعرض «قسمي — مسئول حجز الأجهزة»)
select core.patch_function('api.perms(uuid)'::regprocedure,
  $a$    'roles', coalesce((select jsonb_agg(role) from live), '[]'),$a$,
  $b$    'roles', coalesce((select jsonb_agg(role) from live), '[]'),
    'roleNames', coalesce((select jsonb_agg(r.name order by r.name) from live join core.roles r on r.code = live.role where r.kind in ('staff','admin')), '[]'),$b$);

revoke all on all functions in schema api from public, anon, authenticated;

-- 161 — حجز الأجهزة: إقرار العضو بالتنويه عند الحجز (agreed_at) + تقارير على كل العروض
alter table activities.dvb_requests add column if not exists agreed_at timestamptz;
select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$    v_st := case when activities.dvb_active(v_item.id) < v_item.quantity then 'طلب' else 'انتظار' end;$a$,
  $b$    if v_person = pid and not coalesce((p->>'agree')::boolean, false) then
      return api.err('يلزم الموافقة على التنويه وشروط الخدمة قبل الحجز.'); end if;
    v_st := case when activities.dvb_active(v_item.id) < v_item.quantity then 'طلب' else 'انتظار' end;$b$);
select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$returning id into v_id;
    if v_person <> pid then perform core.notify$a$,
  $b$returning id into v_id;
    if coalesce((p->>'agree')::boolean, false) then update activities.dvb_requests set agreed_at = now() where id = v_id; end if;
    if v_person <> pid then perform core.notify$b$);
select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$from activities.dvb_requests z where z.offer_id = (p->>'offerId')::uuid and$a$,
  $b$from activities.dvb_requests z where (nullif(p->>'offerId','') is null or z.offer_id = (p->>'offerId')::uuid) and$b$);
select core.patch_function('api.dvb_req_json(uuid,boolean)'::regprocedure,
  $a$'price_ack', r.price_ack,$a$, $b$'price_ack', r.price_ack, 'agreed_at', r.agreed_at, 'offer_title', (select title from activities.dvb_offers where id = r.offer_id),$b$);
revoke all on all functions in schema api from public, anon, authenticated;

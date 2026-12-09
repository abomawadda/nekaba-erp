-- 166 — مراجعة حجز الأجهزة: إخفاء الحد الأقصى من استجابة العضو، منع تجاوز الحد بطلبين متزامنين، رسالة إلغاء أدق، تقييد دوال activities
select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$return api.ok(jsonb_build_object('limit', activities.dvb_limit(pid), 'items',$a$,
  $b$return api.ok(jsonb_build_object('items',$b$);
select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$    select count(*) into n from activities.dvb_requests where offer_id = v_offer.id and person_id = v_person and status <> 'ملغى';$a$,
  $b$    perform pg_advisory_xact_lock(hashtext('dvb:' || v_offer.id::text || ':' || v_person::text));
    select count(*) into n from activities.dvb_requests where offer_id = v_offer.id and person_id = v_person and status <> 'ملغى';$b$);
select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$    elsif v_st = 'ملغى' and (rq.status in ('مستلم','ملغى') or api.t(p,'reason') is null) then return api.err('سبب الإلغاء مطلوب.');$a$,
  $b$    elsif v_st = 'ملغى' and rq.status in ('مستلم','ملغى') then return api.err('لا يمكن إلغاء طلب ' || rq.status || '.');
    elsif v_st = 'ملغى' and api.t(p,'reason') is null then return api.err('سبب الإلغاء مطلوب.');$b$);
revoke all on function activities.dvb_cat_add, activities.dvb_active, activities.dvb_escalate, activities.dvb_priority,
  activities.dvb_plans, activities.dvb_limit, activities.dvb_reprice from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;

-- 168 — الترحيل لا يتجاوز الكمية: يُرحَّل على مكان شاغر، أو ينقل المكان من طلب قائم (يُلغى السابق ويُرحَّل المنتظر) بلا تكرار للعدد
select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$v_st text; rq activities.dvb_requests;$a$,
  $b$v_st text; rq activities.dvb_requests; v_rq2 activities.dvb_requests;$b$);
select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$    if activities.dvb_active(v_item.id) >= v_item.quantity then
      if not (core.can(uid,'devices.admin') and coalesce((p->>'force')::boolean, false)) then
        return api.err('لا توجد كمية متاحة لهذا الجهاز. زِد الكمية من المخزون أو ألغِ طلباً، أو تُرحّله الإدارة فوق الكمية.'); end if;
    end if;$a$,
  $b$    if nullif(p->>'fromId','') is not null then
      select * into v_rq2 from activities.dvb_requests where id = (p->>'fromId')::uuid and item_id = rq.item_id and status in ('طلب','مؤكد','جاهز للاستلام') for update;
      if not found then return api.err('الطلب المنقول منه غير صالح (يجب أن يكون على نفس الجهاز وغير مستلم).'); end if;
      if api.t(p,'reason') is null then return api.err('سبب إلغاء الطلب السابق مطلوب.'); end if;
      update activities.dvb_requests set status = 'ملغى', cancel_reason = api.t(p,'reason'), cancel_kind = coalesce(nullif(p->>'kind',''), 'other'),
        cancelled_at = now() where id = v_rq2.id;
      perform core.notify(v_rq2.person_id, 'devices', 'تم إلغاء طلب الجهاز', v_item.product || ' — ' || api.t(p,'reason'), '#/devices');
    end if;
    if activities.dvb_active(v_item.id) >= v_item.quantity then
      return api.err('لا يوجد مكان شاغر لهذا الجهاز: اختر طلباً قائماً يُنقل منه المكان، أو زِد الكمية من المخزون.'); end if;$b$);
revoke all on all functions in schema api from public, anon, authenticated;

-- 162 — مخزون حجز الأجهزة: تعديل الكمية السريع (مع سجل) — لا يقل عن المحجوز فعلاً
select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$  elsif p_action = 'DVB_REPRICE' then$a$,
  $b$  elsif p_action = 'DVB_SET_QTY' then
    select * into v_item from activities.dvb_items where id = (p->>'id')::uuid for update;
    if not found then return api.err('الجهاز غير موجود.'); end if;
    n := (p->>'qty')::int;
    if n is null or n < 0 then return api.err('كمية غير صحيحة.'); end if;
    if n < activities.dvb_active(v_item.id) then
      return api.err('لا يمكن جعل الكمية أقل من المحجوز فعلاً (' || activities.dvb_active(v_item.id) || '). ألغِ الطلبات الزائدة أولاً بنوع «نفاد/سحب الجهاز».'); end if;
    update activities.dvb_items set quantity = n where id = v_item.id;
    insert into activities.dvb_price_log(item_id, kind, old, new, by_user, note)
    values (v_item.id, 'تعديل الكمية', jsonb_build_object('qty', v_item.quantity), jsonb_build_object('qty', n), a, api.t(p,'note'));
    perform activities.dvb_escalate(v_item.id);
    return api.ok();

  elsif p_action = 'DVB_REPRICE' then$b$);
revoke all on all functions in schema api from public, anon, authenticated;

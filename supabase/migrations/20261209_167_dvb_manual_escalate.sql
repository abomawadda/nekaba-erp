-- 167 — الترحيل من قائمة الانتظار: تلقائي أو يدوي حسب إعداد العرض، وترحيل يدوي لطلب محدد، وإلغاء المستلم للإدارة فقط
alter table activities.dvb_offers add column if not exists auto_escalate boolean not null default true;

select core.patch_function('activities.dvb_escalate(uuid)'::regprocedure,
  $a$  select quantity into q from activities.dvb_items where id = p_item;$a$,
  $b$  if not coalesce((select o.auto_escalate from activities.dvb_items i join activities.dvb_offers o on o.id = i.offer_id where i.id = p_item), true) then return; end if;
  select quantity into q from activities.dvb_items where id = p_item;$b$);

select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$      insert into activities.dvb_offers(code, title, notes, open_at, close_at, created_by)
      values (core.next_doc_no('DVBOFFER','DVO', extract(year from current_date)::int), api.t(r,'title'), api.t(r,'notes'),
              nullif(r->>'open_at','')::timestamptz, nullif(r->>'close_at','')::timestamptz, a) returning id into v_id;$a$,
  $b$      insert into activities.dvb_offers(code, title, notes, open_at, close_at, created_by, auto_escalate)
      values (core.next_doc_no('DVBOFFER','DVO', extract(year from current_date)::int), api.t(r,'title'), api.t(r,'notes'),
              nullif(r->>'open_at','')::timestamptz, nullif(r->>'close_at','')::timestamptz, a, coalesce((r->>'auto_escalate')::boolean, true)) returning id into v_id;$b$);
select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$        close_at = nullif(r->>'close_at','')::timestamptz where id = v_id;$a$,
  $b$        close_at = nullif(r->>'close_at','')::timestamptz, auto_escalate = coalesce((r->>'auto_escalate')::boolean, auto_escalate) where id = v_id;$b$);

select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$    elsif v_st = 'ملغى' and rq.status in ('مستلم','ملغى') then return api.err('لا يمكن إلغاء طلب ' || rq.status || '.');$a$,
  $b$    elsif v_st = 'ملغى' and rq.status = 'ملغى' then return api.err('الطلب ملغى بالفعل.');
    elsif v_st = 'ملغى' and rq.status = 'مستلم' and not core.can(uid,'devices.admin') then return api.err('إلغاء طلب مستلم (إرجاع الجهاز) من صلاحية الإدارة فقط.');$b$);

select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$  elsif p_action = 'DVB_SET_LIMIT' then$a$,
  $b$  elsif p_action = 'DVB_PROMOTE' then
    select * into rq from activities.dvb_requests where id = (p->>'id')::uuid for update;
    if not found or rq.status <> 'انتظار' then return api.err('يُرحَّل طلب في قائمة الانتظار فقط.'); end if;
    select * into v_item from activities.dvb_items where id = rq.item_id for update;
    if activities.dvb_active(v_item.id) >= v_item.quantity then
      if not (core.can(uid,'devices.admin') and coalesce((p->>'force')::boolean, false)) then
        return api.err('لا توجد كمية متاحة لهذا الجهاز. زِد الكمية من المخزون أو ألغِ طلباً، أو تُرحّله الإدارة فوق الكمية.'); end if;
    end if;
    update activities.dvb_requests set status = 'طلب', notes = concat_ws(' · ', notes, 'رُحّل يدوياً' || coalesce(': ' || api.t(p,'note'), '')) where id = rq.id;
    insert into activities.dvb_price_log(item_id, request_id, kind, note, by_user) values (rq.item_id, rq.id, 'ترحيل يدوي من الانتظار', api.t(p,'note'), a);
    perform core.notify(rq.person_id, 'devices', 'تم تصعيد طلبك 🎉', 'أصبح طلبك ضمن المتاح للحجز وسيتواصل معك مسئول الحجز للتأكيد.', '#/devices');
    return api.ok(jsonb_build_object('request', api.dvb_req_json(rq.id, true)));

  elsif p_action = 'DVB_SET_LIMIT' then$b$);
revoke all on function activities.dvb_escalate from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;

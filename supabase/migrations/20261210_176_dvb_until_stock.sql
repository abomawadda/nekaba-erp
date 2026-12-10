-- 176: خيار «الحجز حتى نفاد المخزون»: عند تفعيله لا قائمة انتظار للأعضاء ويتوقف حجز الجهاز تلقائياً بنفاد كميته
alter table activities.dvb_offers add column if not exists until_stock boolean not null default false;
do $do$
declare d text := pg_get_functiondef('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure); a text; b text;
begin
  -- حفظ الخيار
  a := $a$      insert into activities.dvb_offers(code, title, notes, open_at, close_at, created_by, auto_escalate)$a$;
  b := $b$      insert into activities.dvb_offers(code, title, notes, open_at, close_at, created_by, auto_escalate, until_stock)$b$;
  if position(a in d)=0 then raise exception 'anchor1'; end if; d := replace(d, a, b);
  a := $a$a, coalesce((r->>'auto_escalate')::boolean, true)) returning id into v_id;$a$;
  b := $b$a, coalesce((r->>'auto_escalate')::boolean, true), coalesce((r->>'until_stock')::boolean, false)) returning id into v_id;$b$;
  if position(a in d)=0 then raise exception 'anchor2'; end if; d := replace(d, a, b);
  a := $a$auto_escalate = coalesce((r->>'auto_escalate')::boolean, auto_escalate) where id = v_id;$a$;
  b := $b$auto_escalate = coalesce((r->>'auto_escalate')::boolean, auto_escalate),
        until_stock = coalesce((r->>'until_stock')::boolean, until_stock) where id = v_id;$b$;
  if position(a in d)=0 then raise exception 'anchor3'; end if; d := replace(d, a, b);
  -- عرض الخيار للعضو + حالة النفاد لكل جهاز
  a := $a$      'id', o.id, 'title', o.title, 'notes', o.notes, 'status', o.status, 'open_at', o.open_at, 'close_at', o.close_at,$a$;
  b := $b$      'id', o.id, 'title', o.title, 'notes', o.notes, 'status', o.status, 'open_at', o.open_at, 'close_at', o.close_at, 'until_stock', o.until_stock,$b$;
  if position(a in d)=0 then raise exception 'anchor4'; end if; d := replace(d, a, b);
  -- منع الانتظار عند النفاد (للعضو؛ المسئول يستطيع التسجيل في الانتظار)
  a := $a$    for k in 1 .. greatest(1, least(coalesce(nullif(p->>'qty','')::int,1), 10)) loop$a$;
  b := $b$    if v_offer.until_stock and v_person = pid and activities.dvb_active(v_item.id) + greatest(1, least(coalesce(nullif(p->>'qty','')::int,1), 10)) > v_item.quantity then
      return api.err(case when activities.dvb_active(v_item.id) >= v_item.quantity
        then 'انتهى الحجز لهذا الجهاز بنفاد الكمية المتاحة — يمكنك حجزه في المرة القادمة إذا عُرض من جديد.'
        else 'المتبقي من هذا الجهاز ' || (v_item.quantity - activities.dvb_active(v_item.id)) || ' فقط — قلّل العدد.' end); end if;
    for k in 1 .. greatest(1, least(coalesce(nullif(p->>'qty','')::int,1), 10)) loop$b$;
  if position(a in d)=0 then raise exception 'anchor5'; end if; d := replace(d, a, b);
  a := $a$'available', activities.dvb_active(i.id) < i.quantity) order by i.sort, i.product)$a$;
  b := $b$'available', activities.dvb_active(i.id) < i.quantity, 'left', greatest(i.quantity - activities.dvb_active(i.id), 0)) order by i.sort, i.product)$b$;
  if position(a in d)=0 then raise exception 'anchor6'; end if; d := replace(d, a, b);
  execute d;
end $do$;
revoke all on all functions in schema api from public, anon, authenticated;

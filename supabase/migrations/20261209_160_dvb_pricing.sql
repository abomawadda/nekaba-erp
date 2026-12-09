-- 160 — حجز الأجهزة: تثبيت السعر لكل طلب + سجل الأسعار + إعادة التسعير بعد الحجز/التأكيد بموافقة العضو + تصنيف الإلغاء
-- • تغيّر سعر الجهاز: الطلبات القائمة تحتفظ بسعرها، إلا إذا اختار المسئول تطبيق السعر الجديد على الطلبات غير المستلمة.
-- • زيادة/تغيير لطلب قائم ⇒ price_ack = pending: لا تأكيد/تجهيز/تسليم قبل موافقة العضو؛ إن رفض يُلغى بنوع price ويحتفظ بأولوية العرض التالي.
-- • التخفيض ⇒ يُطبَّق تلقائياً ويُبلَّغ العضو.  • خطة الشهور حُذفت ⇒ أقرب خطة متاحة وتحتاج موافقة.
-- • إلغاء المسئول بنوع supply (نفاد/سحب) أو price ⇒ أولوية؛ اعتذار العضو member ⇒ بلا أولوية.
alter table activities.dvb_requests add column if not exists price_total numeric, add column if not exists price_down numeric, add column if not exists price_inst numeric,
  add column if not exists price_ack text check (price_ack in ('pending','accepted','rejected')), add column if not exists price_prev jsonb,
  add column if not exists cancel_kind text check (cancel_kind in ('member','supply','price','other'));
create table if not exists activities.dvb_price_log(id uuid primary key default gen_random_uuid(), item_id uuid not null references activities.dvb_items(id),
  request_id uuid references activities.dvb_requests(id), kind text not null, old jsonb, new jsonb, by_user text, note text, at timestamptz default now());
alter table activities.dvb_price_log enable row level security;

create or replace function activities.dvb_reprice(p_req uuid, p_total numeric, p_months int, p_down numeric, p_by text, p_note text) returns int
language plpgsql set search_path = core, public, pg_temp as $$
declare q activities.dvb_requests; i activities.dvb_items; t numeric; m int; d numeric; inst numeric; pl jsonb; up boolean;
begin
  select * into q from activities.dvb_requests where id = p_req for update;
  if not found or q.status in ('ملغى','مستلم') then return -1; end if;
  select * into i from activities.dvb_items where id = q.item_id;
  t := coalesce(p_total, i.total_price); m := coalesce(p_months, q.months);
  if p_total is null and p_down is null then
    select x into pl from jsonb_array_elements(activities.dvb_plans(t, i.plans)) x order by abs((x->>'months')::int - m), (x->>'months')::int desc limit 1;
    if pl is null then return -1; end if;
    m := (pl->>'months')::int; d := (pl->>'down')::numeric;
  else d := coalesce(p_down, round(t / greatest(m,1), 2)); end if;
  if d > t then d := t; end if;
  inst := case when m <= 1 then 0 else round((t - d) / (m - 1), 2) end;
  if t = q.price_total and m = q.months and d = q.price_down then return 0; end if;
  up := t > q.price_total or m <> q.months or d > q.price_down;
  update activities.dvb_requests set price_prev = jsonb_build_object('total', price_total, 'months', months, 'down', price_down, 'inst', price_inst, 'at', now()),
    price_total = t, months = m, price_down = d, price_inst = inst, price_ack = case when up then 'pending' else price_ack end where id = q.id;
  insert into activities.dvb_price_log(item_id, request_id, kind, old, new, by_user, note)
  values (q.item_id, q.id, case when up then 'زيادة/تغيير سعر طلب' else 'تخفيض سعر طلب' end,
    jsonb_build_object('total', q.price_total, 'months', q.months, 'down', q.price_down, 'inst', q.price_inst),
    jsonb_build_object('total', t, 'months', m, 'down', d, 'inst', inst), p_by, p_note);
  perform core.notify(q.person_id, 'devices', case when up then 'تحديث في سعر جهازك — مطلوب موافقتك' else 'خبر سار: انخفض سعر جهازك 🎉' end,
    i.product || ': ' || to_char(q.price_total,'FM999,999,990') || ' ← ' || to_char(t,'FM999,999,990') || ' ج' || coalesce(' — ' || p_note, ''), '#/devices');
  return 1;
end $$;

create or replace function activities.dvb_priority(p uuid, p_offer uuid default null) returns boolean language sql stable as $$
  select exists(select 1 from activities.dvb_requests r join activities.dvb_offers o on o.id = r.offer_id
     where r.person_id = p and o.status in ('مرحلة التأكيد','منتهٍ') and (p_offer is null or r.offer_id <> p_offer)
       and (r.status = 'انتظار' or (r.status = 'ملغى' and r.cancel_kind in ('supply','price')))
       and not exists(select 1 from activities.dvb_requests z where z.person_id = p and z.status = 'مستلم' and z.requested_at > r.requested_at)) $$;

create or replace function api.dvb_req_json(p_id uuid, p_staff boolean) returns jsonb language sql stable set search_path = core, public, pg_temp as $$
  select jsonb_build_object('id', r.id, 'req_no', r.req_no, 'offer_id', r.offer_id, 'item_id', r.item_id, 'months', r.months,
    'requested_at', r.requested_at, 'status', r.status, 'confirmed_at', r.confirmed_at, 'delivered_at', r.delivered_at, 'cancel_reason', r.cancel_reason,
    'rank', (select count(*) from activities.dvb_requests z where z.item_id = r.item_id and z.status <> 'ملغى' and z.requested_at <= r.requested_at),
    'wait_pos', case when r.status = 'انتظار' then (select count(*) from activities.dvb_requests z where z.item_id = r.item_id and z.status = 'انتظار' and z.requested_at <= r.requested_at) end,
    'price_ack', r.price_ack, 'price_prev', r.price_prev, 'cancel_kind', r.cancel_kind,
    'item', (select jsonb_build_object('product', i.product, 'brand', i.brand, 'model', i.model, 'capacity', i.capacity, 'type_code', i.type_code,
              'total_price', r.price_total, 'current_price', i.total_price,
              'plan', jsonb_build_object('months', r.months, 'down', r.price_down, 'inst', r.price_inst)) from activities.dvb_items i where i.id = r.item_id))
  || case when p_staff then (select jsonb_build_object('by_officer', r.by_officer is not null, 'notes', r.notes,
       'priority', activities.dvb_priority(p.id, r.offer_id),
       'person', jsonb_build_object('id', p.id, 'full_name', p.full_name, 'job_id', p.job_id, 'phone', p.phone, 'phone2', p.phone2, 'whatsapp', p.whatsapp, 'email', p.email,
          'workplace', core.state_at(p.id, 'workplace', current_date), 'job_title', core.state_at(p.id, 'job_title', current_date)))
       from core.persons p where p.id = r.person_id) else '{}'::jsonb end
  from activities.dvb_requests r where r.id = p_id $$;

create or replace function api.handle_dvb(p_action text, p jsonb, uid uuid, pid uuid) returns jsonb language plpgsql
set search_path = core, public, extensions, pg_temp as $$
declare staff boolean := core.can(uid,'devices.manage'); a text := uid::text; v_person uuid; v_item activities.dvb_items; v_offer activities.dvb_offers;
  v_id uuid; n int; r jsonb; x jsonb; v_st text; rq activities.dvb_requests;
begin
  if p_action = 'DVB_TYPES' then
    return api.ok(jsonb_build_object('items', (select coalesce(jsonb_agg(to_jsonb(t) order by sort),'[]') from activities.dvb_types t where active or staff)));

  elsif p_action = 'DVB_OFFERS' then  -- عرض العضو: بلا أعداد، فقط حالة الإتاحة
    return api.ok(jsonb_build_object('limit', activities.dvb_limit(pid), 'items', coalesce((select jsonb_agg(jsonb_build_object(
      'id', o.id, 'title', o.title, 'notes', o.notes, 'status', o.status, 'open_at', o.open_at, 'close_at', o.close_at,
      'myCount', (select count(*) from activities.dvb_requests z where z.offer_id = o.id and z.person_id = pid and z.status <> 'ملغى'),
      'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'type_code', i.type_code, 'product', i.product, 'brand', i.brand, 'model', i.model,
          'capacity', i.capacity, 'specs', i.specs, 'image_url', i.image_url, 'total_price', i.total_price, 'notes', i.notes,
          'plans', activities.dvb_plans(i.total_price, i.plans), 'available', activities.dvb_active(i.id) < i.quantity) order by i.sort, i.product)
        from activities.dvb_items i where i.offer_id = o.id and i.active), '[]'),
      'mine', coalesce((select jsonb_agg(api.dvb_req_json(z.id, false) order by z.requested_at) from activities.dvb_requests z where z.offer_id = o.id and z.person_id = pid), '[]')
    ) order by o.created_at desc) from activities.dvb_offers o
      where o.status in ('مفتوح للحجز','مرحلة التأكيد') or exists(select 1 from activities.dvb_requests z where z.offer_id = o.id and z.person_id = pid and z.status not in ('ملغى','مستلم'))), '[]')));

  elsif p_action = 'DVB_REQUEST' then
    v_person := pid;
    if nullif(p->>'jobId','') is not null then
      if not staff then return api.err('غير مسموح.'); end if;
      v_person := api.pid_by_job(p->>'jobId');
    end if;
    if v_person is null then return api.err('العضو غير موجود.'); end if;
    select * into v_item from activities.dvb_items where id = (p->>'itemId')::uuid and active for update;
    if not found then return api.err('الجهاز غير موجود.'); end if;
    select * into v_offer from activities.dvb_offers where id = v_item.offer_id;
    -- المسئول يحجز للأولوية قبل النشر (مسودة) أو أثناء الحجز؛ العضو فقط أثناء الحجز المفتوح
    if not ((v_offer.status = 'مفتوح للحجز' and (v_offer.close_at is null or now() < v_offer.close_at)) or (staff and v_person <> pid and v_offer.status in ('مسودة','مفتوح للحجز'))) then
      return api.err('الحجز غير متاح حالياً.'); end if;
    if nullif(p->>'months','') is null or not exists(select 1 from jsonb_array_elements(v_item.plans) e where (e->>'months')::int = (p->>'months')::int) then
      return api.err('اختر خطة التقسيط.'); end if;
    select count(*) into n from activities.dvb_requests where offer_id = v_offer.id and person_id = v_person and status <> 'ملغى';
    if n >= activities.dvb_limit(v_person) then return api.err('عذراً، الحد الأقصى ' || activities.dvb_limit(v_person) || ' جهاز للعضو في العرض الواحد إتاحةً للفرصة للجميع. لطلب استثناء تواصل مع إدارة النقابة.'); end if;
    if exists(select 1 from activities.dvb_requests where item_id = v_item.id and person_id = v_person and status <> 'ملغى') and coalesce((p->>'again')::boolean,false) is false
       then return api.err('لديك طلب على نفس الجهاز بالفعل.'); end if;
    v_st := case when activities.dvb_active(v_item.id) < v_item.quantity then 'طلب' else 'انتظار' end;
    select e into r from jsonb_array_elements(activities.dvb_plans(v_item.total_price, v_item.plans)) e where (e->>'months')::int = (p->>'months')::int limit 1;
    insert into activities.dvb_requests(req_no, offer_id, item_id, person_id, months, status, by_officer, notes, price_total, price_down, price_inst)
    values (core.next_doc_no('DVBREQ','DVB', extract(year from current_date)::int), v_offer.id, v_item.id, v_person, (p->>'months')::int, v_st,
            case when v_person <> pid then a end, api.t(p,'notes'), v_item.total_price, (r->>'down')::numeric, (r->>'inst')::numeric) returning id into v_id;
    if v_person <> pid then perform core.notify(v_person, 'devices', 'تم تسجيل حجز جهاز لك', v_item.product || ' — سجّله لك مسئول الحجز.', '#/devices'); end if;
    return api.ok(jsonb_build_object('request', api.dvb_req_json(v_id, false)));

  elsif p_action = 'DVB_CANCEL_MY' then
    select * into rq from activities.dvb_requests where id = (p->>'id')::uuid and person_id = pid and status in ('طلب','انتظار','مؤكد') for update;
    if not found then return api.err('لا يمكن إلغاء الطلب في حالته الحالية.'); end if;
    update activities.dvb_requests set status = 'ملغى', cancel_reason = 'اعتذار العضو', cancel_kind = 'member', cancelled_at = now() where id = rq.id;
    if rq.status <> 'انتظار' then perform activities.dvb_escalate(rq.item_id); end if;
    return api.ok();

  elsif p_action = 'DVB_PRICE_ACK' then
    select * into rq from activities.dvb_requests where id = (p->>'id')::uuid and person_id = pid and price_ack = 'pending' and status not in ('ملغى','مستلم') for update;
    if not found then return api.err('لا يوجد تعديل سعر بانتظار ردك.'); end if;
    if coalesce((p->>'accept')::boolean, false) then
      update activities.dvb_requests set price_ack = 'accepted' where id = rq.id;
      insert into activities.dvb_price_log(item_id, request_id, kind, by_user) values (rq.item_id, rq.id, 'موافقة العضو على السعر', a);
    else
      update activities.dvb_requests set status = 'ملغى', price_ack = 'rejected', cancel_reason = 'لم يوافق العضو على السعر الجديد', cancel_kind = 'price', cancelled_at = now() where id = rq.id;
      insert into activities.dvb_price_log(item_id, request_id, kind, by_user) values (rq.item_id, rq.id, 'رفض العضو للسعر وإلغاء الطلب', a);
      if rq.status <> 'انتظار' then perform activities.dvb_escalate(rq.item_id); end if;
    end if;
    return api.ok();
  end if;

  -- ───── المسئولون والإدارة ─────
  if not staff then return api.err('غير مسموح.'); end if;

  if p_action = 'DVB_ADMIN' then
    return api.ok(jsonb_build_object('isAdmin', core.can(uid,'devices.admin'), 'items', coalesce((select jsonb_agg(to_jsonb(o) || jsonb_build_object(
      'items', coalesce((select jsonb_agg(to_jsonb(i) || jsonb_build_object('plansCalc', activities.dvb_plans(i.total_price, i.plans),
          'booked', activities.dvb_active(i.id),
          'confirmed', (select count(*) from activities.dvb_requests z where z.item_id = i.id and z.status in ('مؤكد','جاهز للاستلام','مستلم')),
          'delivered', (select count(*) from activities.dvb_requests z where z.item_id = i.id and z.status = 'مستلم'),
          'waiting', (select count(*) from activities.dvb_requests z where z.item_id = i.id and z.status = 'انتظار')) order by i.sort, i.product)
        from activities.dvb_items i where i.offer_id = o.id), '[]')) order by o.created_at desc) from activities.dvb_offers o), '[]')));

  elsif p_action = 'DVB_REQUESTS' then
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(api.dvb_req_json(z.id, true) order by z.requested_at)
      from activities.dvb_requests z where z.offer_id = (p->>'offerId')::uuid and (nullif(p->>'itemId','') is null or z.item_id = (p->>'itemId')::uuid)), '[]')));

  elsif p_action = 'DVB_PRIORITY' then  -- قائمة من لم يتمكنوا من الحصول على جهاز سابقاً
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object(
        'person', jsonb_build_object('id', pp.id, 'full_name', pp.full_name, 'job_id', pp.job_id, 'phone', pp.phone, 'whatsapp', pp.whatsapp,
           'workplace', core.state_at(pp.id, 'workplace', current_date)),
        'last', (select jsonb_build_object('offer', o.title, 'product', i.product, 'requested_at', r.requested_at, 'status', r.status)
           from activities.dvb_requests r join activities.dvb_offers o on o.id = r.offer_id join activities.dvb_items i on i.id = r.item_id
           where r.person_id = pp.id and o.status in ('مرحلة التأكيد','منتهٍ') and r.status in ('انتظار','ملغى') order by r.requested_at desc limit 1),
        'contact', (select jsonb_build_object('outcome', c.outcome, 'note', c.note, 'at', c.at) from activities.dvb_contacts c where c.person_id = pp.id order by c.at desc limit 1),
        'booked', (select count(*) from activities.dvb_requests r join activities.dvb_offers o on o.id = r.offer_id
           where r.person_id = pp.id and o.status in ('مسودة','مفتوح للحجز') and r.status <> 'ملغى')
      ) order by pp.full_name) from core.persons pp where activities.dvb_priority(pp.id)), '[]')));

  elsif p_action = 'DVB_CONTACT' then
    insert into activities.dvb_contacts(person_id, offer_id, outcome, note, by_user)
    values ((p->>'personId')::uuid, nullif(p->>'offerId','')::uuid, api.t(p,'outcome'), api.t(p,'note'), a);
    return api.ok();

  elsif p_action = 'DVB_SAVE_OFFER' then
    r := p->'offer';
    if api.t(r,'title') is null then return api.err('عنوان العرض مطلوب.'); end if;
    if nullif(r->>'id','') is null then
      insert into activities.dvb_offers(code, title, notes, open_at, close_at, created_by)
      values (core.next_doc_no('DVBOFFER','DVO', extract(year from current_date)::int), api.t(r,'title'), api.t(r,'notes'),
              nullif(r->>'open_at','')::timestamptz, nullif(r->>'close_at','')::timestamptz, a) returning id into v_id;
    else
      v_id := (r->>'id')::uuid;
      update activities.dvb_offers set title = api.t(r,'title'), notes = api.t(r,'notes'), open_at = nullif(r->>'open_at','')::timestamptz,
        close_at = nullif(r->>'close_at','')::timestamptz where id = v_id;
    end if;
    return api.ok(jsonb_build_object('id', v_id));

  elsif p_action = 'DVB_SAVE_ITEM' then
    r := p->'item';
    if api.t(r,'product') is null or nullif(r->>'total_price','') is null or jsonb_array_length(coalesce(r->'plans','[]')) = 0 then
      return api.err('اسم المنتج والسعر الكامل وخطة تقسيط واحدة على الأقل مطلوبة.'); end if;
    if exists(select 1 from jsonb_array_elements(r->'plans') e where nullif(e->>'down','')::numeric > (r->>'total_price')::numeric) then
      return api.err('المقدم أكبر من سعر الجهاز.'); end if;
    if nullif(r->>'id','') is null then
      insert into activities.dvb_items(offer_id, type_code, product, brand, model, capacity, specs, image_url, total_price, plans, quantity, notes, sort)
      values ((r->>'offer_id')::uuid, coalesce(api.t(r,'type_code'),'mobile'), api.t(r,'product'), api.t(r,'brand'), api.t(r,'model'), api.t(r,'capacity'),
        coalesce(r->'specs','{}'), api.t(r,'image_url'), (r->>'total_price')::numeric, r->'plans', coalesce(nullif(r->>'quantity','')::int,0), api.t(r,'notes'), coalesce(nullif(r->>'sort','')::int,0))
      returning id into v_id;
    else
      v_id := (r->>'id')::uuid;
      select * into v_item from activities.dvb_items where id = v_id for update;
      if v_item.total_price <> (r->>'total_price')::numeric or activities.dvb_plans(v_item.total_price, v_item.plans) <> activities.dvb_plans((r->>'total_price')::numeric, r->'plans') then
        insert into activities.dvb_price_log(item_id, kind, old, new, by_user, note)
        values (v_id, 'تعديل سعر الجهاز', jsonb_build_object('total', v_item.total_price, 'plans', activities.dvb_plans(v_item.total_price, v_item.plans)),
          jsonb_build_object('total', (r->>'total_price')::numeric, 'plans', activities.dvb_plans((r->>'total_price')::numeric, r->'plans')), a, api.t(p,'priceNote'));
      end if;
      update activities.dvb_items set type_code = coalesce(api.t(r,'type_code'), type_code), product = api.t(r,'product'), brand = api.t(r,'brand'), model = api.t(r,'model'),
        capacity = api.t(r,'capacity'), specs = coalesce(r->'specs', specs), image_url = api.t(r,'image_url'), total_price = (r->>'total_price')::numeric,
        plans = r->'plans', quantity = coalesce(nullif(r->>'quantity','')::int, quantity), notes = api.t(r,'notes'),
        active = coalesce((r->>'active')::boolean, active) where id = v_id;
      perform activities.dvb_escalate(v_id);
      if api.t(p,'applyTo') = 'open' then
        for rq in select * from activities.dvb_requests where item_id = v_id and status in ('طلب','انتظار','مؤكد','جاهز للاستلام') loop
          n := activities.dvb_reprice(rq.id, null, null, null, a, coalesce(api.t(p,'priceNote'), 'تحديث سعر الجهاز من الشركة'));
        end loop;
      end if;
    end if;
    return api.ok(jsonb_build_object('id', v_id));

  elsif p_action = 'DVB_REPRICE' then
    n := activities.dvb_reprice((p->>'id')::uuid, nullif(p->>'total','')::numeric, nullif(p->>'months','')::int, nullif(p->>'down','')::numeric, a, api.t(p,'note'));
    if n < 0 then return api.err('لا يمكن تعديل سعر طلب مستلم أو ملغى.'); end if;
    return api.ok(jsonb_build_object('request', api.dvb_req_json((p->>'id')::uuid, true)));

  elsif p_action = 'DVB_PRICE_LOG' then
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(to_jsonb(l) || jsonb_build_object('product', i.product,
        'person', (select pp.full_name from activities.dvb_requests q join core.persons pp on pp.id = q.person_id where q.id = l.request_id)) order by l.at desc)
      from activities.dvb_price_log l join activities.dvb_items i on i.id = l.item_id where i.offer_id = (p->>'offerId')::uuid), '[]')));

  elsif p_action = 'DVB_SAVE_TYPE' then
    insert into activities.dvb_types(code, name, icon, spec_fields, sort) values (coalesce(api.t(p,'code'), 't' || extract(epoch from now())::bigint), api.t(p,'name'),
      coalesce(api.t(p,'icon'),'📦'), coalesce(p->'spec_fields','[]'), 9)
    on conflict (code) do update set name = excluded.name, icon = excluded.icon, spec_fields = excluded.spec_fields;
    return api.ok();

  elsif p_action = 'DVB_SET_STATUS' then
    update activities.dvb_offers set status = api.t(p,'status'),
      open_at = case when api.t(p,'status') = 'مفتوح للحجز' then coalesce(open_at, now()) else open_at end,
      close_at = case when api.t(p,'status') = 'مرحلة التأكيد' and (close_at is null or close_at > now()) then now() else close_at end
    where id = (p->>'offerId')::uuid;
    return api.ok();

  elsif p_action = 'DVB_ACT' then  -- مرحلة التأكيد: تأكيد/جاهز/استلام/إلغاء — لا تتم أثناء فتح الحجز
    select * into rq from activities.dvb_requests where id = (p->>'id')::uuid for update;
    if not found then return api.err('الطلب غير موجود.'); end if;
    select * into v_offer from activities.dvb_offers where id = rq.offer_id;
    v_st := api.t(p,'to');
    if v_st in ('مؤكد','جاهز للاستلام','مستلم') and v_offer.status <> 'مرحلة التأكيد' then
      return api.err('التأكيد يبدأ بعد غلق الحجز (مرحلة التأكيد).'); end if;
    if v_st in ('مؤكد','جاهز للاستلام','مستلم') and rq.price_ack = 'pending' then return api.err('بانتظار موافقة العضو على السعر الجديد.'); end if;
    if v_st = 'مؤكد' and rq.status <> 'طلب' then return api.err('يُؤكَّد الطلب المتاح فقط.');
    elsif v_st = 'جاهز للاستلام' and rq.status <> 'مؤكد' then return api.err('أكّد الطلب أولاً.');
    elsif v_st = 'مستلم' and rq.status not in ('مؤكد','جاهز للاستلام') then return api.err('أكّد الطلب أولاً.');
    elsif v_st = 'ملغى' and (rq.status in ('مستلم','ملغى') or api.t(p,'reason') is null) then return api.err('سبب الإلغاء مطلوب.');
    elsif v_st not in ('مؤكد','جاهز للاستلام','مستلم','ملغى') then return api.err('إجراء غير معروف.'); end if;
    update activities.dvb_requests set status = v_st,
      confirmed_by = case when v_st = 'مؤكد' then a else confirmed_by end, confirmed_at = case when v_st = 'مؤكد' then now() else confirmed_at end,
      delivered_at = case when v_st = 'مستلم' then now() else delivered_at end,
      cancel_reason = case when v_st = 'ملغى' then api.t(p,'reason') else cancel_reason end, cancelled_at = case when v_st = 'ملغى' then now() else cancelled_at end,
      cancel_kind = case when v_st = 'ملغى' then coalesce(api.t(p,'kind'), 'other') else cancel_kind end,
      by_officer = case when v_st = 'ملغى' then coalesce(by_officer, a) else by_officer end
    where id = rq.id;
    perform core.notify(rq.person_id, 'devices',
      case v_st when 'مؤكد' then 'تم تأكيد حجز جهازك ✅' when 'جاهز للاستلام' then 'جهازك جاهز للاستلام 📦' when 'مستلم' then 'تم تسليم جهازك 🎉' else 'تم إلغاء طلب الجهاز' end,
      (select product from activities.dvb_items where id = rq.item_id) || coalesce(' — ' || api.t(p,'reason'), ''), '#/devices');
    if v_st = 'ملغى' and rq.status <> 'انتظار' then perform activities.dvb_escalate(rq.item_id); end if;
    return api.ok(jsonb_build_object('request', api.dvb_req_json(rq.id, true)));

  elsif p_action = 'DVB_SET_LIMIT' then
    if not core.can(uid,'devices.admin') then return api.err('رفع الحد الأقصى من صلاحية الإدارة فقط.'); end if;
    v_person := api.pid_by_job(p->>'jobId');
    if v_person is null then return api.err('العضو غير موجود.'); end if;
    if nullif(p->>'max','') is null or (p->>'max')::int = 2 then delete from activities.dvb_limits where person_id = v_person;
    else insert into activities.dvb_limits(person_id, max_devices, reason, set_by) values (v_person, (p->>'max')::int, api.t(p,'reason'), a)
      on conflict (person_id) do update set max_devices = excluded.max_devices, reason = excluded.reason, set_by = excluded.set_by, set_at = now(); end if;
    return api.ok();
  elsif p_action = 'DVB_LIMITS' then
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object('job_id', pp.job_id, 'full_name', pp.full_name, 'max', l.max_devices, 'reason', l.reason, 'at', l.set_at))
      from activities.dvb_limits l join core.persons pp on pp.id = l.person_id), '[]')));
  end if;
  return api.err('عملية غير معروفة: ' || p_action);
end $$;

revoke all on all functions in schema api from public, anon, authenticated;

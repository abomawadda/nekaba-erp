-- 158 — وحدة حجز الأجهزة (تنظيم ودعم فقط — بلا أي أثر مالي/قيود/خزينة)
-- مرحلتان منفصلتان: الحجز (بالترتيب الزمني بالثانية) ثم التأكيد بعد الإدخال على نظام الشركة.
-- الأعداد مخفية عن العضو؛ الأولوية (لم يستفد سابقاً) تظهر للمسئول والإدارة فقط.
-- العمرة والحج تبقى على جداول dev_* القديمة دون تغيير.

insert into core.permissions(code, module, name) values ('devices.admin','devices','إدارة حجز الأجهزة (رفع الحد الأقصى للعضو)') on conflict do nothing;
insert into core.role_permissions(role, permission) select r, 'devices.admin' from unnest(array['SYS_ADMIN','BOARD_CHAIR']) r on conflict do nothing;

create table if not exists activities.dvb_types(
  code text primary key, name text not null, icon text default '📦', spec_fields jsonb not null default '[]', sort int default 0, active boolean default true);
insert into activities.dvb_types(code,name,icon,spec_fields,sort) values
 ('mobile','موبايلات','📱','["الرام","المساحة","الشاشة","الكاميرا","اللون"]',1),
 ('laptop','لابتوب','💻','["المعالج","الرام","التخزين","الشاشة","كارت الشاشة"]',2),
 ('acc','إكسسوارات (سماعات/شواحن/باور بنك)','🎧','["النوع","السعة/القدرة","المنافذ","اللون"]',3)
on conflict do nothing;

create table if not exists activities.dvb_offers(
  id uuid primary key default gen_random_uuid(), code text, title text not null, notes text,
  status text not null default 'مسودة' check (status in ('مسودة','مفتوح للحجز','مرحلة التأكيد','منتهٍ')),
  open_at timestamptz, close_at timestamptz, created_by text, created_at timestamptz default now());

create table if not exists activities.dvb_items(
  id uuid primary key default gen_random_uuid(), offer_id uuid not null references activities.dvb_offers(id) on delete cascade,
  type_code text not null references activities.dvb_types(code), product text not null, brand text, model text, capacity text,
  specs jsonb not null default '{}', image_url text,
  total_price numeric not null check (total_price > 0),
  plans jsonb not null default '[]',   -- [{months, down}] المقدم قسط من ضمن عدد الشهور
  quantity int not null default 0 check (quantity >= 0),  -- المحجوز باسم المسئولين على نظام الشركة
  active boolean default true, sort int default 0, notes text);

create table if not exists activities.dvb_requests(
  id uuid primary key default gen_random_uuid(), req_no text, offer_id uuid not null references activities.dvb_offers(id),
  item_id uuid not null references activities.dvb_items(id), person_id uuid not null references core.persons(id),
  months int, requested_at timestamptz not null default clock_timestamp(),
  status text not null default 'طلب' check (status in ('طلب','انتظار','مؤكد','جاهز للاستلام','مستلم','ملغى')),
  by_officer text, confirmed_by text, confirmed_at timestamptz, delivered_at timestamptz,
  cancel_reason text, cancelled_at timestamptz, notes text);
create index if not exists dvb_req_item on activities.dvb_requests(item_id, requested_at);
create index if not exists dvb_req_person on activities.dvb_requests(person_id);

create table if not exists activities.dvb_limits(person_id uuid primary key references core.persons(id), max_devices int not null check (max_devices between 1 and 20),
  reason text, set_by text, set_at timestamptz default now());
create table if not exists activities.dvb_contacts(id uuid primary key default gen_random_uuid(), person_id uuid not null references core.persons(id),
  offer_id uuid references activities.dvb_offers(id), outcome text not null, note text, by_user text, at timestamptz default now());
alter table activities.dvb_types enable row level security; alter table activities.dvb_offers enable row level security;
alter table activities.dvb_items enable row level security; alter table activities.dvb_requests enable row level security;
alter table activities.dvb_limits enable row level security; alter table activities.dvb_contacts enable row level security;

-- القسط: المقدم قسط من ضمن العدد ⇒ باقي الأقساط = (الإجمالي − المقدم) ÷ (الشهور − 1)
create or replace function activities.dvb_plans(p_total numeric, p_plans jsonb) returns jsonb language sql immutable as $$
  select coalesce(jsonb_agg(jsonb_build_object('months', m, 'down', d,
     'inst', case when m <= 1 then 0 else round((p_total - d) / (m - 1), 2) end) order by m), '[]')
  from (select (x->>'months')::int m, coalesce(nullif(x->>'down','')::numeric, round(p_total / greatest((x->>'months')::int,1), 2)) d
        from jsonb_array_elements(coalesce(p_plans,'[]')) x where (x->>'months')::int >= 1) t $$;

create or replace function activities.dvb_limit(p uuid) returns int language sql stable as $$
  select coalesce((select max_devices from activities.dvb_limits where person_id = p), 2) $$;

-- أولوية: عضو كان على قائمة الانتظار/أُلغي طلبه في عرض سابق انتهى حجزه، ولم يستلم أي جهاز بعدها
create or replace function activities.dvb_priority(p uuid, p_offer uuid default null) returns boolean language sql stable as $$
  select exists(select 1 from activities.dvb_requests r join activities.dvb_offers o on o.id = r.offer_id
     where r.person_id = p and o.status in ('مرحلة التأكيد','منتهٍ') and (p_offer is null or r.offer_id <> p_offer)
       and (r.status = 'انتظار' or (r.status = 'ملغى' and r.by_officer is not null and r.cancel_reason like 'نفاد%'))
       and not exists(select 1 from activities.dvb_requests z where z.person_id = p and z.status = 'مستلم' and z.requested_at > r.requested_at)) $$;

create or replace function activities.dvb_active(p_item uuid) returns int language sql stable as $$
  select count(*)::int from activities.dvb_requests where item_id = p_item and status in ('طلب','مؤكد','جاهز للاستلام','مستلم') $$;

-- تصعيد أول منتظر (بالترتيب الزمني) عند تحرر مكان
create or replace function activities.dvb_escalate(p_item uuid) returns void language plpgsql set search_path = core, public, pg_temp as $$
declare r record; q int;
begin
  select quantity into q from activities.dvb_items where id = p_item;
  while activities.dvb_active(p_item) < q loop
    select * into r from activities.dvb_requests where item_id = p_item and status = 'انتظار' order by requested_at limit 1 for update skip locked;
    exit when not found;
    update activities.dvb_requests set status = 'طلب' where id = r.id;
    perform core.notify(r.person_id, 'devices', 'تم تصعيد طلبك 🎉', 'أصبح طلبك ضمن المتاح للحجز وسيتواصل معك مسئول الحجز للتأكيد.', '#/devices');
  end loop;
end $$;

create or replace function api.dvb_req_json(p_id uuid, p_staff boolean) returns jsonb language sql stable set search_path = core, public, pg_temp as $$
  select jsonb_build_object('id', r.id, 'req_no', r.req_no, 'offer_id', r.offer_id, 'item_id', r.item_id, 'months', r.months,
    'requested_at', r.requested_at, 'status', r.status, 'confirmed_at', r.confirmed_at, 'delivered_at', r.delivered_at, 'cancel_reason', r.cancel_reason,
    'rank', (select count(*) from activities.dvb_requests z where z.item_id = r.item_id and z.status <> 'ملغى' and z.requested_at <= r.requested_at),
    'wait_pos', case when r.status = 'انتظار' then (select count(*) from activities.dvb_requests z where z.item_id = r.item_id and z.status = 'انتظار' and z.requested_at <= r.requested_at) end,
    'item', (select jsonb_build_object('product', i.product, 'brand', i.brand, 'model', i.model, 'capacity', i.capacity, 'type_code', i.type_code, 'total_price', i.total_price,
              'plan', (select x from jsonb_array_elements(activities.dvb_plans(i.total_price, i.plans)) x where (x->>'months')::int = r.months limit 1)) from activities.dvb_items i where i.id = r.item_id))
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
    if n >= activities.dvb_limit(v_person) then return api.err('وصلت للحد الأقصى المسموح (' || activities.dvb_limit(v_person) || ' جهاز).'); end if;
    if exists(select 1 from activities.dvb_requests where item_id = v_item.id and person_id = v_person and status <> 'ملغى') and coalesce((p->>'again')::boolean,false) is false
       then return api.err('لديك طلب على نفس الجهاز بالفعل.'); end if;
    v_st := case when activities.dvb_active(v_item.id) < v_item.quantity then 'طلب' else 'انتظار' end;
    insert into activities.dvb_requests(req_no, offer_id, item_id, person_id, months, status, by_officer, notes)
    values (core.next_doc_no('DVBREQ','DVB', extract(year from current_date)::int), v_offer.id, v_item.id, v_person, (p->>'months')::int, v_st,
            case when v_person <> pid then a end, api.t(p,'notes')) returning id into v_id;
    if v_person <> pid then perform core.notify(v_person, 'devices', 'تم تسجيل حجز جهاز لك', v_item.product || ' — سجّله لك مسئول الحجز.', '#/devices'); end if;
    return api.ok(jsonb_build_object('request', api.dvb_req_json(v_id, false)));

  elsif p_action = 'DVB_CANCEL_MY' then
    select * into rq from activities.dvb_requests where id = (p->>'id')::uuid and person_id = pid and status in ('طلب','انتظار','مؤكد') for update;
    if not found then return api.err('لا يمكن إلغاء الطلب في حالته الحالية.'); end if;
    update activities.dvb_requests set status = 'ملغى', cancel_reason = 'اعتذار العضو', cancelled_at = now() where id = rq.id;
    perform activities.dvb_escalate(rq.item_id);
    return api.ok();
  end if;

  -- ───── المسئولون والإدارة ─────
  if not staff then return api.err('غير مسموح.'); end if;

  if p_action = 'DVB_ADMIN' then
    return api.ok(jsonb_build_object('isAdmin', core.can(uid,'devices.admin'), 'items', coalesce((select jsonb_agg(to_jsonb(o) || jsonb_build_object(
      'items', coalesce((select jsonb_agg(to_jsonb(i) || jsonb_build_object('plansCalc', activities.dvb_plans(i.total_price, i.plans),
          'active', activities.dvb_active(i.id),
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
      update activities.dvb_items set type_code = coalesce(api.t(r,'type_code'), type_code), product = api.t(r,'product'), brand = api.t(r,'brand'), model = api.t(r,'model'),
        capacity = api.t(r,'capacity'), specs = coalesce(r->'specs', specs), image_url = api.t(r,'image_url'), total_price = (r->>'total_price')::numeric,
        plans = r->'plans', quantity = coalesce(nullif(r->>'quantity','')::int, quantity), notes = api.t(r,'notes'),
        active = coalesce((r->>'active')::boolean, active) where id = v_id;
      perform activities.dvb_escalate(v_id);  -- زيادة الكمية ⇒ تصعيد المنتظرين
    end if;
    return api.ok(jsonb_build_object('id', v_id));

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
    if v_st = 'مؤكد' and rq.status <> 'طلب' then return api.err('يُؤكَّد الطلب المتاح فقط.');
    elsif v_st = 'جاهز للاستلام' and rq.status <> 'مؤكد' then return api.err('أكّد الطلب أولاً.');
    elsif v_st = 'مستلم' and rq.status not in ('مؤكد','جاهز للاستلام') then return api.err('أكّد الطلب أولاً.');
    elsif v_st = 'ملغى' and (rq.status in ('مستلم','ملغى') or api.t(p,'reason') is null) then return api.err('سبب الإلغاء مطلوب.');
    elsif v_st not in ('مؤكد','جاهز للاستلام','مستلم','ملغى') then return api.err('إجراء غير معروف.'); end if;
    update activities.dvb_requests set status = v_st,
      confirmed_by = case when v_st = 'مؤكد' then a else confirmed_by end, confirmed_at = case when v_st = 'مؤكد' then now() else confirmed_at end,
      delivered_at = case when v_st = 'مستلم' then now() else delivered_at end,
      cancel_reason = case when v_st = 'ملغى' then api.t(p,'reason') else cancel_reason end, cancelled_at = case when v_st = 'ملغى' then now() else cancelled_at end,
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

select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$    elsif p_action like 'DEV\_%' then return api.handle_devices(p_action, p, uid, (s->>'pid')::uuid);$a$,
  $b$    elsif p_action like 'DEV\_%' then return api.handle_devices(p_action, p, uid, (s->>'pid')::uuid);
    elsif p_action like 'DVB\_%' then return api.handle_dvb(p_action, p, uid, (s->>'pid')::uuid);$b$);

revoke all on all functions in schema api from public, anon, authenticated;

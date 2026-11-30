-- حسابات الفئات غير الموظفة (معاش/استقالة غير مسجّل · شركات التعهيد · زائر) — منفصلة تماماً عن سجل الأعضاء core.persons.
-- تدخل بـ«رقم العضوية» G-YYYY-NNNNN + آخر 4 أرقام من القومي أو الموبايل (نفس نمط الكتب ورعايتي)، وترى الفعاليات فقط.
create table if not exists core.guests (
  id uuid primary key default gen_random_uuid(),
  member_no text unique not null,
  category text not null check (category in ('retiree','outsource','guest')),
  full_name text not null, national_id text not null unique check (national_id ~ '^\d{14}$'),
  phone text not null check (phone ~ '^01\d{9}$'), org text,
  active boolean not null default true, created_at timestamptz not null default now(), last_login timestamptz);
alter table core.users add column if not exists guest_id uuid unique references core.guests(id);
alter table core.users drop constraint if exists users_check;
alter table core.users add constraint users_check check (person_id is not null or username is not null or guest_id is not null);

create table if not exists activities.guest_requests (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references activities.activities(id) on delete cascade,
  guest_id uuid not null references core.guests(id),
  companions int not null default 0 check (companions between 0 and 10),
  notes text, status text not null default 'جديد' check (status in ('جديد','مقبول','مرفوض','ملغى')),
  decided_by text, created_at timestamptz not null default now(), unique (activity_id, guest_id));
alter table core.guests enable row level security;
alter table activities.guest_requests enable row level security;

create or replace function api.guest_public(p_action text, p jsonb) returns jsonb
language plpgsql security definer set search_path = api, core, public as $f$
declare cat text := p->>'category'; nm text := btrim(regexp_replace(coalesce(p->>'name',''), '\s+', ' ', 'g'));
  nid text := regexp_replace(coalesce(p->>'nationalId',''), '\D', '', 'g'); ph text := regexp_replace(coalesce(p->>'mobile',''), '\D', '', 'g');
  g core.guests; u core.users; no text; sec text := regexp_replace(coalesce(p->>'secret',''), '\D', '', 'g');
begin
  if p_action = 'GUEST_REGISTER' then
    if cat not in ('retiree','outsource','guest') then return api.err('اختر الفئة.'); end if;
    if array_length(string_to_array(nm, ' '), 1) < 3 then return api.err('اكتب الاسم ثلاثياً على الأقل.'); end if;
    if nid !~ '^\d{14}$' then return api.err('الرقم القومي 14 رقماً.'); end if;
    if ph !~ '^01\d{9}$' then return api.err('رقم الموبايل 11 رقماً يبدأ بـ 01.'); end if;
    if cat in ('retiree','outsource') and nullif(btrim(p->>'org'),'') is null then return api.err('اكتب جهة العمل / الشركة.'); end if;
    if exists (select 1 from core.persons where national_id = nid and job_id is not null) then
      return api.err('أنت مسجّل بسجل الأعضاء — ادخل من «موظفو المصرية للاتصالات» برقمك الوظيفي.'); end if;
    select * into g from core.guests where national_id = nid;
    if g.id is not null then return api.ok(jsonb_build_object('exists', true, 'memberNo', g.member_no, 'message', 'لديك حساب بالفعل — رقم عضويتك ' || g.member_no)); end if;
    no := 'G-' || to_char(now(),'YYYY') || '-' || lpad((select count(*) + 1 from core.guests)::text, 5, '0');
    insert into core.guests(member_no, category, full_name, national_id, phone, org) values (no, cat, nm, nid, ph, nullif(btrim(p->>'org'),'')) returning * into g;
    return api.ok(jsonb_build_object('memberNo', g.member_no, 'name', g.full_name));
  elsif p_action = 'LOGIN_GUEST' then
    select * into g from core.guests where member_no = upper(btrim(p->>'memberNo'));
    if g.id is null or not ((length(sec) = 4 and right(g.national_id, 4) = sec) or (length(sec) = 11 and g.phone = sec)) then
      return api.err('البيانات غير مطابقة. تأكد من رقم العضوية وآخر 4 أرقام من القومي أو الموبايل.'); end if;
    if not g.active then return api.err('الحساب موقوف. تواصل مع اللجنة.'); end if;
    insert into core.users(guest_id, must_change) values (g.id, false)
      on conflict (guest_id) do update set last_login = now() returning * into u;
    update core.guests set last_login = now() where id = g.id;
    return api.ok(jsonb_build_object('session', jsonb_build_object('uid', u.id, 'gid', g.id, 'kind', 'guest'), 'name', g.full_name, 'perms', '[]'::jsonb));
  end if;
  return api.err('إجراء غير معروف.');
exception when unique_violation then return api.err('تعذّر التسجيل، حاول مرة أخرى.');
end $f$;

-- إجراءات الجلسة: الضيف يرى الفعاليات ويطلب الاشتراك · الإدارة تراجع الطلبات وحسابات الضيوف
create or replace function api.handle_guests(p_action text, p jsonb, uid uuid, gid uuid) returns jsonb
language plpgsql security definer set search_path = api, core, activities, public as $f$
declare g core.guests;
begin
  if p_action like 'GST\_ADM\_%' then
    if not core.can(uid, 'activities.manage') then return api.err('غير مسموح.'); end if;
    if p_action = 'GST_ADM_LIST' then
      return api.ok(jsonb_build_object(
        'requests', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'status', r.status, 'companions', r.companions, 'notes', r.notes, 'created_at', r.created_at,
            'activity', a.title, 'start_date', a.start_date, 'member_no', g2.member_no, 'name', g2.full_name, 'phone', g2.phone, 'category', g2.category, 'org', g2.org)
            order by a.start_date, g2.member_no) from activities.guest_requests r join activities.activities a on a.id = r.activity_id join core.guests g2 on g2.id = r.guest_id), '[]'),
        'guests', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'member_no', member_no, 'category', category, 'name', full_name, 'phone', phone, 'org', org, 'active', active, 'created_at', created_at, 'last_login', last_login)
            order by member_no) from core.guests), '[]')));
    elsif p_action = 'GST_ADM_DECIDE' then
      update activities.guest_requests set status = p->>'status', decided_by = uid::text where id = (p->>'id')::uuid and p->>'status' in ('مقبول','مرفوض');
      return api.ok('{}');
    elsif p_action = 'GST_ADM_TOGGLE' then
      update core.guests set active = not active where id = (p->>'id')::uuid; return api.ok('{}');
    end if;
    return api.err('إجراء غير معروف.');
  end if;

  select * into g from core.guests where id = gid and active;
  if g.id is null then return api.err('هذه الخدمة لحسابات الفعاليات فقط.'); end if;
  if p_action = 'GST_ME' then
    return api.ok(jsonb_build_object('guest', jsonb_build_object('member_no', g.member_no, 'name', g.full_name, 'category', g.category, 'org', g.org, 'phone', g.phone)));
  elsif p_action = 'GST_EVENTS' then
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'kind', a.kind, 'title', a.title, 'location', a.location,
        'description', a.description, 'start_date', a.start_date, 'end_date', a.end_date, 'booking_close', a.booking_close, 'status', a.status,
        'seatsLeft', greatest(a.capacity - activities.seats_used(a.id), 0),
        'price', (select min(full_price) from activities.price_categories where activity_id = a.id),
        'myStatus', (select status from activities.guest_requests where activity_id = a.id and guest_id = g.id)) order by a.start_date)
      from activities.activities a where a.status = 'الحجز مفتوح' and a.start_date >= current_date), '[]')));
  elsif p_action = 'GST_REQUEST' then
    if not exists (select 1 from activities.activities where id = (p->>'activityId')::uuid and status = 'الحجز مفتوح' and start_date >= current_date) then
      return api.err('الفعالية غير متاحة للحجز.'); end if;
    insert into activities.guest_requests(activity_id, guest_id, companions, notes)
      values ((p->>'activityId')::uuid, g.id, coalesce(nullif(p->>'companions','')::int, 0), nullif(p->>'notes',''))
      on conflict (activity_id, guest_id) do update set status = 'جديد', companions = excluded.companions, notes = excluded.notes
        where activities.guest_requests.status = 'ملغى';
    return api.ok('{}');
  elsif p_action = 'GST_CANCEL' then
    update activities.guest_requests set status = 'ملغى' where activity_id = (p->>'activityId')::uuid and guest_id = g.id and status = 'جديد';
    return api.ok('{}');
  end if;
  return api.err('إجراء غير معروف.');
end $f$;

select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$if p_action = 'VERIFY_CARD' then return api.verify_card(p); end if;$a$,
  $b$if p_action = 'VERIFY_CARD' then return api.verify_card(p); end if;
  if p_action in ('GUEST_REGISTER','LOGIN_GUEST') then return api.guest_public(p_action, p); end if;$b$);
select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$or p_action like 'ELEC\_%' then$a$, $b$or p_action like 'ELEC\_%' or p_action like 'GST\_%' then$b$);
select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$elsif p_action like 'ELEC\_%' then$a$,
  $b$elsif p_action like 'GST\_%' then return api.handle_guests(p_action, p, uid, (s->>'gid')::uuid);
    elsif p_action like 'ELEC\_%' then$b$);

revoke all on all functions in schema api from public, anon, authenticated;

-- المرحلة 87: تطوير إدارة الأنشطة والرحلات والحفلات
-- 1) اختيار مشرفي النشاط من مجلس الإدارة (مشرف أو أكثر) عبر ACT_SUPERVISORS_SET + إرجاع boardMembers في ACT_GET
-- 2) تحسين البحث عن الأعضاء برقم العضو (جزئي أو كامل) وبأي جزء من الاسم مع تطبيع الحروف العربية
-- 3) تسجيل المبالغ المحصّلة مباشرة من الأعضاء (direct_paid) بكشف النشاط فقط — بدون أي أثر على حركة الصندوق أو الاشتراكات أو الإيرادات
-- 4) إضافة بيانات اختيارية للمرافقين (الرقم القومي ورقم الموبايل) وإضافة/حذف مرافقين على الكشف أو الحجز
-- 5) إضافة مدعوين للحفل وصفاتهم الوظيفية (activities.invitees) بدون تحمل مالي أو ميزة

-- ── 1) تعديلات الجداول ──
alter table activities.bookings
  add column if not exists direct_paid numeric(10,2) not null default 0 check (direct_paid >= 0);

alter table activities.booking_people
  add column if not exists national_id text,
  add column if not exists phone text;

create table if not exists activities.invitees (
  id           uuid primary key default gen_random_uuid(),
  activity_id  uuid not null references activities.activities(id) on delete cascade,
  full_name    text not null,
  job_title    text not null,
  organization text,
  phone        text,
  notes        text,
  created_by   text,
  created_at   timestamptz not null default now()
);
create index if not exists invitees_activity_idx on activities.invitees (activity_id);
alter table activities.invitees enable row level security;
revoke all on activities.invitees from public, anon, authenticated;
drop trigger if exists invitees_audit on activities.invitees;
create trigger invitees_audit after insert or update or delete on activities.invitees
  for each row execute function audit.track();

-- ── 2) تطبيع النص العربي للبحث بأي جزء من الاسم ──
create or replace function core.norm_ar(t text) returns text
language sql immutable set search_path to 'core','public','extensions','pg_temp' as $$
  select translate(lower(coalesce(t, '')), 'أإآةىئؤ', 'اااهييو')
$$;

-- تحسين SEARCH_PERSONS لدعم البحث بأي جزء من رقم العضو وأي أجزاء من الاسم
select core.patch_function_re('api.handle_core(text,jsonb,jsonb)'::regprocedure,
  $re$(?i)where\s+api\.t\(p,\s*'q'\)\s+is\s+null\s+or\s+job_id\s*=\s*api\.t\(p,\s*'q'\)\s+or\s+full_name\s+ilike\s+'%'\s*\|\|\s*api\.t\(p,\s*'q'\)\s*\|\|\s*'%'\s+or\s+phone\s*=\s*api\.t\(p,\s*'q'\)\s+or\s+national_id\s*=\s*api\.t\(p,\s*'q'\)$re$,
  $rep$where api.t(p,'q') is null
         or job_id ilike '%' || api.t(p,'q') || '%'
         or coalesce((select bool_and(core.norm_ar(full_name) like '%' || core.norm_ar(tok) || '%')
                      from unnest(regexp_split_to_array(btrim(api.t(p,'q')), '[[:space:]]+')) tok where tok <> ''), false)
         or phone = api.t(p,'q')
         or national_id = api.t(p,'q')$rep$);

-- ── 3) تحديث المقاعد والملخص وبيانات النشاط ──
create or replace function activities.seats_used(p_act uuid) returns integer
language sql stable set search_path to 'core','public','extensions','pg_temp' as $$
  select (select coalesce(count(*), 0)::int
          from activities.booking_people bp join activities.bookings b on b.id = bp.booking_id
          where b.activity_id = p_act and b.status in ('بانتظار السداد','مؤكد','منتهٍ') and bp.takes_seat)
       + (select coalesce(sum(1 + companions), 0)::int
          from activities.guest_requests where activity_id = p_act and status in ('مقبول','مؤكد'))
       + (select coalesce(count(*), 0)::int
          from activities.invitees where activity_id = p_act)
$$;

-- collected يبقى للتحصيل الرسمي بالخزينة فقط؛ direct_collected للتحصيل المباشر خارج الصندوق (بلا أثر مالي)
create or replace function activities.summary(p_act uuid) returns jsonb
language sql stable set search_path to 'core','public','extensions','pg_temp' as $$
  select jsonb_build_object(
    'seats', a.capacity,
    'used', activities.seats_used(a.id),
    'confirmed', (select count(*) from activities.bookings where activity_id = a.id and status in ('مؤكد','منتهٍ')),
    'pending', (select count(*) from activities.bookings where activity_id = a.id and status = 'بانتظار السداد'),
    'waitlist', (select count(*) from activities.bookings where activity_id = a.id and status = 'قائمة انتظار'),
    'cancelled', (select count(*) from activities.bookings where activity_id = a.id and status = 'ملغى'),
    'invitees', (select count(*) from activities.invitees where activity_id = a.id),
    'collected', (select coalesce(sum(case when kind = 'سداد' then amount else -amount end),0)
                  from activities.payments p join activities.bookings b on b.id = p.booking_id where b.activity_id = a.id),
    'direct_collected', (select coalesce(sum(direct_paid),0)
                         from activities.bookings where activity_id = a.id and status <> 'ملغى'),
    'subsidy', (select coalesce(sum(subsidy),0) from activities.bookings where activity_id = a.id and status in ('مؤكد','منتهٍ')),
    'expenses', (select coalesce(sum(l.debit - l.credit),0) from finance.lines l join finance.accounts ac on ac.code = l.account
                 where l.cost_center = a.code and ac.type = 'مصروفات'),
    'revenue', (select coalesce(sum(l.credit - l.debit),0) from finance.lines l join finance.accounts ac on ac.code = l.account
                where l.cost_center = a.code and ac.type = 'إيرادات'))
  from activities.activities a where a.id = p_act
$$;

create or replace function api.activity_json(p_act uuid, p_person uuid) returns jsonb
language sql stable set search_path to 'core','public','extensions','pg_temp' as $$
  with a_row as (select * from activities.activities where id = p_act),
  brd as (
    select b.person_id, pe.full_name, pe.job_id, b.role,
           case b.role when 'رئيس المجلس' then 1 when 'نائب الرئيس' then 2 when 'الأمين العام' then 3 when 'أمين الصندوق' then 4 else 5 end as ord
    from a_row a
    join governance.board_at(coalesce(a.start_date, current_date)) b on true
    join core.persons pe on pe.id = b.person_id
  ),
  brd_fallback as (
    select bs.person_id, pe.full_name, pe.job_id, bs.role,
           case bs.role when 'رئيس المجلس' then 1 when 'نائب الرئيس' then 2 when 'الأمين العام' then 3 when 'أمين الصندوق' then 4 else 5 end as ord
    from governance.board_seats bs
    join governance.terms t on t.id = bs.term_id and t.status = 'جارية'
    join core.persons pe on pe.id = bs.person_id
    where bs.to_date is null
  )
  select to_jsonb(a) || jsonb_build_object(
    'prices', coalesce((select jsonb_agg(to_jsonb(pc) - 'activity_id' order by pc.sort) from activities.price_categories pc where pc.activity_id = a.id), '[]'),
    'seatsLeft', greatest(a.capacity - activities.seats_used(a.id), 0),
    'decision', (select jsonb_build_object('decision_no', d.decision_no, 'text', d.text) from governance.decisions d where d.id = a.decision_id),
    'supervisors', coalesce((select jsonb_agg(jsonb_build_object('person_id', s.person_id, 'full_name', pe.full_name, 'job_id', pe.job_id, 'task', s.task,
        'self_exempt_pct', s.self_exempt_pct, 'family_exempt_pct', s.family_exempt_pct))
      from activities.supervisors s join core.persons pe on pe.id = s.person_id where s.activity_id = a.id), '[]'),
    'boardMembers', coalesce(
      nullif((select jsonb_agg(jsonb_build_object('person_id', person_id, 'full_name', full_name, 'job_id', job_id, 'role', role) order by ord, full_name) from brd), '[]'::jsonb),
      coalesce((select jsonb_agg(jsonb_build_object('person_id', person_id, 'full_name', full_name, 'job_id', job_id, 'role', role) order by ord, full_name) from brd_fallback), '[]'::jsonb)
    ),
    'invitees', coalesce((select jsonb_agg(to_jsonb(iv) order by iv.created_at) from activities.invitees iv where iv.activity_id = a.id), '[]'),
    'eligible', case when p_person is not null then core.is_union_beneficiary(p_person, a.start_date) end,
    'myBooking', (select api.booking_json(b.id) from activities.bookings b where b.activity_id = a.id and b.person_id = p_person and b.status <> 'ملغى'))
  from a_row a
$$;

-- ── 4) حفظ الرقم القومي والموبايل الاختياريين للمرافق عند الحجز العادي ──
select core.patch_function_re('activities.book(uuid,jsonb,text)'::regprocedure,
  $re$(?i)insert\s+into\s+activities\.booking_people\s*\(\s*booking_id,\s*seq,\s*full_name,\s*relation,\s*family_member_id,\s*category,\s*age,\s*price,\s*full_price,\s*takes_seat\s*\)\s*values\s*\(\s*v_id,\s*i,\s*v_name,\s*v_rel,\s*fm\.id,\s*cat\.code,\s*v_age,\s*v_price,\s*([^,]+),\s*cat\.takes_seat\s*\);$re$,
  $rep$insert into activities.booking_people(booking_id, seq, full_name, relation, family_member_id, category, age, price, full_price, takes_seat, national_id, phone)
    values (v_id, i, v_name, v_rel, fm.id, cat.code, v_age, v_price, \1, cat.takes_seat, nullif(trim(f->>'national_id'), ''), nullif(trim(f->>'phone'), ''));$rep$);

-- ── 5) تسجيل كشف الأعضاء ومزاياهم (الإصدار الموسّع: بحث + تحصيل مباشر خارج الصندوق + مرافقين ببيانات اختيارية) ──
create or replace function activities.bulk_record_members_v2(
  p_act uuid,
  p jsonb,
  p_actor text
)
returns jsonb
language plpgsql
set search_path to 'core', 'public', 'extensions', 'pg_temp'
as $function$
declare
  a activities.activities;
  v_benefit_amount numeric := coalesce((nullif(p->>'amount',''))::numeric, 0);
  v_default_direct numeric := greatest(coalesce((nullif(p->>'direct_paid',''))::numeric, 0), 0);
  v_cat text;
  v_notes text := nullif(trim(p->>'notes'), '');
  v_entries jsonb := '[]'::jsonb;
  v_item jsonb;
  v_comp jsonb;
  v_p core.persons;
  v_bid uuid;
  v_jid text;
  v_dp numeric;
  v_seq int;
  v_cname text;
  v_added int := 0;
  v_comps int := 0;
  v_ben int := 0;
  v_missing text[] := '{}';
begin
  select * into a from activities.activities where id = p_act for update;
  if a.id is null then raise exception 'النشاط غير موجود' using errcode = 'check_violation'; end if;
  v_cat := coalesce(nullif(trim(p->>'category'), ''), 'دعم ' || a.kind);

  -- دمج القائمة المهيكلة (members) مع الأرقام الوظيفية الملصقة (job_ids) إن وُجدت
  if jsonb_typeof(p->'members') = 'array' then
    v_entries := p->'members';
  end if;
  if jsonb_typeof(p->'job_ids') = 'array' then
    v_entries := v_entries || coalesce((
      select jsonb_agg(jsonb_build_object('job_id', trim(x), 'direct_paid', v_default_direct))
      from jsonb_array_elements_text(p->'job_ids') x
      where trim(x) <> ''
    ), '[]'::jsonb);
  end if;

  for v_item in select * from jsonb_array_elements(v_entries) loop
    v_p := null;
    v_jid := nullif(trim(v_item->>'job_id'), '');
    if nullif(trim(v_item->>'person_id'), '') is not null then
      select * into v_p from core.persons where id = (v_item->>'person_id')::uuid;
    elsif v_jid is not null then
      select * into v_p from core.persons where job_id = v_jid;
    end if;

    if v_p.id is null then
      if v_jid is not null then v_missing := array_append(v_missing, v_jid); end if;
      continue;
    end if;

    v_dp := greatest(coalesce((nullif(v_item->>'direct_paid',''))::numeric, v_default_direct, 0), 0);

    select id into v_bid from activities.bookings
    where activity_id = p_act and person_id = v_p.id and status <> 'ملغى' limit 1;

    if v_bid is null then
      delete from activities.bookings where activity_id = p_act and person_id = v_p.id and status = 'ملغى';
      insert into activities.bookings(booking_no, activity_id, person_id, status, eligible, total, subsidy, paid, direct_paid, terms, booked_by)
      values (
        core.next_doc_no('BOOKING', 'حجز', extract(year from a.start_date)::int),
        p_act, v_p.id,
        case when a.start_date <= current_date then 'منتهٍ' else 'مؤكد' end,
        core.is_union_beneficiary(v_p.id, a.start_date),
        0, v_benefit_amount, 0, v_dp,
        jsonb_build_object('bulk', true), p_actor
      ) returning id into v_bid;

      insert into activities.booking_people(booking_id, seq, full_name, relation, category, price, full_price, takes_seat, attended)
      values (v_bid, 1, v_p.full_name, 'العضو', 'BULK', 0, v_benefit_amount, true, true);
      v_added := v_added + 1;
    else
      -- إن كان الحجز مسجلاً بالفعل وتم إدخال مبلغ محصّل مباشر، نحدّثه (خارج الصندوق تماماً)
      if v_item ? 'direct_paid' or v_dp > 0 then
        update activities.bookings set direct_paid = v_dp where id = v_bid;
      end if;
    end if;

    -- إضافة المرافقين المرفقين مع العضو (ببيانات اختيارية: الرقم القومي ورقم الموبايل)
    if jsonb_typeof(v_item->'companions') = 'array' then
      select coalesce(max(seq), 1) into v_seq from activities.booking_people where booking_id = v_bid;
      for v_comp in select * from jsonb_array_elements(v_item->'companions') loop
        v_cname := nullif(trim(v_comp->>'full_name'), '');
        if v_cname is null then continue; end if;
        v_seq := v_seq + 1;
        insert into activities.booking_people(booking_id, seq, full_name, relation, category, age, price, full_price, takes_seat, attended, national_id, phone)
        values (
          v_bid, v_seq, v_cname,
          coalesce(nullif(trim(v_comp->>'relation'), ''), 'مرافق'),
          'COMP',
          (nullif(trim(v_comp->>'age'), ''))::int,
          0, 0, true, true,
          nullif(trim(v_comp->>'national_id'), ''),
          nullif(trim(v_comp->>'phone'), '')
        );
        v_comps := v_comps + 1;
      end loop;
    end if;

    -- تسجيل الميزة للعضو إن كان المبلغ > 0 والنشاط غير معفى من تدخل الصندوق والعضو ليس مشرفاً
    if v_benefit_amount > 0 and not coalesce(a.no_fund, false)
       and not exists (select 1 from activities.supervisors sup where sup.activity_id = p_act and sup.person_id = v_p.id) then
      if benefits.record(
        v_p.id, a.start_date, 'دعم', v_cat, v_benefit_amount, 'الأنشطة',
        'ACTBULK:' || p_act || ':' || v_p.id,
        a.title || ' — ' || a.code, a.decision_id,
        v_notes
      ) is not null then
        v_ben := v_ben + 1;
      end if;
    end if;
  end loop;

  if a.status = 'مسودة' and a.start_date <= current_date then
    update activities.activities set status = 'انتهى' where id = p_act;
  end if;

  return jsonb_build_object('added', v_added, 'companions', v_comps, 'benefits', v_ben, 'missing', to_jsonb(v_missing));
end
$function$;

-- ── 6) تحديث api.handle_activities لدعم العمليات الجديدة ──
-- 6.أ) ترقية ACT_BULK_BENEFITS لاستدعاء bulk_record_members_v2
select core.patch_function_re('api.handle_activities(text,jsonb,uuid,uuid)'::regprocedure,
  $re$(?i)elsif\s+p_action\s*=\s*'ACT_BULK_BENEFITS'\s+then.*?elsif\s+p_action\s*=\s*'ACT_DELETE'\s+then$re$,
  $rep$elsif p_action = 'ACT_BULK_BENEFITS' then
    return api.ok(jsonb_build_object(
      'result', activities.bulk_record_members_v2(v_act, p, a),
      'summary', activities.summary(v_act)
    ));
  elsif p_action = 'ACT_SUPERVISORS_SET' then
    if v_act is null then return api.err('النشاط غير موجود.'); end if;
    delete from activities.supervisors
    where activity_id = v_act
      and person_id <> all(coalesce((select array_agg(x::uuid) from jsonb_array_elements_text(coalesce(p->'personIds','[]')) x where x <> ''), '{}'::uuid[]));
    insert into activities.supervisors(activity_id, person_id, task, self_exempt_pct, family_exempt_pct, decision_ref)
    select v_act, x::uuid, coalesce(api.t(p,'task'), 'مشرف نشاط'),
           coalesce((nullif(p->>'self_exempt_pct',''))::int, 100),
           coalesce((nullif(p->>'family_exempt_pct',''))::int, 0),
           api.t(p,'decision_ref')
    from jsonb_array_elements_text(coalesce(p->'personIds','[]')) x
    where x <> ''
    on conflict (activity_id, person_id) do update
      set task = excluded.task,
          self_exempt_pct = excluded.self_exempt_pct,
          family_exempt_pct = excluded.family_exempt_pct,
          decision_ref = coalesce(excluded.decision_ref, activities.supervisors.decision_ref);
    return api.ok(jsonb_build_object('activity', api.activity_json(v_act, null)));
  elsif p_action = 'ACT_DIRECT_PAID' then
    v_id := (p->>'bookingId')::uuid;
    select activity_id into v_act from activities.bookings where id = v_id;
    if v_act is null then return api.err('الحجز غير موجود.'); end if;
    update activities.bookings
    set direct_paid = greatest(coalesce((nullif(p->>'direct_paid',''))::numeric, 0), 0)
    where id = v_id;
    return api.ok(jsonb_build_object('booking', api.booking_json(v_id), 'summary', activities.summary(v_act)));
  elsif p_action = 'ACT_COMPANION_ADD' then
    v_id := (p->>'bookingId')::uuid;
    select activity_id into v_act from activities.bookings where id = v_id;
    if v_act is null then return api.err('الحجز غير موجود.'); end if;
    if api.t(p,'full_name') is null then return api.err('اسم المرافق مطلوب.'); end if;
    insert into activities.booking_people(booking_id, seq, full_name, relation, category, age, price, full_price, takes_seat, attended, national_id, phone)
    values (
      v_id,
      coalesce((select max(seq) from activities.booking_people where booking_id = v_id), 0) + 1,
      api.t(p,'full_name'),
      coalesce(api.t(p,'relation'), 'مرافق'),
      'COMP',
      (nullif(api.t(p,'age'), ''))::int,
      0, 0, true, true,
      api.t(p,'national_id'),
      api.t(p,'phone')
    );
    return api.ok(jsonb_build_object('booking', api.booking_json(v_id), 'summary', activities.summary(v_act)));
  elsif p_action = 'ACT_COMPANION_DEL' then
    v_id := (p->>'bookingId')::uuid;
    select activity_id into v_act from activities.bookings where id = v_id;
    if v_act is null then return api.err('الحجز غير موجود.'); end if;
    delete from activities.booking_people
    where booking_id = v_id and seq = (p->>'seq')::int and relation <> 'العضو';
    return api.ok(jsonb_build_object('booking', api.booking_json(v_id), 'summary', activities.summary(v_act)));
  elsif p_action = 'ACT_INVITEE_SAVE' then
    if v_act is null then return api.err('النشاط غير موجود.'); end if;
    if api.t(p,'full_name') is null or api.t(p,'job_title') is null then
      return api.err('اسم المدعو والصفة الوظيفية مطلوبان.');
    end if;
    if nullif(p->>'id','') is null then
      insert into activities.invitees(activity_id, full_name, job_title, organization, phone, notes, created_by)
      values (v_act, api.t(p,'full_name'), api.t(p,'job_title'), api.t(p,'organization'), api.t(p,'phone'), api.t(p,'notes'), a);
    else
      update activities.invitees
      set full_name = api.t(p,'full_name'), job_title = api.t(p,'job_title'),
          organization = api.t(p,'organization'), phone = api.t(p,'phone'), notes = api.t(p,'notes')
      where id = (p->>'id')::uuid and activity_id = v_act;
    end if;
    return api.ok(jsonb_build_object('activity', api.activity_json(v_act, null), 'summary', activities.summary(v_act)));
  elsif p_action = 'ACT_INVITEE_DEL' then
    if v_act is null then return api.err('النشاط غير موجود.'); end if;
    delete from activities.invitees where id = (p->>'id')::uuid and activity_id = v_act;
    return api.ok(jsonb_build_object('activity', api.activity_json(v_act, null), 'summary', activities.summary(v_act)));
  elsif p_action = 'ACT_DELETE' then$rep$);

revoke all on all functions in schema api, activities, core from public, anon, authenticated;

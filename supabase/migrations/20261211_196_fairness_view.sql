-- 196: العدالة في التوزيع: لكل متقدم لرحلة/مصيف آخر استفادة ترفيهية (رحلة/مصيف/زيارة) وآخر رحلة حضرها وآخر أي ميزة
-- (بلا البدلات) وعدد استفاداته في 3 سنوات، وترتيب مقترح: من لم يستفد أولاً ثم الأقدم استفادة ثم الأقل عدداً ثم الأسبق تقديماً.
-- قراءة فقط: لا يغيّر أي حجز؛ يساعد المسئول عند التوزيع/التصعيد من الانتظار.
create or replace function api.fairness(p jsonb, uid uuid) returns jsonb
language plpgsql stable security definer set search_path = activities, benefits, core, public, pg_temp as $$
declare v_act uuid := nullif(p->>'activityId','')::uuid; v_sea uuid := nullif(p->>'seasonId','')::uuid; v_ref date; v_title text; v_items jsonb;
begin
  if v_act is null and v_sea is null then return api.err('حدد الرحلة أو المصيف.'); end if;
  if v_act is not null then
    if not (core.can(uid,'activities.manage') or core.can(uid,'benefits.view')) then return api.err('غير مسموح.'); end if;
    select start_date, title into v_ref, v_title from activities.activities where id = v_act;
  else
    if not (core.can(uid,'summer.manage') or core.can(uid,'benefits.view')) then return api.err('غير مسموح.'); end if;
    select coalesce(apply_open::date, make_date(year, 6, 1)), title into v_ref, v_title from activities.summer_seasons where id = v_sea;
  end if;
  if v_ref is null then return api.err('غير موجود.'); end if;

  with cand as (
    select b.person_id, b.id ref_id, b.booking_no ref_no, b.status, b.created_at at_ from activities.bookings b
      where v_act is not null and b.activity_id = v_act and b.status not in ('ملغى')
    union all
    select a.person_id, a.id, a.app_no, a.status, a.submitted_at from activities.summer_applications a
      where v_sea is not null and a.season_id = v_sea and a.status not in ('ملغى','منسحب')),
  ben as (
    select l.person_id, l.benefit_date, l.category, l.amount,
           (l.category ~ '(رحل|مصيف|مصايف|زيارة|رحلة)' or l.source_module = 'الأنشطة') leisure
    from benefits.ledger l join cand c on c.person_id = l.person_id
    where l.status = 'فعّالة' and l.kind <> 'بدل' and l.benefit_date < v_ref
      and coalesce(l.source_ref, '') not like 'ACT:' || coalesce(v_act::text, '-') || '%'),
  trips as (
    select b.person_id, max(a.start_date) last_trip, count(*) filter (where a.start_date >= v_ref - interval '3 years') trips3
    from activities.bookings b join activities.activities a on a.id = b.activity_id join cand c on c.person_id = b.person_id
    where b.status in ('مؤكد','منتهٍ') and a.start_date < v_ref and a.id is distinct from v_act
      and not exists (select 1 from activities.booking_people bp where bp.booking_id = b.id and bp.relation like 'العضو%' and bp.attended = false)
    group by 1),
  agg as (
    select c.*, pc.full_name, pc.job_id, pc.workplace,
      (select max(benefit_date) from ben where ben.person_id = c.person_id and leisure) last_leisure,
      (select category from ben where ben.person_id = c.person_id and leisure order by benefit_date desc limit 1) last_leisure_cat,
      (select count(*) from ben where ben.person_id = c.person_id and leisure and benefit_date >= v_ref - interval '3 years') leisure3,
      (select max(benefit_date) from ben where ben.person_id = c.person_id) last_any,
      (select category from ben where ben.person_id = c.person_id order by benefit_date desc limit 1) last_any_cat,
      (select coalesce(sum(amount), 0) from ben where ben.person_id = c.person_id and benefit_date >= v_ref - interval '3 years') amount3,
      t.last_trip, coalesce(t.trips3, 0) trips3
    from cand c left join core.person_current pc on pc.id = c.person_id left join trips t on t.person_id = c.person_id),
  ranked as (
    select a.*, greatest(a.last_leisure, a.last_trip) last_fun,
      row_number() over (order by (greatest(a.last_leisure, a.last_trip) is not null), greatest(a.last_leisure, a.last_trip) nulls first,
                                  (a.leisure3 + a.trips3), a.at_) rk
    from agg a)
  select coalesce(jsonb_agg(jsonb_build_object('rank', rk, 'personId', person_id, 'name', full_name, 'jobId', job_id, 'workplace', workplace,
      'refNo', ref_no, 'status', status, 'at', at_, 'lastFun', last_fun, 'lastLeisure', last_leisure, 'lastLeisureCat', last_leisure_cat,
      'lastTrip', last_trip, 'fun3', leisure3 + trips3, 'lastAny', last_any, 'lastAnyCat', last_any_cat, 'amount3', amount3,
      'tier', case when last_fun is null then 'never' when last_fun < v_ref - interval '1 year' then 'old' when last_fun < v_ref - interval '3 months' then 'year' else 'recent' end)
    order by rk), '[]') into v_items from ranked;

  return api.ok(jsonb_build_object('title', v_title, 'refDate', v_ref, 'items', v_items,
    'summary', jsonb_build_object('total', jsonb_array_length(v_items),
      'never', (select count(*) from jsonb_array_elements(v_items) x where x->>'tier' = 'never'),
      'old', (select count(*) from jsonb_array_elements(v_items) x where x->>'tier' = 'old'),
      'year', (select count(*) from jsonb_array_elements(v_items) x where x->>'tier' = 'year'),
      'recent', (select count(*) from jsonb_array_elements(v_items) x where x->>'tier' = 'recent'))));
end $$;

select core.patch_function('api.handle_benefits(text,jsonb,uuid,uuid)'::regprocedure,
$a$  if p_action = 'BEN_MY' then$a$,
$a$  if p_action = 'BEN_FAIR' then return api.fairness(p, uid); end if;
  if p_action = 'BEN_MY' then$a$);

revoke all on all functions in schema api from public, anon, authenticated;

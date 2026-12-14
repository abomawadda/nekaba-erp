-- 224: «نبض المنظومة» في لوحة القيادة — REP_PULSE
-- آخر فحص لسلامة الدفاتر (finance.view)، الأنشطة المفتوحة ونسبة الإشغال (activities.manage)،
-- والمعاشات خلال 90 يوماً (profile.view). كل جزء يظهر فقط لمن يملك صلاحيته.

create or replace function api.dash_pulse(uid uuid) returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare res jsonb := '{}'::jsonb;
begin
  if core.can(uid, 'finance.view') then
    res := res || jsonb_build_object('integrity', (
      select jsonb_build_object('ok', r.ok, 'at', r.run_at, 'issues', jsonb_array_length(r.issues),
             'checks', (select coalesce(jsonb_agg(distinct x->>'check'), '[]') from jsonb_array_elements(r.issues) x))
      from finance.integrity_runs r order by r.run_at desc limit 1));
  end if;
  if core.can(uid, 'activities.manage') then
    res := res || jsonb_build_object('openActs', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'date', a.start_date, 'close', a.booking_close,
               'cap', a.capacity, 'seats', s.seats, 'wait', s.wait) order by a.start_date)
      from activities.activities a
      cross join lateral (select
          (select count(*) from activities.booking_people bp join activities.bookings b on b.id = bp.booking_id
            where b.activity_id = a.id and b.status in ('مؤكد','بانتظار السداد')) seats,
          (select count(*) from activities.bookings b where b.activity_id = a.id and b.status = 'قائمة انتظار') wait) s
      where a.status = 'الحجز مفتوح' and a.books_term is null), '[]'::jsonb));
  end if;
  if core.can(uid, 'profile.view') then
    res := res || jsonb_build_object('retire90', (
      select count(*) from core.person_current pc
      where pc.member_state in ('نشط','موقوف','إجازة بدون أجر')
        and coalesce(pc.retirement_date, core.legal_retirement_date(pc.birth_date, pc.national_id))
            between current_date and current_date + 90));
  end if;
  return res;
end $$;
revoke all on all functions in schema api from public, anon, authenticated;

select core.patch_function('api.handle_reports(text,jsonb,uuid)'::regprocedure,
  $a$  elsif p_action = 'REP_OVERVIEW' then$a$,
  $n$  elsif p_action = 'REP_PULSE' then
    return api.ok(api.dash_pulse(uid));
  elsif p_action = 'REP_OVERVIEW' then$n$);

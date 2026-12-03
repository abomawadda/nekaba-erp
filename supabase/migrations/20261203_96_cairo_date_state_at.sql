-- 1) اعتماد التوقيت المحلي المصري (Africa/Cairo) بدلاً من UTC في الوضع الحالي والمدد
create or replace function core.today_eg() returns date language sql stable as $$
  select (now() at time zone 'Africa/Cairo')::date
$$;

create or replace function core.state_at(p_person uuid, p_field text, p_date date default (now() at time zone 'Africa/Cairo')::date)
returns text language sql stable as $$
  select to_value from core.person_movements
  where person_id = p_person and field = p_field and effective_date <= p_date
  order by effective_date desc, created_at desc limit 1
$$;

create or replace view core.person_periods as
select person_id, field, to_value as value, effective_date as from_date,
  lead(effective_date) over w as to_date,
  (coalesce(lead(effective_date) over w, core.today_eg()) - effective_date) as days
from core.person_movements
window w as (partition by person_id, field order by effective_date, created_at);

-- 2) إتاحة حذف حركة مكررة أو خاطئة من «المسيرة» للمدير فقط (DELETE_MOVEMENT) بتعبير نمطي يتحمل اختلاف المسافات
do $$
begin
  if position('DELETE_MOVEMENT' in pg_get_functiondef('api.handle_core(text,jsonb,jsonb)'::regprocedure)) = 0 then
    perform core.patch_function_re(
      'api.handle_core(text,jsonb,jsonb)'::regprocedure,
      $a$(\s+)elsif\s+p_action\s*=\s*'LIST_CHANGE_REQUESTS'\s+then$a$,
      $b$\1elsif p_action = 'DELETE_MOVEMENT' then
    if not core.is_admin(uid) then return api.err('غير مسموح — يتطلب صلاحية المدير.'); end if;
    select person_id into v_id from core.person_movements where id = (p->>'id')::uuid;
    if v_id is null then return api.err('الحركة غير موجودة.'); end if;
    delete from core.person_movements where id = (p->>'id')::uuid;
    for r in select id from core.users where person_id = v_id loop perform api.sync_member_role(r.id, v_id); end loop;
    return api.ok(jsonb_build_object('profile', api.profile(v_id)));\1elsif p_action = 'LIST_CHANGE_REQUESTS' then$b$
    );
  end if;
end $$;

revoke all on all functions in schema core, api from public, anon, authenticated;

-- 1) إصلاح توقيت core.state_at ليعتمد تاريخ القاهرة (Africa/Cairo) بدلاً من UTC
--    حتى تظهر أي حركة مسجّلة بعد منتصف الليل بتوقيت مصر فوراً في البيانات الأساسية وكشف الأعضاء
create or replace function core.state_at(p_person uuid, p_field text, p_date date default (now() at time zone 'Africa/Cairo')::date)
returns text language sql stable as $$
  select to_value from core.person_movements
  where person_id = p_person and field = p_field and effective_date <= p_date
  order by effective_date desc, created_at desc limit 1
$$;

-- 2) إتاحة حذف حركة مكررة أو خاطئة من «المسيرة» للمدير فقط (DELETE_MOVEMENT)
do $$
begin
  if position('DELETE_MOVEMENT' in pg_get_functiondef('api.handle(text,jsonb,jsonb)'::regprocedure)) = 0 then
    perform core.patch_function(
      'api.handle(text,jsonb,jsonb)'::regprocedure,
      $a$  elsif p_action = 'LIST_CHANGE_REQUESTS' then$a$,
      $b$  elsif p_action = 'DELETE_MOVEMENT' then
    if not core.is_admin(uid) then return api.err('غير مسموح — يتطلب صلاحية المدير.'); end if;
    select person_id into v_id from core.person_movements where id = (p->>'id')::uuid;
    if v_id is null then return api.err('الحركة غير موجودة.'); end if;
    delete from core.person_movements where id = (p->>'id')::uuid;
    for r in select id from core.users where person_id = v_id loop perform api.sync_member_role(r.id, v_id); end loop;
    return api.ok(jsonb_build_object('profile', api.profile(v_id)));

  elsif p_action = 'LIST_CHANGE_REQUESTS' then$b$
    );
  end if;
end $$;

revoke all on all functions in schema core, api from public, anon, authenticated;

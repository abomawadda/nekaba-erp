-- 183: (1) بحث مختصر لحجز الأجهزة وسحب profile.view من مسئول الأجهزة · (2) تذكير من لم يستلم جهازه الجاهز بعد 3 أيام + مهام المسئول
--      (3) نوع الواجهة (admin/section) من نموذج الدور

-- (1) DVB_PERSON_SEARCH: الاسم/الرقم الوظيفي (أو تطابق تام للقومي/الموبايل) ⇒ بيانات تعريف فقط بلا قومي ولا هاتف ولا ميلاد
select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$  if p_action = 'DVB_TYPES' then$a$,
  $b$  if p_action = 'DVB_PERSON_SEARCH' then
    if not (staff or core.can(uid,'activities.book.proxy')) then return api.err('غير مسموح.'); end if;
    if length(btrim(coalesce(api.t(p,'q'),''))) < 2 then return api.ok(jsonb_build_object('items','[]'::jsonb)); end if;
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(sp) from (
      select id, job_id, full_name, workplace, member_state, union_org from core.person_current
      where job_id ilike '%' || api.t(p,'q') || '%'
         or coalesce((select bool_and(core.norm_ar(full_name) like '%' || core.norm_ar(tok) || '%')
                      from unnest(regexp_split_to_array(btrim(api.t(p,'q')), '[[:space:]]+')) tok where tok <> ''), false)
         or national_id = api.t(p,'q') or phone = api.t(p,'q')
      order by full_name limit 10) sp), '[]')));

  elsif p_action = 'DVB_TYPES' then$b$);

delete from core.role_permissions where role = 'DEVICES_OFFICER' and permission = 'profile.view';

-- (2) تاريخ الجاهزية والتذكير
alter table activities.dvb_requests add column if not exists ready_at timestamptz, add column if not exists reminded_at timestamptz;
update activities.dvb_requests set ready_at = coalesce(confirmed_at, now()) where status = 'جاهز للاستلام' and ready_at is null;

create or replace function activities.dvb_ready_stamp() returns trigger language plpgsql set search_path = activities, core, public, pg_temp as $$
begin
  if new.status = 'جاهز للاستلام' and old.status is distinct from new.status then new.ready_at := now(); new.reminded_at := null; end if;
  return new;
end $$;
drop trigger if exists dvb_ready_stamp on activities.dvb_requests;
create trigger dvb_ready_stamp before update of status on activities.dvb_requests for each row execute function activities.dvb_ready_stamp();

-- يُرسل للعضو تذكيراً إذا مر 3 أيام على جاهزية جهازه ولم يستلم، ويتكرر كل 3 أيام
create or replace function activities.dvb_remind_ready() returns int language plpgsql security definer set search_path = activities, core, public, pg_temp as $$
declare r record; n int := 0;
begin
  for r in select q.id, q.person_id, i.product, q.ready_at from activities.dvb_requests q join activities.dvb_items i on i.id = q.item_id
           where q.status = 'جاهز للاستلام' and q.ready_at < now() - interval '3 days'
             and (q.reminded_at is null or q.reminded_at < now() - interval '3 days') loop
    perform core.notify(r.person_id, 'devices', '⏰ جهازك جاهز ولم تستلمه بعد',
      r.product || ' — جاهز منذ ' || (current_date - r.ready_at::date) || ' يوم. برجاء الاستلام من مقر اللجنة النقابية ومعك بطاقة الرقم القومي.', '#/devices');
    update activities.dvb_requests set reminded_at = now() where id = r.id; n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function activities.dvb_remind_ready() from public, anon, authenticated;
revoke all on function activities.dvb_ready_stamp() from public, anon, authenticated;
select cron.unschedule('dvb-ready-remind') where exists (select 1 from cron.job where jobname = 'dvb-ready-remind');
select cron.schedule('dvb-ready-remind', '0 7 * * *', 'select activities.dvb_remind_ready()');   -- 9 صباحاً بتوقيت القاهرة

-- مهام مسئول الأجهزة في جرس المهام
select core.patch_function('api.staff_tasks(uuid)'::regprocedure,
  $a$    union all select jsonb_build_object('title','حجوزات أجهزة/عمرة جديدة','count',(select count(*) from activities.dev_orders where status = 'مطلوب'),'link','#/devadmin') where core.can(uid,'umrah.manage')$a$,
  $b$    union all select jsonb_build_object('title','حجوزات عمرة/حج جديدة','count',(select count(*) from activities.dev_orders where status = 'مطلوب'),'link','#/devadmin') where core.can(uid,'umrah.manage')
    union all select jsonb_build_object('title','طلبات أجهزة تنتظر اتصال التأكيد','count',(select count(*) from activities.dvb_requests q join activities.dvb_offers o on o.id = q.offer_id where q.status = 'طلب' and o.status = 'مرحلة التأكيد'),'link','#/dvbadmin') where core.can(uid,'devices.manage')
    union all select jsonb_build_object('title','أجهزة جاهزة لم تُستلم منذ 3 أيام','count',(select count(*) from activities.dvb_requests where status = 'جاهز للاستلام' and ready_at < now() - interval '3 days'),'link','#/dvbadmin','level','warn') where core.can(uid,'devices.manage')$b$);

-- ready_at يظهر في بيانات الطلب للمسئول
select core.patch_function('api.dvb_req_json(uuid,boolean)'::regprocedure,
  $a$'confirmed_at', r.confirmed_at, 'delivered_at', r.delivered_at,$a$,
  $b$'confirmed_at', r.confirmed_at, 'delivered_at', r.delivered_at, 'ready_at', r.ready_at, 'reminded_at', r.reminded_at,$b$);

-- (3) نوع الواجهة في حفظ الدور وقائمته
select core.patch_function('api.handle_system(text,jsonb,uuid)'::regprocedure,
  $a$      insert into core.roles(code, name, kind, description, mfa_required, custom)
      values (v_code, v_name, 'staff', api.t(p,'description'), coalesce((p->>'mfa')::boolean, false), true)
      on conflict (code) do update set name = excluded.name, description = excluded.description, mfa_required = excluded.mfa_required;$a$,
  $b$      insert into core.roles(code, name, kind, description, mfa_required, custom, app)
      values (v_code, v_name, 'staff', api.t(p,'description'), coalesce((p->>'mfa')::boolean, false), true, case when api.t(p,'app') = 'section' then 'section' else 'admin' end)
      on conflict (code) do update set name = excluded.name, description = excluded.description, mfa_required = excluded.mfa_required,
        app = case when p ? 'app' then excluded.app else core.roles.app end;$b$);
select core.patch_function('api.handle_system(text,jsonb,uuid)'::regprocedure,
  $a$'mfa', r.mfa_required, 'custom', r.custom,$a$,
  $b$'mfa', r.mfa_required, 'custom', r.custom, 'app', r.app,$b$);

revoke all on all functions in schema api from public, anon, authenticated;

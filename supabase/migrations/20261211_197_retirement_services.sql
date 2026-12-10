-- 197: خدمات المعاش: قبل المعاش بـ 6 شهور (قابلة للتعديل) يصل العضو إشعار بموعد معاشه والمستندات المطلوبة ومزايا ما بعد المعاش،
--      وتُفتح للإدارة «مهمة تكريم» لكل محال (مطلوب ← مُجدول ← تم / لا يلزم) مع متابعة استلام المستندات.
--      بلا DROP ولا DELETE (يُطبَّق على أجزاء 197a/197b).

-- ===== 197a: الجداول والصلاحية =====
create table if not exists core.retire_config (
  id int primary key default 1 check (id = 1),
  months int not null default 6 check (months between 1 and 24),
  docs jsonb not null default '[]',
  benefits jsonb not null default '[]',
  updated_at timestamptz not null default now(),
  updated_by uuid);
insert into core.retire_config(id, months, docs, benefits) select 1, 6,
  '["صورة بطاقة الرقم القومي سارية","صورة قرار الإحالة للمعاش عند صدوره","صورة شخصية حديثة (لكارنيه عضو المعاش)","تحديث رقم الموبايل والعنوان في ملفك على التطبيق"]'::jsonb,
  '["حسابك على التطبيق مستمر كعضو معاش وتوصلك الأخبار والإشعارات","الرحلات والأنشطة المفتوحة لأصحاب المعاش بسعر العضو","دعوتك لحفل تكريم وتسليم شهادة تقدير من النقابة"]'::jsonb
where not exists (select 1 from core.retire_config);

create table if not exists core.retire_farewells (
  person_id uuid primary key references core.persons(id),
  ret_date date not null,
  status text not null default 'مطلوب' check (status in ('مطلوب','مُجدول','تم','لا يلزم')),
  farewell_date date,
  place text,
  notes text,
  docs_done jsonb not null default '[]',
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid);
create index if not exists retire_farewells_status on core.retire_farewells(status, ret_date);
alter table core.retire_config enable row level security;
alter table core.retire_farewells enable row level security;
revoke all on core.retire_config, core.retire_farewells from public, anon, authenticated;

insert into core.permissions(code, module, name)
select 'retire.manage', 'hr', 'خدمات المعاش ومهام التكريم' where not exists (select 1 from core.permissions where code = 'retire.manage');
insert into core.role_permissions(role, permission)
select r, 'retire.manage' from unnest(array['PERSONNEL_OFFICER','HR_OFFICER','SECRETARY_GEN','BOARD_CHAIR']) r
where exists (select 1 from core.roles where code = r)
  and not exists (select 1 from core.role_permissions where role = r and permission = 'retire.manage');

-- ===== 197b: الدوال والتشغيل اليومي =====
create or replace function core.retire_date_of(p_id uuid) returns date language sql stable
set search_path = core, public, pg_temp as $$
  select coalesce(p.retirement_date, core.legal_retirement_date(p.birth_date, p.national_id)) from core.persons p where p.id = p_id
$$;

-- يومياً: كل عضو نشط باقٍ على معاشه ≤ months شهر ← مهمة تكريم + إشعار له (مرة واحدة)
create or replace function core.retire_remind() returns integer
language plpgsql security definer set search_path = core, public, pg_temp as $$
declare c core.retire_config; r record; n int := 0;
begin
  select * into c from core.retire_config where id = 1;
  for r in select x.id, x.rd from (
             select pc.id, coalesce(pc.retirement_date, core.legal_retirement_date(pc.birth_date, pc.national_id)) rd
             from core.person_current pc where pc.member_state in ('نشط','موقوف','إجازة بدون أجر')) x
           where x.rd > current_date and x.rd <= (current_date + make_interval(months => c.months))::date
             and not exists (select 1 from core.retire_farewells f where f.person_id = x.id) loop
    insert into core.retire_farewells(person_id, ret_date, notified_at) values (r.id, r.rd, now());
    perform core.notify(r.id, 'profile', '🎖️ خدمات المعاش',
      'معاشك بإذن الله يوم ' || to_char(r.rd, 'YYYY/MM/DD') || ' — جهّز المستندات المطلوبة واعرف مزاياك بعد المعاش. شكراً على مشوارك معانا 🌿', '#/myretire');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function core.retire_remind() from public, anon, authenticated;
revoke all on function core.retire_date_of(uuid) from public, anon, authenticated;

create or replace function api.retire_item(f core.retire_farewells) returns jsonb language sql stable
set search_path = core, public, pg_temp as $$
  select jsonb_build_object('personId', f.person_id, 'job_id', pc.job_id, 'full_name', pc.full_name, 'workplace', pc.workplace,
    'job_title', pc.job_title, 'gender', pc.gender, 'member_state', pc.member_state, 'phone', pc.phone,
    'ret_date', f.ret_date, 'days', f.ret_date - current_date, 'status', f.status, 'farewell_date', f.farewell_date,
    'place', f.place, 'notes', f.notes, 'docs_done', f.docs_done, 'notified_at', f.notified_at, 'updated_at', f.updated_at)
  from core.person_current pc where pc.id = f.person_id
$$;

create or replace function api.handle_retire(p_action text, p jsonb, uid uuid, pid uuid) returns jsonb
language plpgsql security definer set search_path = core, public, pg_temp as $$
declare v_manage boolean := core.can(uid, 'retire.manage'); c core.retire_config; f core.retire_farewells;
  v_rd date; v_state text; v_pid uuid; v_docs jsonb; v_ben jsonb; v_m int;
begin
  select * into c from core.retire_config where id = 1;
  if p_action = 'RET_MINE' then
    if pid is null then return api.err('الخدمة لأعضاء النقابة فقط.'); end if;
    v_rd := core.retire_date_of(pid);
    select member_state into v_state from core.person_current where id = pid;
    select * into f from core.retire_farewells where person_id = pid;
    return api.ok(jsonb_build_object('ret_date', v_rd, 'days', v_rd - current_date, 'state', v_state, 'months', c.months,
      'window', v_rd is not null and (v_state = 'معاش' or v_rd <= (current_date + make_interval(months => c.months))::date),
      'docs', c.docs, 'benefits', c.benefits, 'docs_done', coalesce(f.docs_done, '[]'),
      'farewell', case when f.person_id is not null and f.status = 'مُجدول' then jsonb_build_object('date', f.farewell_date, 'place', f.place) end,
      'canManage', v_manage));
  end if;

  if not v_manage then return api.err('غير مسموح.'); end if;

  if p_action = 'RET_LIST' then
    perform core.retire_remind();  -- لا ينتظر الـ cron: أي محال جديد يظهر فوراً
    return api.ok(jsonb_build_object('config', to_jsonb(c) - 'id' - 'updated_by',
      'items', coalesce((select jsonb_agg(api.retire_item(x) order by (x.status in ('تم','لا يلزم')), x.ret_date)
        from core.retire_farewells x where x.status in ('مطلوب','مُجدول') or x.updated_at > now() - interval '120 days'), '[]'),
      'upcoming', coalesce((select jsonb_agg(jsonb_build_object('personId', y.id, 'job_id', y.job_id, 'full_name', y.full_name, 'workplace', y.workplace, 'ret_date', y.rd) order by y.rd)
        from (select pc.id, pc.job_id, pc.full_name, pc.workplace, coalesce(pc.retirement_date, core.legal_retirement_date(pc.birth_date, pc.national_id)) rd
              from core.person_current pc where pc.member_state in ('نشط','موقوف','إجازة بدون أجر')) y
        where y.rd > (current_date + make_interval(months => c.months))::date and y.rd <= (current_date + make_interval(months => c.months + 6))::date), '[]')));

  elsif p_action = 'RET_SAVE' then
    v_pid := (p->>'personId')::uuid;
    select * into f from core.retire_farewells where person_id = v_pid for update;
    if not found then return api.err('المهمة غير موجودة.'); end if;
    if p ? 'status' and p->>'status' not in ('مطلوب','مُجدول','تم','لا يلزم') then return api.err('حالة غير صالحة.'); end if;
    if p->>'status' = 'مُجدول' and coalesce(nullif(p->>'farewell_date',''), f.farewell_date::text) is null then return api.err('حدد تاريخ التكريم.'); end if;
    if p ? 'docs_done' and jsonb_typeof(p->'docs_done') <> 'array' then return api.err('بيانات المستندات غير صالحة.'); end if;
    update core.retire_farewells set
      status = coalesce(nullif(p->>'status',''), status),
      farewell_date = case when p ? 'farewell_date' then nullif(p->>'farewell_date','')::date else farewell_date end,
      place = case when p ? 'place' then nullif(btrim(p->>'place'),'') else place end,
      notes = case when p ? 'notes' then nullif(btrim(p->>'notes'),'') else notes end,
      docs_done = case when p ? 'docs_done' then p->'docs_done' else docs_done end,
      updated_at = now(), updated_by = uid
    where person_id = v_pid returning * into f;
    if p->>'status' = 'مُجدول' and p->>'notify' = 'true' then
      perform core.notify(v_pid, 'profile', '🎖️ دعوة لحفل تكريمك',
        'يسعدنا تكريمك يوم ' || to_char(f.farewell_date, 'YYYY/MM/DD') || coalesce(' في ' || f.place, '') || '. شكراً على سنين عطائك 🌿', '#/myretire');
    end if;
    return api.ok(jsonb_build_object('item', api.retire_item(f)));

  elsif p_action = 'RET_CONFIG' then
    v_m := coalesce(nullif(p->>'months','')::int, c.months);
    if v_m not between 1 and 24 then return api.err('المدة من 1 لـ 24 شهر.'); end if;
    select coalesce(jsonb_agg(btrim(x #>> '{}')) filter (where btrim(x #>> '{}') <> ''), '[]') into v_docs from jsonb_array_elements(coalesce(p->'docs', c.docs)) x;
    select coalesce(jsonb_agg(btrim(x #>> '{}')) filter (where btrim(x #>> '{}') <> ''), '[]') into v_ben from jsonb_array_elements(coalesce(p->'benefits', c.benefits)) x;
    update core.retire_config set months = v_m, docs = v_docs, benefits = v_ben, updated_at = now(), updated_by = uid where id = 1 returning * into c;
    return api.ok(jsonb_build_object('config', to_jsonb(c) - 'id' - 'updated_by'));
  end if;
  return api.err('عملية غير معروفة: ' || p_action);
end $$;

select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
$a$or p_action like 'POLL\_%' then$a$,
$a$or p_action like 'POLL\_%' or p_action like 'RET\_%' then$a$);
select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
$a$    elsif p_action like 'POLL\_%' then$a$,
$a$    elsif p_action like 'RET\_%' then return api.handle_retire(p_action, p, uid, (s->>'pid')::uuid);
    elsif p_action like 'POLL\_%' then$a$);

select core.patch_function('api.staff_tasks(uuid)'::regprocedure,
$a$    union all select jsonb_build_object('title','منح تحتاج مراجعة مستندات'$a$,
$n$    union all select jsonb_build_object('title','🎖️ تكريم المحالين للمعاش لم يُجدول','count',(select count(*) from core.retire_farewells where status = 'مطلوب'),'link','#/retireadmin') where core.can(uid,'retire.manage')
    union all select jsonb_build_object('title','منح تحتاج مراجعة مستندات'$n$);

-- ===== 197c: التشغيل اليومي 8:30 ص القاهرة (يُطبَّق عند الدمج) =====
select cron.schedule('retire-remind', '30 6 * * *', $c$select core.retire_remind()$c$)
where not exists (select 1 from cron.job where jobname = 'retire-remind');

revoke all on all functions in schema api from public, anon, authenticated;

-- المناسبات والتهاني: أعياد الميلاد وذكرى التعيين (تلقائية)، والوفاة/الزواج/المواليد (منشورة باعتماد)، والتهنئة والمواساة
create schema if not exists social;
create table if not exists social.events(
  id bigserial primary key,
  kind text not null check (kind in ('death','wedding','birth','promo','other')),
  person_id uuid,                                -- الزميل صاحب المناسبة
  relation text,                                 -- صلة المتوفى/المناسبة بالزميل: نفسه، والده، والدته، ابنه…
  subject text,                                  -- اسم المتوفى/العروسين/المولود
  title text, body text,
  details jsonb not null default '{}',           -- مرونة: موعد الجنازة، مكان الصلاة، الدفنة، العزاء… [{k,v}]
  style text not null default 'islamic',          -- صيغة النعي: islamic / neutral
  status text not null default 'pending' check (status in ('pending','published','rejected')),
  event_date date not null default current_date,
  created_by uuid, created_at timestamptz not null default now(), approved_by uuid);
create index if not exists events_pub on social.events(status, created_at desc);
create table if not exists social.reactions(event_id bigint references social.events on delete cascade, person_id uuid, at timestamptz not null default now(), primary key (event_id, person_id));
create table if not exists social.greets(kind text not null, target uuid not null, yr int not null, from_person uuid not null, at timestamptz not null default now(), primary key (kind, target, yr, from_person));
create table if not exists social.hidden(person_id uuid primary key);   -- من لا يريد ظهور مناسباته للزملاء
insert into core.permissions(code, module, name) values ('social.manage','social','إدارة المناسبات والتهاني') on conflict do nothing;
insert into core.role_permissions(role, permission) values ('BOARD','social.manage'), ('SYS_ADMIN','social.manage') on conflict do nothing;

create or replace function social.signers() returns jsonb language sql stable as $$
  select jsonb_build_object(
    'treasurer', (select p.full_name from governance.board_seats b join core.persons p on p.id = b.person_id where b.role = 'أمين الصندوق' and b.to_date is null order by b.from_date desc limit 1),
    'chair', (select p.full_name from governance.board_seats b join core.persons p on p.id = b.person_id where b.role = 'رئيس المجلس' and b.to_date is null order by b.from_date desc limit 1))
$$;
create or replace function social.event_json(e social.events, me uuid) returns jsonb language sql stable as $$
  select jsonb_strip_nulls(jsonb_build_object('id', e.id, 'k', e.kind, 'rel', e.relation, 'sub', e.subject, 't', e.title, 'b', e.body, 'd', e.details, 'st', e.style,
    'status', e.status, 'date', e.event_date, 'at', e.created_at,
    'name', p.full_name, 'wp', core.state_at(p.id,'workplace'), 'job', core.state_at(p.id,'job_title'),
    'n', (select count(*) from social.reactions r where r.event_id = e.id), 'mine', exists (select 1 from social.reactions r where r.event_id = e.id and r.person_id = me)))
  from (select 1) x left join core.persons p on p.id = e.person_id
$$;
-- مناسبات الزملاء في يوم معيّن (الميلاد بدون عمر، والتعيين بعدد السنوات)
create or replace function social.today(d date, me uuid) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(x order by x->>'k', x->>'name'), '[]') from (
    select jsonb_build_object('k', k, 'id', p.id, 'name', p.full_name, 'wp', core.state_at(p.id,'workplace'),
      'yrs', case when k = 'anniv' then extract(year from age(d, p.hire_date))::int end,
      'n', (select count(*) from social.greets g where g.kind = k and g.target = p.id and g.yr = extract(year from d)::int),
      'mine', exists (select 1 from social.greets g where g.kind = k and g.target = p.id and g.yr = extract(year from d)::int and g.from_person = me)) x
    from core.persons p cross join lateral (values ('bday'), ('anniv')) v(k)
    where core.state_at(p.id,'member_state') = 'نشط' and p.id not in (select person_id from social.hidden)
      and ((k = 'bday' and to_char(p.birth_date,'MM-DD') = to_char(d,'MM-DD'))
        or (k = 'anniv' and to_char(p.hire_date,'MM-DD') = to_char(d,'MM-DD') and p.hire_date < d))
    limit 60) q
$$;

create or replace function api.handle_social(p_action text, p jsonb, uid uuid, pid uuid) returns jsonb
language plpgsql security definer set search_path = api, core, social, public as $f$
#variable_conflict use_column
declare mgr boolean := core.can(uid, 'social.manage') and exists (select 1 from core.users where id = uid and username is not null);
  d date := current_date; me core.persons; e social.events; cy int := extract(year from current_date)::int;
begin
  if p_action = 'SOC_HOME' then
    select * into me from core.persons where id = pid;
    return api.ok(jsonb_build_object('today', d, 'signers', social.signers(),
      'me', case when me.id is null then null else jsonb_build_object('name', me.full_name, 'job', core.state_at(me.id,'job_title'), 'wp', core.state_at(me.id,'workplace'),
        'hire', me.hire_date, 'hidden', exists (select 1 from social.hidden where person_id = me.id),
        'bday', to_char(me.birth_date,'MM-DD') = to_char(d,'MM-DD'),
        'anniv', case when to_char(me.hire_date,'MM-DD') = to_char(d,'MM-DD') and me.hire_date < d then extract(year from age(d, me.hire_date))::int end,
        'greets', (select count(*) from social.greets where target = me.id and yr = cy)) end,
      'mates', social.today(d, pid),
      'feed', coalesce((select jsonb_agg(social.event_json(x, pid) order by x.created_at desc) from (select * from social.events where status = 'published' order by created_at desc limit coalesce((p->>'limit')::int, 8)) x), '[]'),
      'mgr', mgr,
      'pending', case when mgr then (select count(*) from social.events where status = 'pending') end));
  elsif p_action = 'SOC_GREET' then
    if pid is null then return api.err('متاح للأعضاء.'); end if;
    if (p->>'target')::uuid = pid then return api.err('لا يمكنك تهنئة نفسك 🙂'); end if;
    insert into social.greets(kind, target, yr, from_person) values (p->>'kind', (p->>'target')::uuid, cy, pid) on conflict do nothing;
    return api.ok(jsonb_build_object('n', (select count(*) from social.greets where kind = p->>'kind' and target = (p->>'target')::uuid and yr = cy)));
  elsif p_action = 'SOC_REACT' then
    if pid is null then return api.err('متاح للأعضاء.'); end if;
    insert into social.reactions(event_id, person_id) values ((p->>'id')::bigint, pid) on conflict do nothing;
    return api.ok(jsonb_build_object('n', (select count(*) from social.reactions where event_id = (p->>'id')::bigint)));
  elsif p_action = 'SOC_HIDE' then
    if coalesce((p->>'hide')::boolean, true) then insert into social.hidden values (pid) on conflict do nothing; else delete from social.hidden where person_id = pid; end if;
    return api.ok();
  elsif p_action = 'SOC_MY_GREETS' then
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object('k', g.kind, 'name', p2.full_name, 'wp', core.state_at(p2.id,'workplace'), 'at', g.at) order by g.at desc)
      from social.greets g join core.persons p2 on p2.id = g.from_person where g.target = pid and g.yr = cy), '[]')));
  elsif p_action = 'SOC_FEED' then
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(social.event_json(x, pid) order by x.created_at desc)
      from (select * from social.events where status = 'published' or (mgr and status = 'pending') or (created_by = uid and status = 'pending') order by status = 'pending' desc, created_at desc limit 100) x), '[]'), 'mgr', mgr, 'signers', social.signers()));
  elsif p_action = 'SOC_SAVE' then   -- العضو يطلب النشر (يُراجع)، والإدارة تنشر مباشرة
    if (p->>'kind') not in ('death','wedding','birth','promo','other') then return api.err('اختر نوع المناسبة.'); end if;
    if (p->>'id') is not null then
      if not mgr then return api.err('غير مسموح.'); end if;
      select * into e from social.events where id = (p->>'id')::bigint;
    else
      insert into social.events(kind, created_by, status) values (p->>'kind', uid, case when mgr then 'published' else 'pending' end) returning * into e;
    end if;
    update social.events set kind = p->>'kind', person_id = coalesce(nullif(p->>'person','')::uuid, case when not mgr then pid end, person_id),
      relation = nullif(btrim(p->>'relation'),''), subject = nullif(btrim(p->>'subject'),''), title = nullif(btrim(p->>'title'),''), body = nullif(btrim(p->>'body'),''),
      details = coalesce(p->'details', '[]'), style = coalesce(nullif(p->>'style',''), 'islamic'), event_date = coalesce(nullif(p->>'date','')::date, current_date)
    where id = e.id;
    return api.ok(jsonb_build_object('id', e.id, 'pending', not mgr));
  elsif p_action = 'SOC_STATUS' then
    if not mgr then return api.err('غير مسموح.'); end if;
    if p->>'status' = 'delete' then delete from social.events where id = (p->>'id')::bigint;
    else update social.events set status = p->>'status', approved_by = uid where id = (p->>'id')::bigint; end if;
    return api.ok();
  elsif p_action = 'SOC_FIND' then   -- بحث عن زميل لربط المناسبة به
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', full_name, 'job', job_id, 'wp', core.state_at(id,'workplace')))
      from (select * from core.persons where full_name ilike '%' || btrim(p->>'q') || '%' or job_id = btrim(p->>'q') limit 12) x), '[]')));
  end if;
  return api.err('إجراء غير معروف.');
end $f$;

select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$or p_action like 'PROMO\_%' then$a$, $b$or p_action like 'PROMO\_%' or p_action like 'SOC\_%' then$b$);
select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$    elsif p_action like 'PROMO\_%' then$a$,
  $b$    elsif p_action like 'SOC\_%' then return api.handle_social(p_action, p, uid, (s->>'pid')::uuid);
    elsif p_action like 'PROMO\_%' then$b$);
revoke all on schema social from public, anon, authenticated;
revoke all on all functions in schema social from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;

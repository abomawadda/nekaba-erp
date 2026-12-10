-- 194: استطلاعات رأي الأعضاء: المجلس (polls.manage) ينشئ استطلاعاً (اختيار واحد أو متعدد) بمدة، يُنشر بإشعار للجميع،
-- العضو يصوّت مرة واحدة (الصوت نهائي)، والنتائج بالنسب للمجلس دائماً وللعضو بعد تصويته أو بعد الإقفال حسب الإعداد.
-- التصويت سري: لا يُعرض من صوّت لأي خيار (الإحصاء فقط + المشاركة حسب جهة العمل للمجلس).
-- بلا أوامر حذف (طُبّقت كأجزاء 194a/b/c): الخيارات القديمة تُخفى (active=false) والإلغاء حالة «ملغى».
create table if not exists core.polls (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 3 and 200),
  description text,
  multi boolean not null default false,
  results_mode text not null default 'after_vote' check (results_mode in ('after_vote','after_close')),
  open_at timestamptz,
  close_at timestamptz,
  status text not null default 'مسودة' check (status in ('مسودة','منشور','مقفول','ملغى')),
  published_at timestamptz,
  closed_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now());
create table if not exists core.poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references core.polls(id),
  label text not null check (length(btrim(label)) between 1 and 200),
  sort int not null default 0,
  active boolean not null default true);
create table if not exists core.poll_votes (
  poll_id uuid not null references core.polls(id),
  option_id uuid not null references core.poll_options(id),
  person_id uuid not null references core.persons(id),
  voted_at timestamptz not null default now(),
  primary key (poll_id, person_id, option_id));
create index if not exists poll_options_poll on core.poll_options(poll_id, sort);
alter table core.polls enable row level security;
alter table core.poll_options enable row level security;
alter table core.poll_votes enable row level security;
revoke all on core.polls, core.poll_options, core.poll_votes from public, anon, authenticated;

insert into core.permissions(code, module, name)
select 'polls.manage', 'governance', 'إدارة استطلاعات رأي الأعضاء' where not exists (select 1 from core.permissions where code = 'polls.manage');
insert into core.role_permissions(role, permission)
select r, 'polls.manage' from unnest(array['BOARD','BOARD_CHAIR','SECRETARY_GEN']) r
where exists (select 1 from core.roles where code = r)
  and not exists (select 1 from core.role_permissions where role = r and permission = 'polls.manage');

create or replace function core.poll_is_open(p core.polls) returns boolean
language sql stable as $$
  select p.status = 'منشور' and (p.open_at is null or p.open_at <= now()) and (p.close_at is null or p.close_at > now())
$$;

create or replace function api.poll_json(p_id uuid, p_pid uuid, p_manage boolean) returns jsonb
language plpgsql stable security definer set search_path = core, public, pg_temp as $$
declare v core.polls; v_mine jsonb; v_show boolean; v_voters int; v_ended boolean;
begin
  select * into v from core.polls where id = p_id; if not found then return null; end if;
  v_ended := v.status = 'مقفول' or (v.status = 'منشور' and v.close_at is not null and v.close_at <= now());
  v_mine := coalesce((select jsonb_agg(option_id) from core.poll_votes where poll_id = p_id and person_id = p_pid), '[]');
  v_show := p_manage or v_ended or (v.results_mode = 'after_vote' and jsonb_array_length(v_mine) > 0);
  v_voters := (select count(distinct person_id) from core.poll_votes where poll_id = p_id);
  return jsonb_build_object('id', v.id, 'title', v.title, 'description', v.description, 'multi', v.multi, 'resultsMode', v.results_mode,
    'openAt', v.open_at, 'closeAt', v.close_at, 'status', v.status, 'publishedAt', v.published_at, 'closedAt', v.closed_at, 'createdAt', v.created_at,
    'isOpen', core.poll_is_open(v), 'ended', v_ended, 'myVote', v_mine,
    'showResults', v_show, 'voters', case when v_show then v_voters end,
    'options', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'label', o.label,
        'votes', case when v_show then (select count(*) from core.poll_votes x where x.option_id = o.id) end,
        'pct', case when v_show and v_voters > 0 then round((select count(*) from core.poll_votes x where x.option_id = o.id) * 100.0 / v_voters, 1) end)
      order by o.sort, o.label) from core.poll_options o where o.poll_id = p_id and o.active), '[]'))
    || case when p_manage then jsonb_build_object(
         'byWorkplace', coalesce((select jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc) from (
            select coalesce(c.workplace, 'غير محدد') k, count(distinct x.person_id) n from core.poll_votes x join core.person_current c on c.id = x.person_id
            where x.poll_id = p_id group by 1 order by 2 desc limit 12) w), '[]'))
       else '{}'::jsonb end;
end $$;

create or replace function api.handle_polls(p_action text, p jsonb, uid uuid, pid uuid) returns jsonb
language plpgsql security definer set search_path = core, public, pg_temp as $$
declare v_manage boolean := core.can(uid, 'polls.manage'); v core.polls; v_id uuid; o jsonb; i int := 0; v_opts uuid[]; v_elig int;
begin
  if p_action = 'POLL_LIST' then
    v_elig := case when v_manage then (select count(*) from core.persons x where core.is_union_beneficiary(x.id, current_date)) end;
    return api.ok(jsonb_build_object('canManage', v_manage, 'eligible', v_elig,
      'items', coalesce((select jsonb_agg(api.poll_json(x.id, pid, v_manage) order by (x.status = 'مسودة') desc, coalesce(x.published_at, x.created_at) desc)
        from core.polls x
        where x.status <> 'ملغى' and (v_manage or (x.status <> 'مسودة' and (x.open_at is null or x.open_at <= now())
                           and coalesce(x.closed_at, x.close_at, now()) > now() - interval '90 days'))), '[]')));

  elsif p_action = 'POLL_VOTE' then
    if pid is null then return api.err('التصويت لأعضاء النقابة فقط.'); end if;
    select * into v from core.polls where id = (p->>'id')::uuid for update;
    if not found then return api.err('الاستطلاع غير موجود.'); end if;
    if not core.poll_is_open(v) then return api.err('الاستطلاع مش مفتوح للتصويت دلوقتي.'); end if;
    if exists (select 1 from core.poll_votes where poll_id = v.id and person_id = pid) then return api.err('صوّتت قبل كده — الصوت نهائي.'); end if;
    select array_agg(distinct (x #>> '{}')::uuid) into v_opts from jsonb_array_elements(coalesce(p->'options', '[]')) x;
    if v_opts is null or cardinality(v_opts) = 0 then return api.err('اختار إجابة.'); end if;
    if not v.multi and cardinality(v_opts) > 1 then return api.err('اختيار واحد فقط في الاستطلاع ده.'); end if;
    if exists (select 1 from unnest(v_opts) z where not exists (select 1 from core.poll_options where id = z and poll_id = v.id and active)) then return api.err('اختيار غير صالح.'); end if;
    insert into core.poll_votes(poll_id, option_id, person_id) select v.id, z, pid from unnest(v_opts) z;
    return api.ok(jsonb_build_object('poll', api.poll_json(v.id, pid, v_manage)));
  end if;

  if not v_manage then return api.err('غير مسموح.'); end if;

  if p_action = 'POLL_SAVE' then
    v_id := nullif(p->>'id', '')::uuid;
    if v_id is not null then
      select * into v from core.polls where id = v_id for update;
      if not found then return api.err('الاستطلاع غير موجود.'); end if;
      if v.status in ('مقفول','ملغى') then return api.err('الاستطلاع مقفول.'); end if;
    end if;
    if coalesce(jsonb_typeof(p->'options'), '') <> 'array' or (select count(*) from jsonb_array_elements(p->'options') x where btrim(coalesce(x->>'label', x #>> '{}')) <> '') < 2 then
      return api.err('اكتب اختيارين على الأقل.');
    end if;
    if nullif(p->>'close_at', '') is not null and (p->>'close_at')::timestamptz <= coalesce(nullif(p->>'open_at', '')::timestamptz, now()) then
      return api.err('موعد الإقفال لازم يكون بعد موعد البدء.');
    end if;
    if v_id is null then
      insert into core.polls(title, description, multi, results_mode, open_at, close_at, created_by)
      values (btrim(p->>'title'), nullif(btrim(p->>'description'), ''), coalesce((p->>'multi')::boolean, false), coalesce(nullif(p->>'results_mode', ''), 'after_vote'),
              nullif(p->>'open_at', '')::timestamptz, nullif(p->>'close_at', '')::timestamptz, uid)
      returning id into v_id;
    else
      update core.polls set title = btrim(p->>'title'), description = nullif(btrim(p->>'description'), ''), multi = coalesce((p->>'multi')::boolean, false),
        results_mode = coalesce(nullif(p->>'results_mode', ''), 'after_vote'), open_at = nullif(p->>'open_at', '')::timestamptz, close_at = nullif(p->>'close_at', '')::timestamptz
      where id = v_id;
    end if;
    -- الخيارات تُستبدل فقط قبل أول صوت (القديمة تُخفى ولا تُحذف)
    if not exists (select 1 from core.poll_votes where poll_id = v_id) then
      update core.poll_options set active = false where poll_id = v_id and active;
      for o in select x from jsonb_array_elements(p->'options') x loop
        if btrim(coalesce(o->>'label', o #>> '{}')) <> '' then
          i := i + 1; insert into core.poll_options(poll_id, label, sort) values (v_id, btrim(coalesce(o->>'label', o #>> '{}')), i);
        end if;
      end loop;
    end if;
    return api.ok(jsonb_build_object('poll', api.poll_json(v_id, pid, true)));

  elsif p_action = 'POLL_PUBLISH' then
    update core.polls set status = 'منشور', published_at = now() where id = (p->>'id')::uuid and status = 'مسودة' returning * into v;
    if not found then return api.err('الاستطلاع غير موجود أو منشور من قبل.'); end if;
    perform core.notify(null, 'استطلاع', '🗳️ استطلاع رأي جديد: ' || v.title,
      coalesce(left(v.description, 140) || ' — ', '') || 'شارك برأيك' || coalesce(' قبل ' || to_char(v.close_at at time zone 'Africa/Cairo', 'YYYY/MM/DD'), ''), '#/polls');
    return api.ok(jsonb_build_object('poll', api.poll_json(v.id, pid, true)));

  elsif p_action = 'POLL_CLOSE' then
    update core.polls set status = 'مقفول', closed_at = now() where id = (p->>'id')::uuid and status = 'منشور' returning * into v;
    if not found then return api.err('الاستطلاع غير منشور.'); end if;
    return api.ok(jsonb_build_object('poll', api.poll_json(v.id, pid, true)));

  elsif p_action = 'POLL_CANCEL' then
    if exists (select 1 from core.poll_votes where poll_id = (p->>'id')::uuid) then return api.err('لا يُلغى استطلاع فيه أصوات — اقفله بدلاً من ذلك.'); end if;
    update core.polls set status = 'ملغى' where id = (p->>'id')::uuid and status in ('مسودة','منشور');
    return api.ok();
  end if;
  return api.err('عملية غير معروفة: ' || p_action);
end $$;

select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
$a$or p_action like 'SOC\_%' then$a$,
$a$or p_action like 'SOC\_%' or p_action like 'POLL\_%' then$a$);
select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
$a$    elsif p_action like 'SOC\_%' then$a$,
$a$    elsif p_action like 'POLL\_%' then return api.handle_polls(p_action, p, uid, (s->>'pid')::uuid);
    elsif p_action like 'SOC\_%' then$a$);

revoke all on function core.poll_is_open(core.polls) from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;

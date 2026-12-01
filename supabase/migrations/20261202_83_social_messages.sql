-- رسائل التهنئة والمواساة: رسالة قصيرة اختيارية مع التفاعل، فلتر تلقائي، إبلاغ، حذف من صاحب المناسبة، وإشراف الإدارة، وإشعار فوري
alter table social.greets add column if not exists msg text;
alter table social.greets add column if not exists hidden boolean not null default false;
alter table social.greets add column if not exists flagged boolean not null default false;
alter table social.reactions add column if not exists msg text;
alter table social.reactions add column if not exists hidden boolean not null default false;
alter table social.reactions add column if not exists flagged boolean not null default false;
create table if not exists social.muted(person_id uuid primary key, at timestamptz not null default now());   -- موقوف عن الكتابة
create table if not exists social.private_msgs(person_id uuid primary key);                                   -- رسائل تهنئتي خاصة بي

-- فلتر: يرفض الروابط والأرقام الطويلة والألفاظ غير اللائقة الشائعة
create or replace function social.clean(t text) returns text language plpgsql immutable as $$
declare s text := left(btrim(regexp_replace(coalesce(t,''), '\s+', ' ', 'g')), 200);
begin
  if s = '' then return null; end if;
  if s ~* '(https?://|www\.|\.com|\.net|t\.me|wa\.me)' or s ~ '[0-9٠-٩]{6,}' then raise exception 'الرسالة لا يُسمح فيها بروابط أو أرقام هواتف.'; end if;
  if s ~* '(كلب|حمار|غبي|حقير|زبال|وسخ|تافه|منحط|خول|عرص|شرموط|متناك|كس|طيز)' then raise exception 'برجاء الالتزام بآداب التهنئة.'; end if;
  return s;
end $$;

create or replace function api.handle_social_msgs(p_action text, p jsonb, uid uuid, pid uuid) returns jsonb
language plpgsql security definer set search_path = api, core, social, public as $f$
#variable_conflict use_column
declare mgr boolean := core.can(uid, 'social.manage') and exists (select 1 from core.users where id = uid and username is not null);
  cy int := extract(year from current_date)::int; m text; who text; ev social.events; tgt uuid;
begin
  if p_action in ('SOC_GREET', 'SOC_REACT') then
    if pid is null then return api.err('متاح للأعضاء.'); end if;
    if exists (select 1 from social.muted where person_id = pid) then m := null; else m := social.clean(p->>'msg'); end if;
    select full_name into who from core.persons where id = pid;
    if p_action = 'SOC_GREET' then
      tgt := (p->>'target')::uuid;
      if tgt = pid then return api.err('لا يمكنك تهنئة نفسك 🙂'); end if;
      insert into social.greets(kind, target, yr, from_person, msg) values (p->>'kind', tgt, cy, pid, m)
        on conflict (kind, target, yr, from_person) do update set msg = coalesce(excluded.msg, greets.msg);
      perform core.notify(tgt, 'تهنئة', '💐 هنّأك ' || split_part(who, ' ', 1) || ' ' || split_part(who, ' ', 2), coalesce(m, case when p->>'kind' = 'bday' then 'كل سنة وأنت طيب' else 'تهنئة بذكرى تعيينك' end), '#/occasions');
      return api.ok(jsonb_build_object('n', (select count(*) from social.greets where kind = p->>'kind' and target = tgt and yr = cy)));
    else
      select * into ev from social.events where id = (p->>'id')::bigint and status = 'published';
      if ev.id is null then return api.err('المناسبة غير متاحة.'); end if;
      insert into social.reactions(event_id, person_id, msg) values (ev.id, pid, m)
        on conflict (event_id, person_id) do update set msg = coalesce(excluded.msg, reactions.msg);
      if ev.person_id is not null and ev.person_id <> pid then
        perform core.notify(ev.person_id, case when ev.kind = 'death' then 'مواساة' else 'تهنئة' end,
          case when ev.kind = 'death' then '🤲 واساك ' else '🎉 هنّأك ' end || split_part(who, ' ', 1) || ' ' || split_part(who, ' ', 2), coalesce(m, ''), '#/occasions');
      end if;
      return api.ok(jsonb_build_object('n', (select count(*) from social.reactions where event_id = ev.id)));
    end if;
  elsif p_action = 'SOC_WALL' then   -- جدار الرسائل: لمناسبة منشورة أو لتهاني عضو
    if p ? 'id' then
      select * into ev from social.events where id = (p->>'id')::bigint;
      return api.ok(jsonb_build_object('owner', ev.person_id = pid, 'items', coalesce((select jsonb_agg(jsonb_build_object('who', pe.full_name, 'wp', core.state_at(pe.id,'workplace'), 'msg', r.msg, 'at', r.at,
          'mine', r.person_id = pid, 'ref', 'r:' || r.event_id || ':' || r.person_id, 'hidden', r.hidden) order by r.at desc)
        from social.reactions r join core.persons pe on pe.id = r.person_id
        where r.event_id = ev.id and (not r.hidden or mgr) and (r.msg is not null)), '[]')));
    end if;
    tgt := coalesce(nullif(p->>'target','')::uuid, pid);
    if tgt <> pid and exists (select 1 from social.private_msgs where person_id = tgt) and not mgr then
      return api.ok(jsonb_build_object('private', true, 'items', '[]'::jsonb));
    end if;
    return api.ok(jsonb_build_object('owner', tgt = pid, 'private', exists (select 1 from social.private_msgs where person_id = tgt),
      'items', coalesce((select jsonb_agg(jsonb_build_object('who', pe.full_name, 'wp', core.state_at(pe.id,'workplace'), 'k', g.kind, 'msg', g.msg, 'at', g.at, 'mine', g.from_person = pid,
          'ref', 'g:' || g.kind || ':' || g.from_person, 'hidden', g.hidden) order by g.at desc)
        from social.greets g join core.persons pe on pe.id = g.from_person where g.target = tgt and g.yr = cy and (not g.hidden or mgr)), '[]')));
  elsif p_action in ('SOC_MSG_FLAG', 'SOC_MSG_HIDE', 'SOC_MSG_SHOW') then
    -- ref: g:<kind>:<from> (تهنئة لصاحبها target=p.target) أو r:<event>:<from>
    m := split_part(p->>'ref', ':', 1);
    if m = 'g' then
      tgt := coalesce(nullif(p->>'target','')::uuid, pid);
      if p_action = 'SOC_MSG_HIDE' and not (mgr or tgt = pid) then return api.err('غير مسموح.'); end if;
      if p_action = 'SOC_MSG_SHOW' and not mgr then return api.err('غير مسموح.'); end if;
      update social.greets set flagged = flagged or p_action = 'SOC_MSG_FLAG', hidden = case when p_action = 'SOC_MSG_SHOW' then false else true end
        where target = tgt and yr = cy and kind = split_part(p->>'ref', ':', 2) and from_person = split_part(p->>'ref', ':', 3)::uuid;
    else
      select * into ev from social.events where id = split_part(p->>'ref', ':', 2)::bigint;
      if p_action = 'SOC_MSG_HIDE' and not (mgr or ev.person_id = pid) then return api.err('غير مسموح.'); end if;
      if p_action = 'SOC_MSG_SHOW' and not mgr then return api.err('غير مسموح.'); end if;
      update social.reactions set flagged = flagged or p_action = 'SOC_MSG_FLAG', hidden = case when p_action = 'SOC_MSG_SHOW' then false else true end
        where event_id = ev.id and person_id = split_part(p->>'ref', ':', 3)::uuid;
    end if;
    return api.ok();
  elsif p_action = 'SOC_PRIVATE' then
    if coalesce((p->>'on')::boolean, true) then insert into social.private_msgs values (pid) on conflict do nothing; else delete from social.private_msgs where person_id = pid; end if;
    return api.ok();
  elsif p_action = 'SOC_MOD' then   -- لوحة الإشراف
    if not mgr then return api.err('غير مسموح.'); end if;
    return api.ok(jsonb_build_object(
      'flagged', coalesce((select jsonb_agg(x order by x->>'at' desc) from (
          select jsonb_build_object('ref', 'g:' || g.kind || ':' || g.from_person, 'target', g.target, 'who', a.full_name, 'to', b.full_name, 'msg', g.msg, 'at', g.at, 'hidden', g.hidden, 'from', g.from_person) x
            from social.greets g join core.persons a on a.id = g.from_person join core.persons b on b.id = g.target where g.flagged
          union all
          select jsonb_build_object('ref', 'r:' || r.event_id || ':' || r.person_id, 'who', a.full_name, 'to', coalesce(e.subject, e.title), 'msg', r.msg, 'at', r.at, 'hidden', r.hidden, 'from', r.person_id)
            from social.reactions r join core.persons a on a.id = r.person_id join social.events e on e.id = r.event_id where r.flagged) q), '[]'),
      'muted', coalesce((select jsonb_agg(jsonb_build_object('id', m2.person_id, 'name', pe.full_name)) from social.muted m2 join core.persons pe on pe.id = m2.person_id), '[]'),
      'stats', jsonb_build_object('greets', (select count(*) from social.greets where at > date_trunc('month', now())),
        'reacts', (select count(*) from social.reactions where at > date_trunc('month', now())),
        'pending', (select count(*) from social.events where status = 'pending'))));
  elsif p_action = 'SOC_MUTE' then
    if not mgr then return api.err('غير مسموح.'); end if;
    if coalesce((p->>'on')::boolean, true) then insert into social.muted(person_id) values ((p->>'id')::uuid) on conflict do nothing;
    else delete from social.muted where person_id = (p->>'id')::uuid; end if;
    return api.ok();
  end if;
  return api.handle_social(p_action, p, uid, pid);
end $f$;

select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$then return api.handle_social(p_action, p, uid, (s->>'pid')::uuid);$a$,
  $b$then return api.handle_social_msgs(p_action, p, uid, (s->>'pid')::uuid);$b$);
revoke all on all functions in schema social from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;

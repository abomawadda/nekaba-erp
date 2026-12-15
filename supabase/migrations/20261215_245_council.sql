-- 245: «مجلسك» — تعرّف العضو على مجلس الإدارة وتواصله معه داخل التطبيق
-- ملف تعريفي يملؤه عضو المجلس بنفسه (نبذة، ملفات يتولاها، مواعيد التواجد، موافقة صريحة على إظهار واتساب)
create table if not exists governance.board_profiles (
  person_id uuid primary key references core.persons(id) on delete cascade,
  bio text check (length(bio) <= 400),
  portfolios text[] not null default '{}',
  office_hours text check (length(office_hours) <= 120),
  show_whatsapp boolean not null default false,
  accepts_msgs boolean not null default true,
  updated_at timestamptz not null default now()
);
-- رسائل العضو لعضو المجلس (خاصة بينهما) + الرد والتقييم
create table if not exists governance.council_msgs (
  id uuid primary key default gen_random_uuid(),
  from_person uuid not null references core.persons(id) on delete cascade,
  to_person uuid not null references core.persons(id) on delete cascade,
  topic text not null,
  body text not null check (length(body) between 5 and 1000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  reply text check (length(reply) <= 1000),
  replied_at timestamptz,
  rating smallint check (rating between 1 and 5)
);
create index if not exists council_msgs_to_idx on governance.council_msgs(to_person, created_at desc);
create index if not exists council_msgs_from_idx on governance.council_msgs(from_person, created_at desc);
alter table governance.board_profiles enable row level security;
alter table governance.council_msgs enable row level security;

create or replace function api.council_topics() returns text[] language sql immutable as $$
  select array['الرحلات والأنشطة','المنح والرعاية الاجتماعية','الرعاية الطبية','المصايف','حجز الأجهزة','العمرة والحج','الكتب','الترقيات وشئون العاملين','الاشتراكات والمالية','الشكاوى والمقترحات','أخرى'] $$;

create or replace function api.handle_council(p_action text, p jsonb, uid uuid, pid uuid) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare
  today date := (now() at time zone 'Africa/Cairo')::date;
  is_board boolean; m governance.council_msgs; v_to uuid; v_topic text; v_body text; n int;
begin
  if pid is null then return api.err('هذه الخدمة لحسابات الأعضاء.'); end if;
  is_board := exists (select 1 from governance.board_seats s where s.person_id = pid and s.from_date <= today and (s.to_date is null or s.to_date >= today));

  if p_action = 'COUNCIL_LIST' then
    return api.ok(jsonb_build_object('topics', to_jsonb(api.council_topics()), 'isBoard', is_board,
      'items', coalesce((select jsonb_agg(x order by x->>'ord', x->>'since') from (
        select jsonb_build_object('id', s.person_id, 'name', array_to_string((regexp_split_to_array(btrim(pr.full_name), '\s+'))[1:3], ' '),
          'role', s.role, 'since', (select min(z.from_date) from governance.board_seats z where z.person_id = s.person_id),
          'ord', case s.role when 'رئيس المجلس' then '1' when 'نائب الرئيس' then '2' when 'الأمين العام' then '3' when 'أمين الصندوق' then '4' else '5' end,
          'gender', pr.gender, 'bio', bp.bio, 'portfolios', coalesce(to_jsonb(bp.portfolios), '[]'), 'hours', bp.office_hours,
          'accepts', coalesce(bp.accepts_msgs, true),
          'wa', case when bp.show_whatsapp then coalesce(pr.whatsapp, pr.phone) end,
          'replyHrs', (select round(percentile_cont(.5) within group (order by extract(epoch from c.replied_at - c.created_at) / 3600)::numeric, 0)
                       from governance.council_msgs c where c.to_person = s.person_id and c.replied_at is not null and c.created_at > now() - interval '180 days'),
          'replies', (select count(*) from governance.council_msgs c where c.to_person = s.person_id and c.replied_at is not null),
          'stars', (select round(avg(c.rating)::numeric, 1) from governance.council_msgs c where c.to_person = s.person_id and c.rating is not null)) x
        from governance.board_seats s join core.persons pr on pr.id = s.person_id
        left join governance.board_profiles bp on bp.person_id = s.person_id
        where s.from_date <= today and (s.to_date is null or s.to_date >= today)) q), '[]'),
      'mine', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'to', c.to_person,
          'toName', array_to_string((regexp_split_to_array(btrim(pr.full_name), '\s+'))[1:3], ' '), 'topic', c.topic, 'body', c.body,
          'at', c.created_at, 'read', c.read_at is not null, 'reply', c.reply, 'repliedAt', c.replied_at, 'rating', c.rating) order by c.created_at desc)
        from governance.council_msgs c join core.persons pr on pr.id = c.to_person where c.from_person = pid), '[]'),
      'unread', case when is_board then (select count(*) from governance.council_msgs c where c.to_person = pid and c.replied_at is null) end));

  elsif p_action = 'COUNCIL_SEND' then
    v_to := case when p->>'to' ~* '^[0-9a-f-]{36}$' then (p->>'to')::uuid end;
    v_topic := api.t(p, 'topic'); v_body := btrim(coalesce(p->>'body', ''));
    if v_to is null or not exists (select 1 from governance.board_seats s where s.person_id = v_to and s.from_date <= today and (s.to_date is null or s.to_date >= today))
      then return api.err('اختر عضو مجلس الإدارة.'); end if;
    if v_to = pid then return api.err('لا يمكنك مراسلة نفسك.'); end if;
    if exists (select 1 from governance.board_profiles b where b.person_id = v_to and not b.accepts_msgs) then return api.err('عضو المجلس لا يستقبل رسائل حالياً.'); end if;
    if v_topic is null or not (v_topic = any (api.council_topics())) then return api.err('اختر موضوع الرسالة.'); end if;
    if length(v_body) < 5 or length(v_body) > 1000 then return api.err('اكتب رسالتك (من 5 إلى 1000 حرف).'); end if;
    select count(*) into n from governance.council_msgs c where c.from_person = pid and c.created_at > now() - interval '1 day';
    if n >= 3 then return api.err('الحد 3 رسائل يومياً — تقدر تكمل بكرة.'); end if;
    insert into governance.council_msgs(from_person, to_person, topic, body) values (pid, v_to, v_topic, v_body);
    perform core.notify(v_to, 'council', '✉️ رسالة من عضو — ' || v_topic, left(v_body, 120), '#/council/inbox');
    return api.ok();

  elsif p_action = 'COUNCIL_RATE' then
    select * into m from governance.council_msgs where id = nullif(p->>'id','')::uuid and from_person = pid;
    if m.id is null or m.replied_at is null then return api.err('لا يمكن تقييم رسالة بلا رد.'); end if;
    if coalesce((p->>'rating')::int, 0) not between 1 and 5 then return api.err('اختر من 1 إلى 5.'); end if;
    update governance.council_msgs set rating = (p->>'rating')::int where id = m.id;
    return api.ok();
  end if;

  -- ما يلي لأعضاء المجلس الحاليين فقط
  if not is_board then return api.err('هذه الشاشة لأعضاء مجلس الإدارة الحاليين.'); end if;
  if p_action = 'COUNCIL_INBOX' then
    update governance.council_msgs set read_at = now() where to_person = pid and read_at is null;
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'from', pr.full_name, 'jobId', pr.job_id,
        'topic', c.topic, 'body', c.body, 'at', c.created_at, 'reply', c.reply, 'repliedAt', c.replied_at, 'rating', c.rating) order by c.replied_at is not null, c.created_at desc)
      from governance.council_msgs c join core.persons pr on pr.id = c.from_person where c.to_person = pid), '[]'),
      'profile', (select to_jsonb(b) - 'person_id' from governance.board_profiles b where b.person_id = pid), 'topics', to_jsonb(api.council_topics())));
  elsif p_action = 'COUNCIL_REPLY' then
    select * into m from governance.council_msgs where id = nullif(p->>'id','')::uuid and to_person = pid for update;
    if m.id is null then return api.err('الرسالة غير موجودة.'); end if;
    v_body := btrim(coalesce(p->>'reply', ''));
    if length(v_body) < 2 or length(v_body) > 1000 then return api.err('اكتب الرد (حتى 1000 حرف).'); end if;
    update governance.council_msgs set reply = v_body, replied_at = now(), read_at = coalesce(read_at, now()) where id = m.id;
    perform core.notify(m.from_person, 'council', '💬 رد عضو مجلس الإدارة على رسالتك', left(v_body, 120), '#/council');
    return api.ok();
  elsif p_action = 'COUNCIL_PROFILE_SAVE' then
    if length(coalesce(p->>'bio','')) > 400 or length(coalesce(p->>'hours','')) > 120 then return api.err('النص أطول من المسموح.'); end if;
    insert into governance.board_profiles(person_id, bio, portfolios, office_hours, show_whatsapp, accepts_msgs, updated_at)
    values (pid, api.t(p,'bio'),
      coalesce((select array_agg(x) from jsonb_array_elements_text(coalesce(p->'portfolios','[]')) x where x = any (api.council_topics())), '{}'),
      api.t(p,'hours'), coalesce((p->>'wa')::boolean, false), coalesce((p->>'accepts')::boolean, true), now())
    on conflict (person_id) do update set bio = excluded.bio, portfolios = excluded.portfolios, office_hours = excluded.office_hours,
      show_whatsapp = excluded.show_whatsapp, accepts_msgs = excluded.accepts_msgs, updated_at = now();
    return api.ok();
  end if;
  return api.err('عملية غير معروفة: ' || p_action);
end $$;

select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$or p_action like 'BVOTE\_%' or p_action like 'BOARD\_%' then$a$,
  $n$or p_action like 'BVOTE\_%' or p_action like 'BOARD\_%' or p_action like 'COUNCIL\_%' then$n$);
select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$    elsif p_action like 'BOARD\_%' then return api.handle_board_me(p_action, p, uid, (s->>'pid')::uuid);$a$,
  $n$    elsif p_action like 'COUNCIL\_%' then return api.handle_council(p_action, p, uid, (s->>'pid')::uuid);
    elsif p_action like 'BOARD\_%' then return api.handle_board_me(p_action, p, uid, (s->>'pid')::uuid);$n$);
revoke all on all functions in schema api from public, anon, authenticated;

-- 262: الرعاية الطبية (3) — بطلب المستخدم 16 ديسمبر
-- (1) تقييم الأعضاء لمقدّمي الخدمة (نجوم + ملاحظة، مجهّل الهوية للأعضاء، قابل للإخفاء من الإدارة)
-- (2) سجل زياراتي ومصروفاتي الطبية (شخصي للعضو فقط؛ للمتابعة لا قيود مالية)
-- (5) متابعة الجديد: جهة جديدة بمدينة العضو أو تغيير مناوبات الطوارئ ← إشعار يومي
-- (6) لوحة الطلب: كلمات البحث الفاشلة مصنّفة بالنوع والمدينة  (8) إعلان طبي موجّه لأعضاء مدينة

create table if not exists medical.ratings(provider_id bigint not null references medical.providers(id) on delete cascade,
  person_id uuid not null references core.persons(id) on delete cascade, stars smallint not null check (stars between 1 and 5),
  note text check (length(note) <= 300), hidden boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), primary key (provider_id, person_id));

create table if not exists medical.visits(id bigserial primary key, person_id uuid not null references core.persons(id) on delete cascade,
  provider_id bigint references medical.providers(id) on delete set null, place text, who text, vdate date not null,
  service text, amount numeric(12,2) check (amount is null or amount >= 0), note text, created_at timestamptz not null default now());
create index if not exists visits_person on medical.visits(person_id, vdate desc);

create table if not exists medical.watch(person_id uuid primary key references core.persons(id) on delete cascade, city text,
  news boolean not null default true, rota boolean not null default true, updated_at timestamptz not null default now());
create table if not exists medical.jobs(k text primary key, at timestamptz not null);
create table if not exists medical.announces(id bigserial primary key, city text, aud text not null default 'all', title text not null, body text,
  n int not null default 0, at timestamptz not null default now(), by uuid);

alter table medical.misses add column if not exists kind text;
alter table medical.misses add column if not exists city text;

-- ملخص التقييمات (يتغير كثيراً فلا يدخل في نسخة البيانات المخزّنة)
create or replace function medical.rt_json() returns jsonb language sql stable set search_path = medical, pg_temp as $$
  select coalesce(jsonb_object_agg(provider_id::text, jsonb_build_array(a, n)), '{}') from (
    select provider_id, round(avg(stars), 1) a, count(*) n from medical.ratings where not hidden group by provider_id) t
$$;

-- الملف الطبي: + متابعة الجديد + تقييماتي
create or replace function medical.me_json(p_pid uuid) returns jsonb language sql stable set search_path = core, medical, public, pg_temp as $$
  select jsonb_strip_nulls(jsonb_build_object('name', pc.full_name, 'job', pc.job_id, 'wp', pc.workplace, 'st', pc.member_state, 'g', pc.gender,
    'age', extract(year from age(pc.birth_date))::int, 'blood', pc.blood_type, 'chronic', pc.chronic, 'ins', pc.insurance_no,
    'emer', pc.emergency, 'dist', pc.district, 'gov', pc.gov, 'ph', pc.photo_path,
    'fam', (select jsonb_build_object('n', f.members, 'at', f.as_of) from medical.family_subs f where f.person_id = p_pid),
    'rem', (select jsonb_build_object('day', r.day, 'note', r.note, 'on', r.active) from medical.reminders r where r.person_id = p_pid),
    'watch', (select jsonb_build_object('city', w.city, 'news', w.news, 'rota', w.rota) from medical.watch w where w.person_id = p_pid),
    'my', (select jsonb_object_agg(r.provider_id::text, r.stars) from medical.ratings r where r.person_id = p_pid),
    'kin', (select jsonb_agg(jsonb_build_object('n', split_part(fm.full_name, ' ', 1), 'r', fm.relation, 'g', fm.gender,
        'age', extract(year from age(fm.birth_date))::int) order by fm.birth_date) from core.family_members fm where fm.person_id = p_pid and fm.active)))
  from core.person_current pc where pc.id = p_pid
$$;

-- إشعار يومي بالجديد لمن فعّل المتابعة (جهة جديدة في مدينته وشبكته، أو تحديث جدول المناوبات)
create or replace function medical.watch_run() returns int language plpgsql security definer set search_path = medical, core, public, pg_temp as $$
declare t0 timestamptz := coalesce((select at from medical.jobs where k = 'watch'), now() - interval '1 day'); t1 timestamptz := now();
  w record; names text; cnt int; n int := 0; rota_chg boolean;
begin
  rota_chg := exists (select 1 from medical.links where kind = 'rota' and active and (updated_at > t0 or created_at > t0));
  for w in select wt.*, case when core.state_at(wt.person_id, 'member_state') = 'معاش' then 'gm' else 'nd' end net from medical.watch wt loop
    if w.news and w.city is not null then
      select string_agg(x.name, '، ' order by x.name), count(*) into names, cnt from (
        select distinct x.id, x.name from medical.providers x join medical.sites s on s.provider_id = x.id
        where x.active and s.city = w.city and (case when w.net = 'nd' then x.nd else x.gm end)
          and x.id in (select l.ent_id from medical.log l where l.entity = 'providers' and l.act = 'INSERT' and l.at > t0 and l.at <= t1)) x;
      if cnt > 0 then
        perform core.notify(w.person_id, 'طبي', '🩺 جديد في شبكتك بـ' || w.city,
          case when cnt <= 3 then 'انضم للدليل: ' || names else 'انضمت ' || cnt || ' جهة طبية جديدة، منها: ' || split_part(names, '، ', 1) end, '#/medical/near');
        n := n + 1;
      end if;
    end if;
    if w.rota and rota_chg then
      perform core.notify(w.person_id, 'طبي', '🏥 تحديث جدول مستشفيات الطوارئ', 'تغيّر جدول مناوبات الطوارئ بالمنصورة — راجع الجدول الجديد.', '#/medical/info#emergency');
      n := n + 1;
    end if;
  end loop;
  insert into medical.jobs(k, at) values ('watch', t1) on conflict (k) do update set at = t1;
  return n;
end $$;
select cron.unschedule('medical-watch') where exists (select 1 from cron.job where jobname = 'medical-watch');
select cron.schedule('medical-watch', '23 16 * * *', 'select medical.watch_run()');

-- مستلمو الإعلان الموجّه: الأعضاء الحاليون (نشط/معاش) في المدينة من منطقة السكن أو جهة العمل أو المتابعة
create or replace function medical.ann_targets(p_city text, p_aud text) returns setof uuid language sql stable set search_path = core, medical, pg_temp as $$
  select pc.id from core.person_current pc
  where pc.member_state in ('نشط', 'معاش')
    and (p_aud = 'all' or (p_aud = 'ret') = (pc.member_state = 'معاش'))
    and (coalesce(p_city, '') = '' or pc.district = p_city or pc.workplace like '%' || p_city || '%'
      or exists (select 1 from medical.watch w where w.person_id = pc.id and w.city = p_city))
$$;

-- MED_DATA: ملخص التقييمات في الحالتين (حتى مع «same»)
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$return api.ok(jsonb_build_object('same', true, 'ver', v, 'me', medical.me_json(pid))); end if;$a$,
  $b$return api.ok(jsonb_build_object('same', true, 'ver', v, 'me', medical.me_json(pid), 'rt', medical.rt_json())); end if;$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$    return api.ok(jsonb_build_object('ver', v, 'mgr', mgr, 'me', medical.me_json(pid),
      'copay',$a$,
  $b$    return api.ok(jsonb_build_object('ver', v, 'mgr', mgr, 'me', medical.me_json(pid), 'rt', medical.rt_json(),
      'copay',$b$);

-- MED_MISS: يحفظ النوع والمدينة المفهومين من البحث (للوحة الطلب)
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$    if length(v) >= 3 then insert into medical.misses(term) values (v) on conflict (term) do update set n = misses.n + 1, last_at = now(); end if;$a$,
  $b$    if length(v) >= 3 then
      insert into medical.misses(term, kind, city) values (v, nullif(left(p->>'kind', 20), ''), nullif(left(p->>'city', 40), ''))
      on conflict (term) do update set n = misses.n + 1, last_at = now(), kind = coalesce(excluded.kind, misses.kind), city = coalesce(excluded.city, misses.city);
    end if;$b$);

-- إجراءات العضو الجديدة
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$  elsif p_action = 'MED_REPORT' then$a$,
  $b$  elsif p_action = 'MED_RATE' then
    if pid is null then return api.err('التقييم متاح لحسابات الأعضاء.'); end if;
    if not exists (select 1 from medical.providers where id = (p->>'id')::bigint and active) then return api.err('الجهة غير موجودة.'); end if;
    if (p->>'stars') is null then
      delete from medical.ratings where provider_id = (p->>'id')::bigint and person_id = pid;
    else
      if (p->>'stars') !~ '^[1-5]$' then return api.err('اختر من نجمة إلى 5 نجوم.'); end if;
      if (select count(*) from medical.ratings where person_id = pid and updated_at > now() - interval '1 day') >= 20 then
        return api.err('وصل الحد اليومي للتقييمات — شكراً لك، أكمل غداً.'); end if;
      insert into medical.ratings(provider_id, person_id, stars, note) values ((p->>'id')::bigint, pid, (p->>'stars')::smallint, left(nullif(btrim(p->>'note'), ''), 300))
      on conflict (provider_id, person_id) do update set stars = excluded.stars, note = excluded.note, updated_at = now();
    end if;
    return api.ok(jsonb_build_object('rt', medical.rt_json(), 'me', medical.me_json(pid)));
  elsif p_action = 'MED_RATINGS' then
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('s', r.stars, 'n', r.note, 'at', r.updated_at::date,
        'mine', r.person_id = pid, 'h', case when mgr then r.hidden end, 'who', case when mgr then (select full_name from core.persons where id = r.person_id) end,
        'pp', case when mgr then r.person_id end)) order by r.updated_at desc)
      from (select * from medical.ratings rr where rr.provider_id = (p->>'id')::bigint and (mgr or not rr.hidden or rr.person_id = pid) and (rr.note is not null or rr.person_id = pid or mgr)
        order by rr.updated_at desc limit 50) r), '[]')));
  elsif p_action = 'MED_VISITS' then
    if pid is null then return api.err('السجل متاح لحسابات الأعضاء.'); end if;
    return api.ok(jsonb_build_object(
      'items', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', v2.id, 'pid', v2.provider_id, 'pl', coalesce(x.name, v2.place), 'w', v2.who,
          'd', v2.vdate, 'sv', v2.service, 'a', v2.amount, 'n', v2.note)) order by v2.vdate desc, v2.id desc)
        from medical.visits v2 left join medical.providers x on x.id = v2.provider_id where v2.person_id = pid), '[]'),
      'years', coalesce((select jsonb_agg(jsonb_build_object('y', y, 'n', n, 'a', a) order by y desc) from (
        select extract(year from vdate)::int y, count(*) n, coalesce(sum(amount), 0) a from medical.visits where person_id = pid group by 1) t), '[]')));
  elsif p_action = 'MED_VISIT_SAVE' then
    if pid is null then return api.err('السجل متاح لحسابات الأعضاء.'); end if;
    if coalesce(p->>'date', '') !~ '^\d{4}-\d{2}-\d{2}$' or (p->>'date')::date > current_date + 1 or (p->>'date')::date < current_date - 3650 then return api.err('تاريخ الزيارة غير صحيح.'); end if;
    if (p->>'pid') is null and coalesce(btrim(p->>'place'), '') = '' then return api.err('اختر الجهة أو اكتب اسمها.'); end if;
    if nullif(p->>'amount', '') is not null and (p->>'amount') !~ '^\d+(\.\d{1,2})?$' then return api.err('المبلغ غير صحيح.'); end if;
    if (p->>'id') is null then
      if (select count(*) from medical.visits where person_id = pid) >= 2000 then return api.err('السجل ممتلئ.'); end if;
      insert into medical.visits(person_id, provider_id, place, who, vdate, service, amount, note)
      values (pid, (select id from medical.providers where id = nullif(p->>'pid', '')::bigint), left(nullif(btrim(p->>'place'), ''), 120), left(nullif(btrim(p->>'who'), ''), 60),
        (p->>'date')::date, left(nullif(btrim(p->>'service'), ''), 80), nullif(p->>'amount', '')::numeric, left(nullif(btrim(p->>'note'), ''), 300));
    else
      update medical.visits set provider_id = (select id from medical.providers where id = nullif(p->>'pid', '')::bigint), place = left(nullif(btrim(p->>'place'), ''), 120),
        who = left(nullif(btrim(p->>'who'), ''), 60), vdate = (p->>'date')::date, service = left(nullif(btrim(p->>'service'), ''), 80),
        amount = nullif(p->>'amount', '')::numeric, note = left(nullif(btrim(p->>'note'), ''), 300)
      where id = (p->>'id')::bigint and person_id = pid;
      if not found then return api.err('الزيارة غير موجودة.'); end if;
    end if;
    return api.ok();
  elsif p_action = 'MED_VISIT_DEL' then
    delete from medical.visits where id = (p->>'id')::bigint and person_id = pid; return api.ok();
  elsif p_action = 'MED_WATCH_SET' then
    if pid is null then return api.err('المتابعة متاحة لحسابات الأعضاء.'); end if;
    if not coalesce((p->>'news')::boolean, false) and not coalesce((p->>'rota')::boolean, false) then
      delete from medical.watch where person_id = pid;
    else
      insert into medical.watch(person_id, city, news, rota) values (pid, left(nullif(btrim(p->>'city'), ''), 40), coalesce((p->>'news')::boolean, false), coalesce((p->>'rota')::boolean, false))
      on conflict (person_id) do update set city = excluded.city, news = excluded.news, rota = excluded.rota, updated_at = now();
    end if;
    return api.ok(jsonb_build_object('me', medical.me_json(pid)));
  elsif p_action = 'MED_REPORT' then$b$);

-- إجراءات الإدارة: إخفاء تقييم، إعلان موجّه، وبيانات لوحة الطلب
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$  elsif p_action = 'MED_VERIFY' then$a$,
  $b$  elsif p_action = 'MED_RATE_HIDE' then
    update medical.ratings set hidden = coalesce((p->>'hide')::boolean, true) where provider_id = (p->>'id')::bigint and person_id = (p->>'pp')::uuid;
    return api.ok();
  elsif p_action = 'MED_ANNOUNCE' then
    if coalesce(p->>'aud', 'all') not in ('all', 'emp', 'ret') then return api.err('الفئة غير صحيحة.'); end if;
    n1 := (select count(*) from medical.ann_targets(nullif(btrim(p->>'city'), ''), coalesce(p->>'aud', 'all')));
    if coalesce((p->>'dry')::boolean, false) then return api.ok(jsonb_build_object('n', n1)); end if;
    if coalesce(btrim(p->>'title'), '') = '' then return api.err('عنوان الإعلان مطلوب.'); end if;
    if n1 = 0 then return api.err('لا يوجد أعضاء مستهدفون بهذه الشروط.'); end if;
    perform core.notify(t, 'طبي', '🩺 ' || left(btrim(p->>'title'), 120), left(nullif(btrim(p->>'body'), ''), 500), '#/medical')
      from medical.ann_targets(nullif(btrim(p->>'city'), ''), coalesce(p->>'aud', 'all')) t;
    insert into medical.announces(city, aud, title, body, n, by) values (nullif(btrim(p->>'city'), ''), coalesce(p->>'aud', 'all'), left(btrim(p->>'title'), 120), left(nullif(btrim(p->>'body'), ''), 500), n1, uid);
    return api.ok(jsonb_build_object('n', n1));
  elsif p_action = 'MED_VERIFY' then$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$      'misses', coalesce((select jsonb_agg(jsonb_build_object('t', term, 'n', n, 'at', last_at::date) order by n desc, last_at desc) from (select * from medical.misses order by n desc limit 60) m), '[]'),$a$,
  $b$      'misses', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('t', term, 'n', n, 'at', last_at::date, 'k', kind, 'c', city)) order by n desc, last_at desc) from (select * from medical.misses order by n desc limit 60) m), '[]'),
      'ratings', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', r.provider_id, 'name', x.name, 's', r.stars, 'n', r.note, 'h', r.hidden, 'at', r.updated_at::date,
          'who', (select full_name from core.persons where id = r.person_id), 'pp', r.person_id)) order by r.updated_at desc)
        from (select * from medical.ratings order by updated_at desc limit 80) r join medical.providers x on x.id = r.provider_id), '[]'),
      'announces', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('c', a.city, 'aud', a.aud, 't', a.title, 'n', a.n, 'at', a.at,
          'by', (select username from core.users where id = a.by))) order by a.at desc) from (select * from medical.announces order by at desc limit 30) a), '[]'),
      'watchers', (select count(*) from medical.watch),$b$);

revoke all on all tables in schema medical from public, anon, authenticated;
revoke all on all functions in schema medical from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;

-- 263: الرعاية الطبية (4) — بطلب المستخدم 16 ديسمبر
-- (6) موعد المتابعة القادم في سجل الزيارات + إشعار قبله بيوم وفي يومه
-- (7) تقرير شهري للمجلس عن الرعاية الطبية  (8) تنبيه الجودة للمسؤول الطبي  (9) حملات توعية موجّهة بالعمر/النوع/المرض المزمن (عدد فقط بلا أسماء)

alter table medical.visits add column if not exists next_date date;
alter table medical.visits add column if not exists next_sent date;
create index if not exists visits_next on medical.visits(next_date) where next_date is not null;

create table if not exists medical.alerts(provider_id bigint not null references medical.providers(id) on delete cascade, kind text not null,
  at timestamptz not null default now(), primary key (provider_id, kind));
alter table medical.announces add column if not exists filt jsonb;

-- إشعار المتابعة: قبل الموعد بيوم وفي يومه
create or replace function medical.followup_run() returns int language plpgsql security definer set search_path = medical, core, public, pg_temp as $$
declare d date := (now() at time zone 'Africa/Cairo')::date; r record; n int := 0;
begin
  for r in select v.*, coalesce(x.name, v.place) pl from medical.visits v left join medical.providers x on x.id = v.provider_id
           where v.next_date in (d, d + 1) and v.next_sent is distinct from d loop
    perform core.notify(r.person_id, 'طبي', case when r.next_date = d then '🗓️ موعد متابعتك اليوم' else '🗓️ تذكير: موعد متابعتك غداً' end,
      concat_ws(' — ', r.pl, case when coalesce(r.who, 'أنا') <> 'أنا' then 'لـ ' || r.who end, r.service), '#/medical/visits');
    update medical.visits set next_sent = d where id = r.id; n := n + 1;
  end loop;
  return n;
end $$;
select cron.unschedule('medical-followup') where exists (select 1 from cron.job where jobname = 'medical-followup');
select cron.schedule('medical-followup', '13 7 * * *', 'select medical.followup_run()');

-- تنبيه الجودة: تقييمان منخفضان (≤2) خلال 30 يوماً، أو بلاغان مفتوحان عن نفس الجهة ← إشعار للمسؤولين الطبيين (مرة كل 7 أيام لكل جهة)
create or replace function medical.quality_list() returns table(provider_id bigint, kind text, n int) language sql stable set search_path = medical, pg_temp as $$
  select r.provider_id, 'low_rating', count(*)::int from medical.ratings r where not r.hidden and r.stars <= 2 and r.updated_at > now() - interval '30 days' group by 1 having count(*) >= 2
  union all
  select p.provider_id, 'reports', count(*)::int from medical.reports p where p.status <> 'تم' and p.provider_id is not null group by 1 having count(*) >= 2
$$;
create or replace function medical.quality_run() returns int language plpgsql security definer set search_path = medical, core, public, pg_temp as $$
declare q record; m uuid; n int := 0; nm text;
begin
  for q in select * from medical.quality_list() l
           where not exists (select 1 from medical.alerts a where a.provider_id = l.provider_id and a.kind = l.kind and a.at > now() - interval '7 days') loop
    select name into nm from medical.providers where id = q.provider_id;
    for m in select distinct u.person_id from core.users u where u.active and u.person_id is not null and core.can(u.id, 'medical.manage') loop
      perform core.notify(m, 'طبي', '⚠️ جهة طبية تحتاج مراجعة',
        nm || ' — ' || case when q.kind = 'low_rating' then q.n || ' تقييمات منخفضة خلال 30 يوماً' else q.n || ' بلاغات مفتوحة عن بياناتها' end, '#/medical/p/' || q.provider_id);
    end loop;
    insert into medical.alerts(provider_id, kind, at) values (q.provider_id, q.kind, now()) on conflict (provider_id, kind) do update set at = now();
    n := n + 1;
  end loop;
  return n;
end $$;
select cron.unschedule('medical-quality') where exists (select 1 from cron.job where jobname = 'medical-quality');
select cron.schedule('medical-quality', '37 9 * * *', 'select medical.quality_run()');

-- مستهدفو الحملات: يُعاد العدد فقط للإدارة، والإرسال إشعار داخل التطبيق؛ لا تُكشف الأسماء
create or replace function medical.camp_targets(f jsonb) returns setof uuid language sql stable set search_path = core, medical, pg_temp as $$
  select pc.id from core.person_current pc
  where pc.member_state in ('نشط', 'معاش')
    and (coalesce(f->>'aud', 'all') = 'all' or (f->>'aud' = 'ret') = (pc.member_state = 'معاش'))
    and (coalesce(f->>'city', '') = '' or pc.district = f->>'city' or pc.workplace like '%' || (f->>'city') || '%'
      or exists (select 1 from medical.watch w where w.person_id = pc.id and w.city = f->>'city'))
    and (coalesce(f->>'gender', '') = '' or pc.gender = f->>'gender')
    and (nullif(f->>'ageMin', '') is null or extract(year from age(pc.birth_date)) >= (f->>'ageMin')::int)
    and (nullif(f->>'ageMax', '') is null or extract(year from age(pc.birth_date)) <= (f->>'ageMax')::int)
    and (coalesce(f->>'chronic', '') = '' or (jsonb_typeof(pc.chronic) = 'array' and pc.chronic ? (f->>'chronic')))
$$;

-- تقرير الشهر (إجماليات فقط بلا بيانات شخصية)
create or replace function medical.month_report(p_month text) returns jsonb language sql stable set search_path = medical, core, public, pg_temp as $$
  with b as (select to_date(p_month || '-01', 'YYYY-MM-DD') f), r as (select f, (f + interval '1 month')::date t from b)
  select jsonb_build_object('month', p_month, 'from', r.f, 'to', r.t - 1,
    'providers', (select jsonb_build_object('active', count(*) filter (where active), 'nd', count(*) filter (where active and nd), 'gm', count(*) filter (where active and gm),
        'verified', count(*) filter (where active and verified_at is not null), 'stale', count(*) filter (where active and verified_at < current_date - 180)) from medical.providers),
    'added', (select count(*) from medical.log l where l.entity = 'providers' and l.act = 'INSERT' and l.at >= r.f and l.at < r.t),
    'ratings', (select jsonb_build_object('n', count(*), 'avg', round(avg(stars), 2)) from medical.ratings where updated_at >= r.f and updated_at < r.t and not hidden),
    'low', coalesce((select jsonb_agg(jsonb_build_object('name', x.name, 'avg', t.a, 'n', t.n) order by t.a, t.n desc) from (
        select provider_id, round(avg(stars), 1) a, count(*) n from medical.ratings where not hidden group by 1 having count(*) >= 2 and avg(stars) <= 3 order by 2 limit 10) t
        join medical.providers x on x.id = t.provider_id), '[]'),
    'top', coalesce((select jsonb_agg(jsonb_build_object('name', x.name, 'avg', t.a, 'n', t.n) order by t.a desc, t.n desc) from (
        select provider_id, round(avg(stars), 1) a, count(*) n from medical.ratings where not hidden group by 1 having count(*) >= 2 and avg(stars) >= 4 order by 2 desc, 3 desc limit 10) t
        join medical.providers x on x.id = t.provider_id), '[]'),
    'reports', (select jsonb_build_object('new', count(*) filter (where created_at >= r.f and created_at < r.t), 'done', count(*) filter (where handled_at >= r.f and handled_at < r.t),
        'open', count(*) filter (where status <> 'تم')) from medical.reports),
    'misses', coalesce((select jsonb_agg(jsonb_build_object('t', term, 'n', n, 'c', city) order by n desc) from (select * from medical.misses where last_at >= r.f and last_at < r.t order by n desc limit 15) m), '[]'),
    'visits', (select jsonb_build_object('n', count(*), 'members', count(distinct person_id)) from medical.visits where vdate >= r.f and vdate < r.t),
    'watchers', (select count(*) from medical.watch),
    'announces', (select count(*) from medical.announces where at >= r.f and at < r.t),
    'byCity', coalesce((select jsonb_agg(jsonb_build_object('c', c, 'n', n) order by n desc) from (
        select s.city c, count(distinct x.id) n from medical.providers x join medical.sites s on s.provider_id = x.id where x.active and s.city is not null group by 1) z), '[]'))
  from r
$$;

-- الإجراءات
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$          'd', v2.vdate, 'sv', v2.service, 'a', v2.amount, 'n', v2.note)) order by v2.vdate desc, v2.id desc)$a$,
  $b$          'd', v2.vdate, 'sv', v2.service, 'a', v2.amount, 'n', v2.note, 'nx', v2.next_date)) order by v2.vdate desc, v2.id desc)$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$    if nullif(p->>'amount', '') is not null and (p->>'amount') !~ '^\d+(\.\d{1,2})?$' then return api.err('المبلغ غير صحيح.'); end if;$a$,
  $b$    if nullif(p->>'amount', '') is not null and (p->>'amount') !~ '^\d+(\.\d{1,2})?$' then return api.err('المبلغ غير صحيح.'); end if;
    if nullif(p->>'next', '') is not null and ((p->>'next') !~ '^\d{4}-\d{2}-\d{2}$' or (p->>'next')::date < (p->>'date')::date or (p->>'next')::date > current_date + 730) then
      return api.err('موعد المتابعة غير صحيح.'); end if;$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$        (p->>'date')::date, left(nullif(btrim(p->>'service'), ''), 80), nullif(p->>'amount', '')::numeric, left(nullif(btrim(p->>'note'), ''), 300));$a$,
  $b$        (p->>'date')::date, left(nullif(btrim(p->>'service'), ''), 80), nullif(p->>'amount', '')::numeric, left(nullif(btrim(p->>'note'), ''), 300));
      update medical.visits set next_date = nullif(p->>'next', '')::date where id = currval(pg_get_serial_sequence('medical.visits', 'id'));$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$        amount = nullif(p->>'amount', '')::numeric, note = left(nullif(btrim(p->>'note'), ''), 300)
      where id = (p->>'id')::bigint and person_id = pid;$a$,
  $b$        amount = nullif(p->>'amount', '')::numeric, note = left(nullif(btrim(p->>'note'), ''), 300),
        next_sent = case when next_date is distinct from nullif(p->>'next', '')::date then null else next_sent end, next_date = nullif(p->>'next', '')::date
      where id = (p->>'id')::bigint and person_id = pid;$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$  elsif p_action = 'MED_ANNOUNCE' then
    if coalesce(p->>'aud', 'all') not in ('all', 'emp', 'ret') then return api.err('الفئة غير صحيحة.'); end if;
    n1 := (select count(*) from medical.ann_targets(nullif(btrim(p->>'city'), ''), coalesce(p->>'aud', 'all')));$a$,
  $b$  elsif p_action = 'MED_MONTH' then
    if coalesce(p->>'month', '') !~ '^\d{4}-(0[1-9]|1[0-2])$' then return api.err('اختر الشهر.'); end if;
    return api.ok(jsonb_build_object('report', medical.month_report(p->>'month')));
  elsif p_action = 'MED_ANNOUNCE' then
    if coalesce(p->>'aud', 'all') not in ('all', 'emp', 'ret') then return api.err('الفئة غير صحيحة.'); end if;
    if coalesce(p->>'gender', '') not in ('', 'ذكر', 'أنثى') or coalesce(p->>'ageMin', '') !~ '^\d{0,3}$' or coalesce(p->>'ageMax', '') !~ '^\d{0,3}$' then return api.err('شروط الحملة غير صحيحة.'); end if;
    n1 := (select count(*) from medical.camp_targets(p));$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$      from medical.ann_targets(nullif(btrim(p->>'city'), ''), coalesce(p->>'aud', 'all')) t;
    insert into medical.announces(city, aud, title, body, n, by) values (nullif(btrim(p->>'city'), ''), coalesce(p->>'aud', 'all'), left(btrim(p->>'title'), 120), left(nullif(btrim(p->>'body'), ''), 500), n1, uid);$a$,
  $b$      from medical.camp_targets(p) t;
    insert into medical.announces(city, aud, title, body, n, by, filt) values (nullif(btrim(p->>'city'), ''), coalesce(p->>'aud', 'all'), left(btrim(p->>'title'), 120), left(nullif(btrim(p->>'body'), ''), 500), n1, uid,
      nullif(jsonb_strip_nulls(jsonb_build_object('gender', nullif(p->>'gender', ''), 'ageMin', nullif(p->>'ageMin', ''), 'ageMax', nullif(p->>'ageMax', ''), 'chronic', nullif(p->>'chronic', ''))), '{}'));$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$      'announces', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('c', a.city, 'aud', a.aud, 't', a.title, 'n', a.n, 'at', a.at,$a$,
  $b$      'quality', coalesce((select jsonb_agg(jsonb_build_object('id', q.provider_id, 'name', x.name, 'k', q.kind, 'n', q.n)) from medical.quality_list() q join medical.providers x on x.id = q.provider_id), '[]'),
      'announces', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('c', a.city, 'aud', a.aud, 't', a.title, 'n', a.n, 'at', a.at, 'f', a.filt,$b$);

revoke all on all tables in schema medical from public, anon, authenticated;
revoke all on all functions in schema medical from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;

-- الملف الطبي: + أقرب موعد متابعة قادم (لإظهاره في الرئيسية)
create or replace function medical.me_json(p_pid uuid) returns jsonb language sql stable set search_path = core, medical, public, pg_temp as $$
  select jsonb_strip_nulls(jsonb_build_object('name', pc.full_name, 'job', pc.job_id, 'wp', pc.workplace, 'st', pc.member_state, 'g', pc.gender,
    'age', extract(year from age(pc.birth_date))::int, 'blood', pc.blood_type, 'chronic', pc.chronic, 'ins', pc.insurance_no,
    'emer', pc.emergency, 'dist', pc.district, 'gov', pc.gov, 'ph', pc.photo_path,
    'fam', (select jsonb_build_object('n', f.members, 'at', f.as_of) from medical.family_subs f where f.person_id = p_pid),
    'rem', (select jsonb_build_object('day', r.day, 'note', r.note, 'on', r.active) from medical.reminders r where r.person_id = p_pid),
    'watch', (select jsonb_build_object('city', w.city, 'news', w.news, 'rota', w.rota) from medical.watch w where w.person_id = p_pid),
    'my', (select jsonb_object_agg(r.provider_id::text, r.stars) from medical.ratings r where r.person_id = p_pid),
    'nx', (select jsonb_strip_nulls(jsonb_build_object('d', v.next_date, 'pl', coalesce(x.name, v.place), 'pid', v.provider_id, 'w', v.who, 'sv', v.service))
        from medical.visits v left join medical.providers x on x.id = v.provider_id
        where v.person_id = p_pid and v.next_date >= (now() at time zone 'Africa/Cairo')::date order by v.next_date limit 1),
    'kin', (select jsonb_agg(jsonb_build_object('n', split_part(fm.full_name, ' ', 1), 'r', fm.relation, 'g', fm.gender,
        'age', extract(year from age(fm.birth_date))::int) order by fm.birth_date) from core.family_members fm where fm.person_id = p_pid and fm.active)))
  from core.person_current pc where pc.id = p_pid
$$;
revoke all on all functions in schema medical from public, anon, authenticated;

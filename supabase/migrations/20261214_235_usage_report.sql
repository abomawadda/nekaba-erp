-- 235: تقرير الاستخدام للإدارة — REP_USAGE (المدير فقط: users.manage)
-- انتشار الحسابات بين الأعضاء، الدخول اليومي (core.login_log)، نشاط الأعضاء (حجوزات/منح/تعديلات/شكاوى/تقييمات/تصويت)،
-- استخدام الوحدات من سجل التدقيق (عمليات الكتابة فقط؛ القراءة لا تُسجَّل)، وتوزيع الاستخدام على جهات العمل، ومستخدمو الإدارة.
-- ملاحظة: دخول الأعضاء يُسجَّل في login_log منذ 233 (14 ديسمبر 2026)؛ قبلها نعتمد core.users.last_login.

create or replace function api.usage_report(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare
  n int := greatest(7, least(coalesce(p_days, 30), 180));
  d0 timestamptz := now() - make_interval(days => n);
  res jsonb;
begin
  with mem as materialized (   -- قاعدة العضوية: عامل/موقوف/معاش
    select pc.id, coalesce(nullif(pc.workplace, ''), 'غير محدد') wp from core.person_current pc
    where pc.member_state in ('نشط', 'موقوف', 'معاش')),
  acc as materialized (        -- حساب العضو (بلا اسم مستخدم) لكل شخص: آخر دخول
    select u.person_id, max(u.last_login) last_login from core.users u
    where u.active and u.person_id is not null and u.username is null group by u.person_id),
  stf as materialized (   -- حسابات الإدارة: باسم مستخدم، أو عضو له دور غير أدوار العضوية (يدخل برقمه الوظيفي)
    select u.id, u.username, u.person_id, u.last_login from core.users u
    where u.active and (u.username is not null or exists (select 1 from core.user_roles ur where ur.user_id = u.id
      and ur.role not in ('MEMBER', 'NON_MEMBER', 'FORMER_MEMBER') and (ur.expires_at is null or ur.expires_at > now()))))
  select jsonb_build_object(
    'days', n,
    'members', jsonb_build_object(
      'total', (select count(*) from mem),
      'accounts', (select count(*) from mem join acc on acc.person_id = mem.id),
      'everLogged', (select count(*) from mem join acc on acc.person_id = mem.id where acc.last_login is not null),
      'active7', (select count(*) from mem join acc on acc.person_id = mem.id where acc.last_login >= now() - interval '7 days'),
      'activePeriod', (select count(*) from mem join acc on acc.person_id = mem.id where acc.last_login >= d0),
      'push', (select count(distinct s.person_id) from core.push_subs s join mem on mem.id = s.person_id)),
    'staff', jsonb_build_object(
      'total', (select count(*) from stf),
      'active7', (select count(*) from stf where stf.last_login >= now() - interval '7 days'),
      'activePeriod', (select count(*) from stf where stf.last_login >= d0)),
    'logins', jsonb_build_object(
      'ok', (select count(*) from core.login_log l where l.at >= d0 and l.ok),
      'failed', (select count(*) from core.login_log l where l.at >= d0 and not l.ok),
      'newDevices', (select count(*) from core.login_log l where l.at >= d0 and l.ok and l.new_device)),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('d', g.d::date, 'member', coalesce(x.m, 0), 'staff', coalesce(x.s, 0), 'failed', coalesce(x.f, 0)) order by g.d), '[]')
      from generate_series((now() at time zone 'Africa/Cairo')::date - (n - 1), (now() at time zone 'Africa/Cairo')::date, interval '1 day') g(d)
      left join (select (l.at at time zone 'Africa/Cairo')::date d,
                        count(*) filter (where l.ok and l.kind = 'member' and l.user_id not in (select id from stf)) m,
                        count(*) filter (where l.ok and (l.kind <> 'member' or l.user_id in (select id from stf))) s,
                        count(*) filter (where not l.ok) f
                 from core.login_log l where l.at >= d0 group by 1) x on x.d = g.d::date),
    'memberActions', jsonb_build_object(
      'bookings', (select count(*) from activities.bookings b where b.created_at >= d0),
      'grants', (select count(*) from grants.requests r where r.created_at >= d0),
      'changes', (select count(*) from core.change_requests r where r.created_at >= d0),
      'tickets', (select count(*) from core.member_tickets t where t.created_at >= d0),
      'ratings', (select count(*) from activities.feedback f where f.created_at >= d0),
      'votes', (select count(*) from core.poll_votes v where v.voted_at >= d0),
      'profileUpdates', (select count(distinct u.person_id) from core.profile_updates u where u.at >= d0)),
    'modules', (select coalesce(jsonb_agg(jsonb_build_object('module', m.module, 'writes', m.writes, 'users', m.users) order by m.writes desc), '[]')
      from (select split_part(a.entity, '.', 1) module, count(*) writes, count(distinct a.actor) users
            from audit.log a where a.at >= d0 and a.actor is not null and a.actor <> 'SYSTEM'
              and a.entity not in ('core.users', 'core.notifications') group by 1) m),   -- آخر دخول/قراءة الإشعارات ليست استخداماً
    'byWorkplace', (select coalesce(jsonb_agg(w order by (w->>'members')::int desc), '[]') from (
      select jsonb_build_object('workplace', mem.wp, 'members', count(*), 'accounts', count(acc.person_id),
               'everLogged', count(acc.last_login), 'activePeriod', count(*) filter (where acc.last_login >= d0)) w
      from mem left join acc on acc.person_id = mem.id group by mem.wp) z),
    'staffUsers', (select coalesce(jsonb_agg(jsonb_build_object('username', coalesce(u.username, p.job_id), 'name', p.full_name, 'lastLogin', u.last_login,
               'logins', (select count(*) from core.login_log l where l.user_id = u.id and l.ok and l.at >= d0),
               'writes', (select count(*) from audit.log a where a.actor = u.id::text and a.at >= d0 and a.entity not in ('core.users', 'core.notifications')),
               'roles', (select coalesce(jsonb_agg(r.name order by r.name), '[]') from core.user_roles ur join core.roles r on r.code = ur.role
                         where ur.user_id = u.id and ur.role not in ('MEMBER', 'NON_MEMBER', 'FORMER_MEMBER') and (ur.expires_at is null or ur.expires_at > now())))
             order by u.last_login desc nulls last), '[]')
      from stf u left join core.persons p on p.id = u.person_id)
  ) into res;
  return res;
end $$;
revoke all on all functions in schema api from public, anon, authenticated;

select core.patch_function('api.handle_reports(text,jsonb,uuid)'::regprocedure,
  $a$  elsif p_action = 'REP_PULSE' then$a$,
  $n$  elsif p_action = 'REP_USAGE' then
    if not core.can(uid, 'users.manage') then return api.err('تقرير الاستخدام لمدير النظام فقط.'); end if;
    return api.ok(jsonb_build_object('report', api.usage_report(nullif(p->>'days', '')::int)));
  elsif p_action = 'REP_PULSE' then$n$);
revoke all on all functions in schema api from public, anon, authenticated;

-- الملخص الأسبوعي (232): عدد الأعضاء الذين دخلوا المنصة خلال الأسبوع
select core.patch_function('core.weekly_digest(boolean)'::regprocedure,
  $a$    'integrityOk', (select ok from finance.integrity_runs order by run_at desc limit 1));$a$,
  $n$    'integrityOk', (select ok from finance.integrity_runs order by run_at desc limit 1),
    'activeMembers', (select count(distinct u.person_id) from core.users u where u.active and u.username is null and u.person_id is not null and u.last_login >= d0));$n$);
select core.patch_function('core.weekly_digest(boolean)'::regprocedure,
  $a$  if p_notify then$a$,
  $n$  msg := msg || format(' · أعضاء دخلوا المنصة: %s', v->>'activeMembers');
  if p_notify then$n$);
revoke all on all functions in schema core from public, anon, authenticated;

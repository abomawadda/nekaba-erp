-- 200: «ملفي» — تاريخ آخر تحديث لكل قسم من سجل التدقيق (قراءة فقط، بلا أعمدة جديدة).
-- القسم يُعتبر محدّثاً في آخر عملية غيّرت أحد حقوله في core.persons (أو أضافت/عدّلت مؤهلاً أعلى أو حركة وظيفية).
create or replace function core.profile_sec_updated(p_id uuid) returns jsonb
language sql stable security definer set search_path = core, audit, public, pg_temp as $$
  with secs(sec, keys) as (values
    ('personal', array['full_name','national_id','birth_date','gender','birth_gov','marital_status']),
    ('contact',  array['phone','phone2','whatsapp','email','gov','district','address']),
    ('edu',      array['qualification','specialization','school_type','university','faculty','grad_year','languages','courses']),
    ('health',   array['blood_type','chronic','special_needs','emergency']),
    ('job',      array['union_org','member_state','job_title','grade','workplace','insurance_no','hire_date','monthly_dues'])),
  lg as (select l.at, l.before, l.after from audit.log l
         where l.entity = 'core.persons' and l.entity_id = p_id::text and l.action in ('INSERT','UPDATE')),
  per as (select s.sec, max(lg.at) at from secs s join lg on exists (
            select 1 from unnest(s.keys) k where (lg.before -> k) is distinct from (lg.after -> k) and lg.after ? k)
          group by s.sec),
  extra as (
    select 'hq' sec, max(l.at) at from audit.log l
      where l.entity = 'core.higher_quals' and coalesce(l.after->>'person_id', l.before->>'person_id') = p_id::text
    union all
    select 'job', max(m.created_at) from core.person_movements m where m.person_id = p_id)
  select coalesce(jsonb_object_agg(sec, at), '{}'::jsonb) from (
    select sec, max(at) at from (select * from per union all select * from extra) z where at is not null group by sec) t;
$$;

select core.patch_function('api.profile(uuid)'::regprocedure,
$a$    'pcomp', core.profile_completeness(p_id),$a$,
$a$    'pcomp', core.profile_completeness(p_id),
    'sec_upd', core.profile_sec_updated(p_id),$a$);

revoke all on function core.profile_sec_updated(uuid) from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;

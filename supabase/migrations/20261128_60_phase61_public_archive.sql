-- المرحلة 61: ترحيل العضوين الناقصين من public.members إلى core + أرشفة لقطة public القديم في legacy (دون حذف الأصل)
insert into core.persons(job_id, national_id, full_name, gender, birth_date, hire_date, phone, person_type)
select m.job_id::text, m.national_id, m.name, case m.gender when 'F' then 'أنثى' when 'M' then 'ذكر' end, m.birth_date, m.hire_date, m.phone, 'موظف'
from public.members m
where m.job_id::text in ('79032','111449') and not exists (select 1 from core.persons p where p.job_id = m.job_id::text);

insert into core.person_movements(person_id, kind, field, to_value, effective_date, notes)
select p.id, 'بيانات افتتاحية (استيراد)', v.f, v.val, coalesce(p.hire_date, date '2025-01-01'), 'ترحيل من public.members'
from core.persons p
join public.members m on m.job_id::text = p.job_id
cross join lateral (values ('workplace', m.workplace), ('union_org','النقابة العامة'), ('member_state','نشط'), ('job_title', m.job_title)) v(f,val)
where p.job_id in ('79032','111449') and v.val is not null
  and not exists (select 1 from core.person_movements x where x.person_id = p.id and x.field = v.f);

-- أرشفة لقطة (للقراءة فقط) — الجداول الأصلية في public تبقى كما هي لأنها تخص منصة MyNekaba
create table if not exists legacy.public_members_20261128 as table public.members;
create table if not exists legacy.public_wehub_state_20261128 as table public.wehub_state;
alter table legacy.public_members_20261128 enable row level security;
alter table legacy.public_wehub_state_20261128 enable row level security;
comment on table legacy.public_members_20261128 is 'لقطة أرشيفية من public.members بتاريخ 2026-11-28 — للقراءة فقط';

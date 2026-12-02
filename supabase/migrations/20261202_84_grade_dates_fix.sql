-- تصحيح تواريخ الدرجات الحالية من شيت الموارد البشرية المعتمد (يُحمَّل مؤقتاً في hr.stage_grades ثم يُحذف — لا بيانات شخصية في المستودع)
-- الاستيراد الافتتاحي كان يضع تاريخ التعيين كتاريخ للدرجة؛ نصحح آخر حركة درجة لكل موظف لتطابق الشيت (المسمى والتاريخ) مع حفظ القيمة القديمة في الملاحظات.
create table if not exists hr.stage_grades(job text primary key, grade text, gdate date, fam_amt numeric);

with cur as (
  select distinct on (m.person_id) m.id, m.person_id, m.to_value, m.effective_date
  from core.person_movements m where m.field = 'grade' order by m.person_id, m.effective_date desc, m.created_at desc)
update core.person_movements m set
  to_value = s.grade, effective_date = s.gdate,
  notes = concat_ws(' | ', nullif(m.notes,''), 'تصحيح من شيت الدرجات: كانت «' || c.to_value || '» بتاريخ ' || c.effective_date)
from cur c join core.persons p on p.id = c.person_id join hr.stage_grades s on s.job = p.job_id
where m.id = c.id and s.grade is not null and s.gdate is not null
  and (c.to_value is distinct from s.grade or c.effective_date is distinct from s.gdate);

-- اشتراك الرعاية الطبية للأسرة (من نفس الشيت: قيمة الاشتراك > 0)
create table if not exists medical.family_subs(person_id uuid primary key references core.persons(id) on delete cascade, amount numeric, as_of date default current_date);
insert into medical.family_subs(person_id, amount)
  select p.id, s.fam_amt from hr.stage_grades s join core.persons p on p.job_id = s.job where s.fam_amt > 0
  on conflict (person_id) do update set amount = excluded.amount, as_of = current_date;

-- نتائج البحث: إضافة الدرجة والبريد (كانت تظهر «—»)
select core.patch_function('api.handle_core(text,jsonb,jsonb)'::regprocedure,
  'select id, job_id, full_name, phone, union_org, member_state, workplace, job_title from core.person_current',
  'select id, job_id, full_name, phone, union_org, member_state, workplace, job_title, grade, email from core.person_current');

drop table hr.stage_grades;
revoke all on all functions in schema api from public, anon, authenticated;

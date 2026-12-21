-- إشعارات الكتب (الخيار الأول بقرار المستخدم 21 ديسمبر): الإعلان العام يبقى لكل الأعضاء كما هو،
-- ويُضاف عند فتح كل مرحلة كتب إشعار شخصي لكل ولي أمر معروف (له ابن/ابنة نشط في سن المدرسة)
-- فيه عدد أبنائه وصفوفهم. سن المدرسة = صف دراسي معروف (core.books_grade)، أو بلا مرحلة/صف مسجّل
-- وتاريخ الميلاد بين 4 و18 سنة. لا كتابة في منصة الكتب.

alter table activities.books_phase_notices add column if not exists parents integer;

create or replace function activities.books_parents_notify(p_activity uuid, p_phase text, p_end timestamptz) returns integer
language plpgsql security definer set search_path = 'core', 'public', 'pg_temp' as $$
declare r record; n int := 0;
begin
  for r in
    with k as (
      select f.person_id,
             nullif(core.books_grade(f.edu_stage, f.edu_grade), '') g,
             (coalesce(f.edu_stage, '') = '' and coalesce(f.edu_grade, '') = ''
              and f.birth_date between (current_date - interval '18 years') and (current_date - interval '4 years')) by_age
      from core.family_members f
      where f.active and f.relation in ('ابن', 'ابنة')
    )
    select person_id, count(*) kids,
           string_agg(distinct g, '، ') filter (where g is not null) grades
    from k where g is not null or by_age
    group by person_id
  loop
    perform core.notify(r.person_id, 'كتب', '📚 حجز كتب أولادك اتفتح',
      case when r.grades is not null then 'أولادك (' || r.kids || '): ' || r.grades
           else 'عندك ' || r.kids || ' من أولادك في سن المدرسة' end
      || ' · ' || coalesce(p_phase, 'مرحلة جديدة')
      || case when p_end is not null then ' — الحجز حتى ' || to_char(p_end at time zone 'Africa/Cairo', 'YYYY-MM-DD') else '' end
      || '. راجع بيانات أولادك واحجز من منصة الكتب.',
      '#/trip/' || p_activity);
    n := n + 1;
  end loop;
  return n;
end $$;

-- بعد الإعلان العام لكل مرحلة جديدة: الإشعارات الشخصية لأولياء الأمور، ويُسجَّل عددهم
select core.patch_function('activities.books_announce()',
$a$'#/trip/' || r.id);
      n := n + 1;$a$,
$a$'#/trip/' || r.id);
      update activities.books_phase_notices set parents = activities.books_parents_notify(r.id, r.phase_name, r.end_at) where phase_id = r.phase_id;
      n := n + 1;$a$);

revoke all on all functions in schema activities from public, anon, authenticated;

-- ربط نشاط «مبادرة الكتب ترم ثاني 2026» بمرحلة الكتب الحالية: بعد تصفير الموسم صار العام في منصة الكتب «2026- 2027»
-- (PH-01 من 22/12 حتى 10/1)، فانقطع الربط (لا حالة حجز ولا إعلان). نُطابق ترم النشاط بقيمة المنصة دون الكتابة فيها.
update activities.activities set books_term = '2026- 2027|الترم الثاني'
 where id = '62d71411-dc0f-4bd0-9319-f026762469aa' and books_term = 'العام الدراسي 2026 - 2027|الترم الثاني';

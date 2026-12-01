-- الترقيات (المرحلة 1): جدول الدرجات والمدد البينية، وحساب المستوفين للمدة، ورسالة «في انتظار الدرجة» للعضو
create schema if not exists hr;
create table if not exists hr.ladder(
  grade text primary key, grp text not null, next_grade text, years int, base numeric, raise_2026 numeric, ord int not null);
-- المدة البينية = سنوات البقاء في الدرجة لاستحقاق الدرجة الأعلى
insert into hr.ladder(grade, grp, next_grade, years, base, raise_2026, ord) values
 ('مهندس أول','الهندسة الإدارية',null,null,580,81.2,1),('مهندس ثان','الهندسة الإدارية','مهندس أول',2,411,57.54,2),('مهندس ثالث','الهندسة الإدارية','مهندس ثان',4,314,43.96,3),
 ('أخصائي أول','الهندسة الإدارية',null,null,580,81.2,1),('أخصائي ثان','الهندسة الإدارية','أخصائي أول',2,411,57.54,2),('أخصائي ثالث','الهندسة الإدارية','أخصائي ثان',4,314,43.96,3),
 ('رئيس فنيين','المجموعة الفنية',null,null,710,99.4,1),('فني أول','المجموعة الفنية','رئيس فنيين',6,511,71.54,2),('فني ثان','المجموعة الفنية','فني أول',8,437,61.18,3),
 ('فني ثالث','المجموعة الفنية','فني ثان',6,333,46.62,4),('فني رابع','المجموعة الفنية','فني ثالث',5,238,33.32,5),('فني خامس','المجموعة الفنية','فني رابع',5,209,29.26,6),
 ('رئيس كتاب','المجموعة المكتبية',null,null,694,97.16,1),('كاتب أول','المجموعة المكتبية','رئيس كتاب',6,543,76.02,2),('كاتب ثان','المجموعة المكتبية','كاتب أول',8,399,55.86,3),
 ('كاتب ثالث','المجموعة المكتبية','كاتب ثان',6,304,42.56,4),('كاتب رابع','المجموعة المكتبية','كاتب ثالث',5,234,32.76,5),('كاتب خامس','المجموعة المكتبية','كاتب رابع',5,200,28.0,6),
 ('حرفي أول','المجموعة الحرفية',null,null,545,76.3,1),('حرفي ثان','المجموعة الحرفية','حرفي أول',8,405,56.7,2),('حرفي ثالث','المجموعة الحرفية','حرفي ثان',6,304,42.56,3),
 ('حرفي رابع','المجموعة الحرفية','حرفي ثالث',5,238,33.32,4),('حرفي خامس','المجموعة الحرفية','حرفي رابع',5,190,26.6,5),
 ('معاون ثالث','مجموعة الخدمة المعاونة',null,null,361,50.54,1),('معاون رابع','مجموعة الخدمة المعاونة','معاون ثالث',8,266,37.24,2),
 ('معاون خامس','مجموعة الخدمة المعاونة','معاون رابع',5,234,32.76,3),('معاون سادس','مجموعة الخدمة المعاونة','معاون خامس',5,181,25.34,4)
on conflict (grade) do update set grp = excluded.grp, next_grade = excluded.next_grade, years = excluded.years, base = excluded.base, raise_2026 = excluded.raise_2026, ord = excluded.ord;

create table if not exists hr.rounds(
  id bigserial primary key, title text not null, cutoff date not null,
  show_due boolean not null default false,      -- إظهار «في انتظار الدرجة» للأعضاء المستوفين
  decided boolean not null default false,       -- صدر القرار (يُرفع شيت المعتمدين في المرحلة 2)
  created_at timestamptz not null default now());
create table if not exists hr.results(          -- المرحلة 2: المعتمدون من شيت القرار
  round_id bigint references hr.rounds on delete cascade, person_id uuid, to_grade text, effective date, hidden boolean not null default false,
  primary key (round_id, person_id));
insert into core.permissions(code, module, name) values ('promo.manage','hr','إدارة الترقيات') on conflict do nothing;
insert into core.role_permissions(role, permission) values ('BOARD','promo.manage'), ('SYS_ADMIN','promo.manage') on conflict do nothing;

-- موقف العضو من الترقية في تاريخ القطع
create or replace function hr.due(p uuid, cutoff date) returns jsonb language sql stable set search_path = hr, core, public as $$
  with g as (select to_value grade, effective_date since from core.person_movements where person_id = p and field = 'grade'
             order by effective_date desc, created_at desc limit 1)
  select jsonb_build_object('grade', g.grade, 'since', g.since, 'grp', l.grp, 'next', l.next_grade, 'years', l.years,
    'due', (g.since + make_interval(years => l.years))::date,
    'eligible', l.next_grade is not null and (g.since + make_interval(years => l.years))::date <= cutoff)
  from g left join hr.ladder l on l.grade = g.grade
$$;

create or replace function api.handle_promo(p_action text, p jsonb, uid uuid, pid uuid) returns jsonb
language plpgsql security definer set search_path = api, core, hr, public as $f$
#variable_conflict use_column
declare r hr.rounds; mgr boolean := core.can(uid, 'promo.manage') and exists (select 1 from core.users where id = uid and username is not null); d jsonb;
begin
  select * into r from hr.rounds order by id desc limit 1;
  if p_action = 'PROMO_MY' then
    if pid is null or r.id is null then return api.ok(jsonb_build_object('round', null)); end if;
    d := hr.due(pid, r.cutoff);
    return api.ok(jsonb_build_object('round', jsonb_build_object('title', r.title, 'cutoff', r.cutoff, 'decided', r.decided),
      'me', case when r.show_due and coalesce((d->>'eligible')::boolean, false) and core.state_at(pid,'member_state') = 'نشط' then d end,
      'won', (select jsonb_build_object('to', to_grade, 'eff', effective) from hr.results where round_id = r.id and person_id = pid)));
  end if;
  if not mgr then return api.err('غير مسموح.'); end if;
  if p_action = 'PROMO_ROUND_SAVE' then
    if (p->>'id') is null then insert into hr.rounds(title, cutoff) values (btrim(p->>'title'), (p->>'cutoff')::date) returning * into r;
    else update hr.rounds set title = btrim(p->>'title'), cutoff = (p->>'cutoff')::date, show_due = coalesce((p->>'show')::boolean, false) where id = (p->>'id')::bigint returning * into r; end if;
    return api.ok();
  elsif p_action = 'PROMO_ADMIN' then
    return api.ok(jsonb_build_object('round', case when r.id is null then null else to_jsonb(r) end, 'ladder', (select jsonb_agg(to_jsonb(l) order by grp, ord) from hr.ladder l),
      'items', case when r.id is null then '[]'::jsonb else coalesce((select jsonb_agg(x order by x->>'grp', x->>'grade', x->>'due') from (
        select hr.due(pe.id, r.cutoff) || jsonb_build_object('id', pe.id, 'name', pe.full_name, 'job', pe.job_id, 'wp', core.state_at(pe.id,'workplace')) x
        from core.persons pe where core.state_at(pe.id,'member_state') = 'نشط') q where (x->>'eligible')::boolean), '[]') end,
      'unknown', (select coalesce(jsonb_agg(distinct g), '[]') from (select distinct on (person_id) to_value g from core.person_movements where field='grade'
         order by person_id, effective_date desc, created_at desc) z where g not in (select grade from hr.ladder))));
  end if;
  return api.err('إجراء غير معروف.');
end $f$;

select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$or p_action like 'MED\_%' then$a$, $b$or p_action like 'MED\_%' or p_action like 'PROMO\_%' then$b$);
select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$    elsif p_action like 'MED\_%' then$a$,
  $b$    elsif p_action like 'PROMO\_%' then return api.handle_promo(p_action, p, uid, (s->>'pid')::uuid);
    elsif p_action like 'MED\_%' then$b$);
-- تصحيح: حالة العضو اسمها member_state (لاختيار شبكة GlobMed للمعاش تلقائياً)
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure, $a$core.state_at(pid, 'state') = 'معاش'$a$, $b$core.state_at(pid, 'member_state') = 'معاش'$b$);
revoke all on schema hr from public, anon, authenticated;
revoke all on all functions in schema hr from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;

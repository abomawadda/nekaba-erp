-- الترقيات الذكية: عند اعتماد درجة العضو رسمياً يتم تحديث درجته تلقائياً في سجل الحركات وملفه الشخصي وكشف الأعضاء (وعند إلغاء الاعتماد تُعاد الدرجة السابقة)
create or replace function api.handle_promo(p_action text, p jsonb, uid uuid, pid uuid) returns jsonb
language plpgsql security definer set search_path = api, core, hr, public as $f$
#variable_conflict use_column
declare
  r hr.rounds;
  mgr boolean := core.can(uid, 'promo.manage') and exists (select 1 from core.users where id = uid and username is not null);
  d jsonb;
  v_pid uuid;
  v_to text;
  v_eff date;
  v_cur text;
begin
  select * into r from hr.rounds order by id desc limit 1;
  if p_action = 'PROMO_MY' then
    if pid is null or r.id is null then return api.ok(jsonb_build_object('round', null)); end if;
    d := hr.due(pid, r.cutoff);
    return api.ok(jsonb_build_object('round', jsonb_build_object('title', r.title, 'cutoff', r.cutoff, 'decided', r.decided),
      'me', case when r.show_due and coalesce((d->>'eligible')::boolean, false) and core.state_at(pid,'member_state') = 'نشط' then d end,
      'won', (select jsonb_build_object('to', to_grade, 'eff', effective) from hr.results where round_id = r.id and person_id = pid and not hidden)));
  end if;
  if not mgr then return api.err('غير مسموح.'); end if;

  if p_action = 'PROMO_ROUND_SAVE' then
    if (p->>'id') is null then insert into hr.rounds(title, cutoff) values (btrim(p->>'title'), (p->>'cutoff')::date) returning * into r;
    else update hr.rounds set title = btrim(p->>'title'), cutoff = (p->>'cutoff')::date, show_due = coalesce((p->>'show')::boolean, false) where id = (p->>'id')::bigint returning * into r; end if;
    return api.ok();

  elsif p_action = 'PROMO_ADMIN' then
    return api.ok(jsonb_build_object(
      'round', case when r.id is null then null else to_jsonb(r) end,
      'ladder', (select jsonb_agg(to_jsonb(l) order by grp, ord) from hr.ladder l),
      'items', case when r.id is null then '[]'::jsonb else coalesce((select jsonb_agg(x order by x->>'grp', x->>'grade', x->>'due') from (
        select hr.due(pe.id, r.cutoff) || jsonb_build_object('id', pe.id, 'name', pe.full_name, 'job', pe.job_id, 'wp', core.state_at(pe.id,'workplace')) x
        from core.persons pe where core.state_at(pe.id,'member_state') = 'نشط'
          and not exists (select 1 from hr.results rs where rs.round_id = r.id and rs.person_id = pe.id and not rs.hidden)
      ) q where (x->>'eligible')::boolean), '[]') end,
      'approved', case when r.id is null then '[]'::jsonb else coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', pe.id, 'name', pe.full_name, 'job', pe.job_id, 'wp', core.state_at(pe.id,'workplace'),
          'grade', coalesce(
            (select m.from_value from core.person_movements m where m.person_id = pe.id and m.field = 'grade' and m.to_value = rs.to_grade order by m.effective_date desc, m.created_at desc limit 1),
            (hr.due(pe.id, r.cutoff)->>'grade')
          ),
          'since', (select m.effective_date from core.person_movements m where m.person_id = pe.id and m.field = 'grade' and m.to_value <> rs.to_grade order by m.effective_date desc, m.created_at desc limit 1),
          'to_grade', rs.to_grade, 'effective', rs.effective
        ) order by rs.to_grade, pe.job_id)
        from hr.results rs join core.persons pe on pe.id = rs.person_id
        where rs.round_id = r.id and not rs.hidden
      ), '[]') end,
      'unknown', (select coalesce(jsonb_agg(distinct g), '[]') from (select distinct on (person_id) to_value g from core.person_movements where field='grade'
         order by person_id, effective_date desc, created_at desc) z where g not in (select grade from hr.ladder))));

  elsif p_action = 'PROMO_APPROVE_TOGGLE' then
    if r.id is null then return api.err('لا توجد حركة ترقيات.'); end if;
    v_pid := (p->>'person_id')::uuid;
    v_to := btrim(coalesce(p->>'to_grade', ''));
    v_eff := coalesce((nullif(p->>'effective', ''))::date, r.cutoff);

    if coalesce((p->>'approve')::boolean, true) then
      if v_to = '' then return api.err('الدرجة المستحقة مطلوبة.'); end if;
      v_cur := core.state_at(v_pid, 'grade');
      insert into hr.results(round_id, person_id, to_grade, effective)
      values (r.id, v_pid, v_to, v_eff)
      on conflict (round_id, person_id) do update set to_grade = excluded.to_grade, effective = excluded.effective, hidden = false;

      -- تحديث درجة العضو تلقائياً في المسيرة والملف الشخصي وكشف الأعضاء
      if coalesce(v_cur, '') <> v_to and not exists (
        select 1 from core.person_movements
        where person_id = v_pid and field = 'grade' and to_value = v_to and decision_ref = r.title
      ) then
        insert into core.person_movements(person_id, kind, field, from_value, to_value, effective_date, decision_ref, notes, created_by)
        values (v_pid, 'ترقية', 'grade', v_cur, v_to, v_eff, r.title, 'اعتماد حركة الترقيات', uid::text);
      end if;

      update hr.rounds set decided = true where id = r.id;
    else
      select to_grade into v_to from hr.results where round_id = r.id and person_id = v_pid;
      delete from hr.results where round_id = r.id and person_id = v_pid;
      -- إرجاع درجة العضو السابقة بحذف حركة الترقية الآلية لنفس الحركة
      delete from core.person_movements
      where person_id = v_pid and field = 'grade' and notes = 'اعتماد حركة الترقيات'
        and decision_ref = r.title and (v_to is null or to_value = v_to);
      update hr.rounds set decided = exists(select 1 from hr.results where round_id = r.id and not hidden) where id = r.id;
    end if;
    return api.ok();
  end if;
  return api.err('إجراء غير معروف.');
end $f$;

revoke all on all functions in schema hr, api from public, anon, authenticated;

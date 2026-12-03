-- الترقيات (المرحلة 2): إرجاع قائمة المعتمدين للدرجات (hr.results) في PROMO_ADMIN وإتاحة اعتماد/إلغاء اعتماد المستحقين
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
    return api.ok(jsonb_build_object(
      'round', case when r.id is null then null else to_jsonb(r) end,
      'ladder', (select jsonb_agg(to_jsonb(l) order by grp, ord) from hr.ladder l),
      'items', case when r.id is null then '[]'::jsonb else coalesce((select jsonb_agg(x order by x->>'grp', x->>'grade', x->>'due') from (
        select hr.due(pe.id, r.cutoff) || jsonb_build_object('id', pe.id, 'name', pe.full_name, 'job', pe.job_id, 'wp', core.state_at(pe.id,'workplace')) x
        from core.persons pe where core.state_at(pe.id,'member_state') = 'نشط') q where (x->>'eligible')::boolean), '[]') end,
      'approved', case when r.id is null then '[]'::jsonb else coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', pe.id, 'name', pe.full_name, 'job', pe.job_id, 'wp', core.state_at(pe.id,'workplace'),
          'grade', (hr.due(pe.id, r.cutoff)->>'grade'), 'since', (hr.due(pe.id, r.cutoff)->>'since'),
          'to_grade', rs.to_grade, 'effective', rs.effective
        ) order by rs.to_grade, pe.job_id)
        from hr.results rs join core.persons pe on pe.id = rs.person_id
        where rs.round_id = r.id and not rs.hidden
      ), '[]') end,
      'unknown', (select coalesce(jsonb_agg(distinct g), '[]') from (select distinct on (person_id) to_value g from core.person_movements where field='grade'
         order by person_id, effective_date desc, created_at desc) z where g not in (select grade from hr.ladder))));
  elsif p_action = 'PROMO_APPROVE_TOGGLE' then
    if r.id is null then return api.err('لا توجد حركة ترقيات.'); end if;
    if coalesce((p->>'approve')::boolean, true) then
      insert into hr.results(round_id, person_id, to_grade, effective)
      values (r.id, (p->>'person_id')::uuid, btrim(p->>'to_grade'), coalesce((nullif(p->>'effective',''))::date, r.cutoff))
      on conflict (round_id, person_id) do update set to_grade = excluded.to_grade, effective = excluded.effective, hidden = false;
      update hr.rounds set decided = true where id = r.id;
    else
      delete from hr.results where round_id = r.id and person_id = (p->>'person_id')::uuid;
      update hr.rounds set decided = exists(select 1 from hr.results where round_id = r.id and not hidden) where id = r.id;
    end if;
    return api.ok();
  end if;
  return api.err('إجراء غير معروف.');
end $f$;

revoke all on all functions in schema hr, api from public, anon, authenticated;

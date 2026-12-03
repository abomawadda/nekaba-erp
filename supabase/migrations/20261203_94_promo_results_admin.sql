-- الترقيات (المرحلة 2): إرجاع قائمة المعتمدين للدرجات (hr.results) في PROMO_ADMIN وإتاحة اعتماد/إلغاء اعتماد المستحقين
do $$
begin
  if position('approved' in pg_get_functiondef('api.handle_promo(text,jsonb,uuid,uuid)'::regprocedure)) = 0 then
    perform core.patch_function(
      'api.handle_promo(text,jsonb,uuid,uuid)'::regprocedure,
      $a$      'unknown', (select coalesce(jsonb_agg(distinct g), '[]') from (select distinct on (person_id) to_value g from core.person_movements where field='grade'
         order by person_id, effective_date desc, created_at desc) z where g not in (select grade from hr.ladder))));$a$,
      $b$      'approved', case when r.id is null then '[]'::jsonb else coalesce((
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
    return api.ok();$b$
    );
  end if;
end $$;

revoke all on all functions in schema hr, api from public, anon, authenticated;

-- الترقيات (المرحلة 3): الاعتماد الجماعي بالأرقام الوظيفية + التمييز بين رقم/تاريخ الأمر الإداري وتاريخ بدء الدرجة + حساب الاستحقاق حتى أي تاريخ + إلغاء الاعتماد بدقة
alter table hr.results
  add column if not exists decision_no text,
  add column if not exists decision_date date,
  add column if not exists movement_id uuid;

create or replace function api.handle_promo(p_action text, p jsonb, uid uuid, pid uuid) returns jsonb
language plpgsql security definer set search_path = api, core, hr, public as $f$
#variable_conflict use_column
declare
  r hr.rounds;
  mgr boolean := core.can(uid, 'promo.manage') and exists (select 1 from core.users where id = uid and username is not null);
  d jsonb;
  v_as_of date;
  v_pid uuid;
  v_to text;
  v_eff date;
  v_dec_no text;
  v_dec_date date;
  v_dec_ref text;
  v_cur text;
  v_mov_id uuid;
  v_old_mov uuid;
  v_job text;
  v_jobs text[];
  v_pe record;
  v_cnt int := 0;
  v_ok jsonb := '[]'::jsonb;
  v_nf jsonb := '[]'::jsonb;
  v_skip jsonb := '[]'::jsonb;
  v_found jsonb := '[]'::jsonb;
begin
  select * into r from hr.rounds order by id desc limit 1;
  if p_action = 'PROMO_MY' then
    if pid is null or r.id is null then return api.ok(jsonb_build_object('round', null)); end if;
    d := hr.due(pid, r.cutoff);
    return api.ok(jsonb_build_object(
      'round', jsonb_build_object('title', r.title, 'cutoff', r.cutoff, 'decided', r.decided),
      'me', case when r.show_due and coalesce((d->>'eligible')::boolean, false) and core.state_at(pid,'member_state') = 'نشط' then d end,
      'won', (select jsonb_build_object('to', to_grade, 'eff', effective, 'dec_no', decision_no, 'dec_date', decision_date)
              from hr.results where round_id = r.id and person_id = pid and not hidden)));
  end if;
  if not mgr then return api.err('غير مسموح.'); end if;

  if p_action = 'PROMO_ROUND_SAVE' then
    if (p->>'id') is null then
      insert into hr.rounds(title, cutoff) values (btrim(p->>'title'), (p->>'cutoff')::date) returning * into r;
    else
      update hr.rounds set title = btrim(p->>'title'), cutoff = (p->>'cutoff')::date, show_due = coalesce((p->>'show')::boolean, false)
      where id = (p->>'id')::bigint returning * into r;
    end if;
    return api.ok();

  elsif p_action = 'PROMO_ADMIN' then
    v_as_of := coalesce(nullif(btrim(coalesce(p->>'as_of', '')), '')::date, r.cutoff);
    return api.ok(jsonb_build_object(
      'round', case when r.id is null then null else to_jsonb(r) end,
      'as_of', v_as_of,
      'ladder', (select jsonb_agg(to_jsonb(l) order by grp, ord) from hr.ladder l),
      'items', case when r.id is null then '[]'::jsonb else coalesce((select jsonb_agg(x order by x->>'grp', x->>'grade', x->>'due') from (
        select hr.due(pe.id, v_as_of) || jsonb_build_object('id', pe.id, 'name', pe.full_name, 'job', pe.job_id, 'wp', core.state_at(pe.id,'workplace')) x
        from core.persons pe where core.state_at(pe.id,'member_state') = 'نشط'
          and not exists (select 1 from hr.results rs where rs.round_id = r.id and rs.person_id = pe.id and not rs.hidden)
      ) q where (x->>'eligible')::boolean), '[]') end,
      'approved', case when r.id is null then '[]'::jsonb else coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', pe.id, 'name', pe.full_name, 'job', pe.job_id, 'wp', core.state_at(pe.id,'workplace'),
          'grade', coalesce(
            (select m.from_value from core.person_movements m where m.id = rs.movement_id),
            (select m.from_value from core.person_movements m where m.person_id = pe.id and m.field = 'grade' and m.to_value = rs.to_grade order by m.effective_date desc, m.created_at desc limit 1),
            (hr.due(pe.id, v_as_of)->>'grade')
          ),
          'since', (select m.effective_date from core.person_movements m where m.person_id = pe.id and m.field = 'grade' and (rs.movement_id is null or m.id <> rs.movement_id) and m.to_value <> rs.to_grade order by m.effective_date desc, m.created_at desc limit 1),
          'to_grade', rs.to_grade,
          'effective', rs.effective,
          'decision_no', rs.decision_no,
          'decision_date', rs.decision_date
        ) order by rs.to_grade, pe.job_id)
        from hr.results rs join core.persons pe on pe.id = rs.person_id
        where rs.round_id = r.id and not rs.hidden
      ), '[]') end,
      'unknown', (select coalesce(jsonb_agg(distinct g), '[]') from (select distinct on (person_id) to_value g from core.person_movements where field='grade'
         order by person_id, effective_date desc, created_at desc) z where g not in (select grade from hr.ladder))));

  elsif p_action = 'PROMO_LOOKUP_JOBS' then
    v_jobs := array(
      select distinct btrim(translate(x, '٠١٢٣٤٥٦٧٨٩', '0123456789'))
      from jsonb_array_elements_text(coalesce(p->'job_ids', '[]'::jsonb)) as t(x)
      where btrim(x) <> ''
    );
    foreach v_job in array coalesce(v_jobs, '{}') loop
      select pe.id, pe.full_name, pe.job_id, core.state_at(pe.id, 'workplace') as wp,
             core.state_at(pe.id, 'grade') as grade, core.state_at(pe.id, 'member_state') as st,
             l.next_grade
      into v_pe
      from core.persons pe
      left join hr.ladder l on l.grade = core.state_at(pe.id, 'grade')
      where btrim(translate(coalesce(pe.job_id, ''), '٠١٢٣٤٥٦٧٨٩', '0123456789')) = v_job
      limit 1;
      if v_pe.id is null then
        v_nf := v_nf || to_jsonb(v_job);
      else
        v_found := v_found || jsonb_build_object(
          'id', v_pe.id, 'job', v_pe.job_id, 'name', v_pe.full_name, 'wp', v_pe.wp,
          'grade', v_pe.grade, 'next', v_pe.next_grade, 'state', v_pe.st,
          'already', exists(select 1 from hr.results rs where r.id is not null and rs.round_id = r.id and rs.person_id = v_pe.id and not rs.hidden)
        );
      end if;
    end loop;
    return api.ok(jsonb_build_object('found', v_found, 'not_found', v_nf));

  elsif p_action = 'PROMO_APPROVE_TOGGLE' then
    if r.id is null then return api.err('لا توجد حركة ترقيات.'); end if;
    v_pid := (p->>'person_id')::uuid;
    v_to := btrim(coalesce(p->>'to_grade', ''));
    v_eff := coalesce(nullif(btrim(coalesce(p->>'effective', '')), '')::date, r.cutoff);
    v_dec_no := nullif(btrim(coalesce(p->>'decision_no', '')), '');
    v_dec_date := nullif(btrim(coalesce(p->>'decision_date', '')), '')::date;

    if coalesce((p->>'approve')::boolean, true) then
      if v_to = '' then return api.err('الدرجة المستحقة مطلوبة.'); end if;
      v_dec_ref := case
        when v_dec_no is not null and v_dec_date is not null then 'أمر إداري رقم ' || v_dec_no || ' بتاريخ ' || to_char(v_dec_date, 'YYYY/MM/DD')
        when v_dec_no is not null then 'أمر إداري رقم ' || v_dec_no
        when v_dec_date is not null then 'أمر إداري بتاريخ ' || to_char(v_dec_date, 'YYYY/MM/DD')
        else r.title
      end;

      select movement_id into v_old_mov from hr.results where round_id = r.id and person_id = v_pid;
      if v_old_mov is not null and exists (select 1 from core.person_movements where id = v_old_mov) then
        update core.person_movements
        set to_value = v_to, effective_date = v_eff, decision_ref = v_dec_ref
        where id = v_old_mov;
        v_mov_id := v_old_mov;
      else
        v_cur := core.state_at(v_pid, 'grade');
        if coalesce(v_cur, '') <> v_to then
          insert into core.person_movements(person_id, kind, field, from_value, to_value, effective_date, decision_ref, notes, created_by)
          values (v_pid, 'ترقية', 'grade', v_cur, v_to, v_eff, v_dec_ref, 'اعتماد حركة الترقيات', uid::text)
          returning id into v_mov_id;
        end if;
      end if;

      insert into hr.results(round_id, person_id, to_grade, effective, decision_no, decision_date, movement_id, hidden)
      values (r.id, v_pid, v_to, v_eff, v_dec_no, v_dec_date, v_mov_id, false)
      on conflict (round_id, person_id) do update
      set to_grade = excluded.to_grade,
          effective = excluded.effective,
          decision_no = excluded.decision_no,
          decision_date = excluded.decision_date,
          movement_id = coalesce(excluded.movement_id, hr.results.movement_id),
          hidden = false;

      update hr.rounds set decided = true where id = r.id;
    else
      select to_grade, movement_id into v_to, v_mov_id from hr.results where round_id = r.id and person_id = v_pid;
      delete from hr.results where round_id = r.id and person_id = v_pid;
      if v_mov_id is not null then
        delete from core.person_movements where id = v_mov_id;
      else
        delete from core.person_movements
        where person_id = v_pid and field = 'grade' and notes = 'اعتماد حركة الترقيات'
          and (v_to is null or to_value = v_to);
      end if;
      update hr.rounds set decided = exists(select 1 from hr.results where round_id = r.id and not hidden) where id = r.id;
    end if;
    return api.ok();

  elsif p_action = 'PROMO_BATCH_APPROVE' then
    if r.id is null then return api.err('لا توجد حركة ترقيات.'); end if;
    v_to := nullif(btrim(coalesce(p->>'to_grade', '')), '');
    v_eff := coalesce(nullif(btrim(coalesce(p->>'effective', '')), '')::date, r.cutoff);
    v_dec_no := nullif(btrim(coalesce(p->>'decision_no', '')), '');
    v_dec_date := nullif(btrim(coalesce(p->>'decision_date', '')), '')::date;
    v_dec_ref := case
      when v_dec_no is not null and v_dec_date is not null then 'أمر إداري رقم ' || v_dec_no || ' بتاريخ ' || to_char(v_dec_date, 'YYYY/MM/DD')
      when v_dec_no is not null then 'أمر إداري رقم ' || v_dec_no
      when v_dec_date is not null then 'أمر إداري بتاريخ ' || to_char(v_dec_date, 'YYYY/MM/DD')
      else r.title
    end;

    v_jobs := array(
      select distinct btrim(translate(x, '٠١٢٣٤٥٦٧٨٩', '0123456789'))
      from jsonb_array_elements_text(coalesce(p->'job_ids', '[]'::jsonb)) as t(x)
      where btrim(x) <> ''
    );
    if coalesce(array_length(v_jobs, 1), 0) = 0 then
      return api.err('أدخل رقماً وظيفياً واحداً على الأقل.');
    end if;

    foreach v_job in array v_jobs loop
      select pe.id, pe.full_name, pe.job_id into v_pe
      from core.persons pe
      where btrim(translate(coalesce(pe.job_id, ''), '٠١٢٣٤٥٦٧٨٩', '0123456789')) = v_job
      limit 1;

      if v_pe.id is null then
        v_nf := v_nf || to_jsonb(v_job);
        continue;
      end if;

      v_pid := v_pe.id;
      v_old_mov := null;
      v_mov_id := null;
      select movement_id into v_old_mov from hr.results where round_id = r.id and person_id = v_pid;

      if v_old_mov is not null and exists (select 1 from core.person_movements where id = v_old_mov) then
        select from_value into v_cur from core.person_movements where id = v_old_mov;
      else
        v_cur := core.state_at(v_pid, 'grade');
      end if;

      -- تحديد الدرجة المعتمدة: إما المحددة يدوياً أو الدرجة التالية تلقائياً من جدول الترقيات
      d := jsonb_build_object('target', coalesce(v_to, (select next_grade from hr.ladder where grade = v_cur)));
      if coalesce(d->>'target', '') = '' then
        v_skip := v_skip || jsonb_build_object('job', v_pe.job_id, 'name', v_pe.full_name, 'reason', 'لا توجد درجة تالية تلقائية — حدد الدرجة يدوياً');
        continue;
      end if;

      if v_old_mov is not null and exists (select 1 from core.person_movements where id = v_old_mov) then
        update core.person_movements
        set to_value = d->>'target', effective_date = v_eff, decision_ref = v_dec_ref
        where id = v_old_mov;
        v_mov_id := v_old_mov;
      elsif coalesce(v_cur, '') <> (d->>'target') then
        insert into core.person_movements(person_id, kind, field, from_value, to_value, effective_date, decision_ref, notes, created_by)
        values (v_pid, 'ترقية', 'grade', v_cur, d->>'target', v_eff, v_dec_ref, 'اعتماد حركة الترقيات', uid::text)
        returning id into v_mov_id;
      end if;

      insert into hr.results(round_id, person_id, to_grade, effective, decision_no, decision_date, movement_id, hidden)
      values (r.id, v_pid, d->>'target', v_eff, v_dec_no, v_dec_date, v_mov_id, false)
      on conflict (round_id, person_id) do update
      set to_grade = excluded.to_grade,
          effective = excluded.effective,
          decision_no = excluded.decision_no,
          decision_date = excluded.decision_date,
          movement_id = coalesce(excluded.movement_id, hr.results.movement_id),
          hidden = false;

      v_cnt := v_cnt + 1;
      v_ok := v_ok || jsonb_build_object('job', v_pe.job_id, 'name', v_pe.full_name, 'to', d->>'target');
    end loop;

    if v_cnt > 0 then
      update hr.rounds set decided = true where id = r.id;
    end if;

    return api.ok(jsonb_build_object('approved', v_cnt, 'ok', v_ok, 'not_found', v_nf, 'skipped', v_skip));
  end if;

  return api.err('إجراء غير معروف.');
end $f$;

revoke all on all functions in schema hr, api from public, anon, authenticated;

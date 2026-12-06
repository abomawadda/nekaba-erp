-- التحديث التلقائي لحالات المعاش القانوني (سن 60): تحويل أي عضو نشط بلغ تاريخ معاشه القانوني إلى «معاش» وإلغاء حالة «نشط»
create or replace function core.sync_legal_retirements(p_actor text default 'SYSTEM')
returns jsonb language plpgsql as $$
declare
  v_today date := (now() at time zone 'Africa/Cairo')::date;
  v_rec record;
  v_cnt int := 0;
  v_names text[] := '{}';
  v_usr record;
begin
  -- استكمال تاريخ المعاش تلقائياً لمن لديه تاريخ ميلاد (من الرقم القومي) وليس له تاريخ معاش مسجّل
  update core.persons
  set retirement_date = (birth_date + interval '60 years')::date
  where retirement_date is null and birth_date is not null;

  -- تحويل كل عضو حالته الحالية نشط/موقوف/إجازة وبلغ تاريخ المعاش القانوني (<= اليوم بتوقيت القاهرة) إلى «معاش»
  for v_rec in
    select p.id, p.full_name,
      coalesce(p.retirement_date, (p.birth_date + interval '60 years')::date) as ret_date,
      core.state_at(p.id, 'member_state', v_today) as cur_state
    from core.persons p
    where coalesce(p.retirement_date, (p.birth_date + interval '60 years')::date) <= v_today
      and core.state_at(p.id, 'member_state', v_today) in ('نشط', 'موقوف', 'إجازة بدون أجر')
  loop
    insert into core.person_movements(person_id, kind, field, from_value, to_value, effective_date, notes, created_by)
    values (v_rec.id, 'إحالة للمعاش', 'member_state', v_rec.cur_state, 'معاش', v_rec.ret_date, 'تحويل تلقائي لبلوغ سن المعاش القانوني', p_actor);

    for v_usr in select id from core.users where person_id = v_rec.id loop
      perform api.sync_member_role(v_usr.id, v_rec.id);
    end loop;

    v_cnt := v_cnt + 1;
    v_names := array_append(v_names, v_rec.full_name);
  end loop;

  return jsonb_build_object('updated', v_cnt, 'names', to_jsonb(v_names));
end $$;

-- تنفيذ التحديث التلقائي مرة فورية على البيانات الحالية
select core.sync_legal_retirements('MIGRATION_98');

revoke all on all functions in schema core, api from public, anon, authenticated;

-- (1) مسار خادمي RETIRE_SYNC: تحويل المستوفين للمعاش القانوني في معاملة واحدة بدلاً من حلقة طلبات من المتصفح.
-- (2) الاعتماد الجماعي للترقيات: تخطّي من حالته الحالية ليست «نشط» (معاش/موقوف/…) مع ذكر السبب.
do $$
begin
  if position('RETIRE_SYNC' in pg_get_functiondef('api.handle_core(text,jsonb,jsonb)'::regprocedure)) = 0 then
    perform core.patch_function('api.handle_core(text,jsonb,jsonb)'::regprocedure,
      $a$  elsif p_action = 'ADD_MOVEMENT' then$a$,
      $b$  elsif p_action = 'RETIRE_SYNC' then
    if not core.can(uid,'profile.movement') then return api.err('غير مسموح.'); end if;
    return api.ok(core.sync_legal_retirements(uid::text));

  elsif p_action = 'ADD_MOVEMENT' then$b$);
  end if;

  if position('ليس عضواً نشطاً' in pg_get_functiondef('api.handle_promo(text,jsonb,uuid,uuid)'::regprocedure)) = 0 then
    perform core.patch_function('api.handle_promo(text,jsonb,uuid,uuid)'::regprocedure,
      $a$v_pid := v_pe.id;$a$,
      $b$v_pid := v_pe.id;
      if core.state_at(v_pid, 'member_state') is distinct from 'نشط'
         and not exists (select 1 from hr.results where round_id = r.id and person_id = v_pid) then
        v_skip := v_skip || jsonb_build_object('job', v_pe.job_id, 'name', v_pe.full_name,
          'reason', 'ليس عضواً نشطاً (الحالة: ' || coalesce(core.state_at(v_pid, 'member_state'), '—') || ')');
        continue;
      end if;$b$);
  end if;
end $$;

revoke all on all functions in schema core, api, hr from public, anon, authenticated;

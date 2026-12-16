-- Omit these fields from live and archived report responses. Preserve the underlying records.
select core.patch_function('api.handle_reports(text,jsonb,uuid)'::regprocedure,
  $a$jsonb_build_object('report', v_d, 'live', v_m >=$a$,
  $b$jsonb_build_object('report', v_d - 'caps' - 'dues' - 'integrity', 'live', v_m >=$b$);
revoke all on all functions in schema api from public, anon, authenticated;

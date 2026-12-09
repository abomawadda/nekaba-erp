-- 159 — فصل عدد المحجوز (booked) عن علم الظهور (active) في لوحة المسئول
select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$          'active', activities.dvb_active(i.id),$a$,
  $b$          'booked', activities.dvb_active(i.id),$b$);
revoke all on all functions in schema api from public, anon, authenticated;

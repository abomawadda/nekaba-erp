-- حجز الأجهزة: عمليات DVB_ لم تكن تمر من بوابة التوجيه الخارجية في api.handle (158 أضاف الفرع الداخلي فقط) ⇒ «عملية غير معروفة»
select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$or p_action like 'GRT\_%' or p_action like 'DEV\_%' or p_action like 'REP\_%'$a$,
  $b$or p_action like 'GRT\_%' or p_action like 'DEV\_%' or p_action like 'DVB\_%' or p_action like 'REP\_%'$b$);

revoke all on all functions in schema api from public, anon, authenticated;

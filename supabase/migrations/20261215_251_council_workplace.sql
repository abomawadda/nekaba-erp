-- 251: «مجلسك» — إظهار مكان عمل عضو المجلس ضمن بيانات التواصل
select core.patch_function('api.handle_council(text,jsonb,uuid,uuid)'::regprocedure,
 $a$'email', nullif(btrim(pr.email), ''),$a$,
 $b$'email', nullif(btrim(pr.email), ''), 'workplace', (select nullif(btrim(pc.workplace), '') from core.person_current pc where pc.id = s.person_id),$b$);
revoke all on all functions in schema api from public, anon, authenticated;

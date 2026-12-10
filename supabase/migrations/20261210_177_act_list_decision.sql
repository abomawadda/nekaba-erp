-- 177: سند القرار (رقمه ونصه) يظهر للأعضاء في قائمة الأنشطة
select core.patch_function('api.handle_activities(text,jsonb,uuid,uuid)'::regprocedure,
  $a$        'myStatus', (select status from activities.bookings where activity_id = ac.id and person_id = pid and status <> 'ملغى'))$a$,
  $b$        'myStatus', (select status from activities.bookings where activity_id = ac.id and person_id = pid and status <> 'ملغى'),
        'decision', (select jsonb_build_object('decision_no', d.decision_no, 'text', d.text) from governance.decisions d where d.id = ac.decision_id))$b$);
revoke all on all functions in schema api from public, anon, authenticated;

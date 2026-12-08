-- 137: ربط توزيع النشاط السابق بقرار مجلس (decision_id) يُنقل لكل قيد في سجل المزايا
alter table benefits.past_events add column if not exists decision_id uuid references governance.decisions(id);
select core.patch_function('api.ben_dist(text,jsonb,uuid)'::regprocedure,
  $a$      insert into benefits.past_events(title, kind, category, event_date, decision_ref, notes, created_by)
      values (btrim(x->>'title'), x->>'kind', btrim(x->>'category'), (x->>'date')::date, nullif(btrim(coalesce(x->>'decision','')),''), nullif(btrim(coalesce(x->>'notes','')),''), v_user)$a$,
  $b$      if nullif(x->>'decisionId','') is not null and not exists (select 1 from governance.decisions where id = (x->>'decisionId')::uuid) then return api.err('القرار غير موجود.'); end if;
      insert into benefits.past_events(title, kind, category, event_date, decision_ref, notes, created_by, decision_id)
      values (btrim(x->>'title'), x->>'kind', btrim(x->>'category'), (x->>'date')::date, nullif(btrim(coalesce(x->>'decision','')),''), nullif(btrim(coalesce(x->>'notes','')),''), v_user,
              nullif(x->>'decisionId','')::uuid)$b$);
select core.patch_function('api.ben_dist(text,jsonb,uuid)'::regprocedure,
  $a$           ev.title || coalesce(' — ' || ev.decision_ref, ''), null, nullif(x->>'note',''))$a$,
  $b$           ev.title || coalesce(' — ' || ev.decision_ref, ''), ev.decision_id, nullif(x->>'note',''))$b$);
revoke all on all functions in schema api from public, anon, authenticated;

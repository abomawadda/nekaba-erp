-- 175: حجز أكثر من وحدة من نفس الجهاز (qty) — كل وحدة طلب مستقل بتوقيته (clock_timestamp)
-- فالوحدة الإضافية لاحقاً تُرتَّب بعد من حجز قبلها.
do $do$
declare d text := pg_get_functiondef('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure); a text; b text;
begin
  a := $a$rq activities.dvb_requests; v_rq2 activities.dvb_requests;$a$;
  b := $b$rq activities.dvb_requests; v_rq2 activities.dvb_requests; k int; v_ids jsonb := '[]';$b$;
  if position(a in d)=0 then raise exception 'anchor missing: %', left(a,60); end if;
  d := replace(d, a, b);
  a := $a$    if n >= activities.dvb_limit(v_person) then return api.err($a$;
  b := $b$    if nullif(p->>'qty','') is not null and (p->>'qty')::int > 1 then p := p || jsonb_build_object('again', true); end if;
    if n + greatest(1, least(coalesce(nullif(p->>'qty','')::int,1), 10)) > activities.dvb_limit(v_person) then return api.err(case when n > 0 and n < activities.dvb_limit(v_person) then 'يمكنك حجز ' || (activities.dvb_limit(v_person) - n) || ' فقط إضافية. ' else '' end || $b$;
  if position(a in d)=0 then raise exception 'anchor missing: %', left(a,60); end if;
  d := replace(d, a, b);
  a := $a$    v_st := case when activities.dvb_active(v_item.id) < v_item.quantity then 'طلب' else 'انتظار' end;
    select e into r$a$;
  b := $b$    for k in 1 .. greatest(1, least(coalesce(nullif(p->>'qty','')::int,1), 10)) loop
    v_st := case when activities.dvb_active(v_item.id) < v_item.quantity then 'طلب' else 'انتظار' end;
    select e into r$b$;
  if position(a in d)=0 then raise exception 'anchor missing: %', left(a,60); end if;
  d := replace(d, a, b);
  a := $a$    if coalesce((p->>'agree')::boolean, false) then update activities.dvb_requests set agreed_at = now() where id = v_id; end if;
    if v_person <> pid then$a$;
  b := $b$    if coalesce((p->>'agree')::boolean, false) then update activities.dvb_requests set agreed_at = now() where id = v_id; end if;
    v_ids := v_ids || api.dvb_req_json(v_id, false);
    end loop;
    if v_person <> pid then$b$;
  if position(a in d)=0 then raise exception 'anchor missing: %', left(a,60); end if;
  d := replace(d, a, b);
  a := $a$    return api.ok(jsonb_build_object('request', api.dvb_req_json(v_id, false)));

  elsif p_action = 'DVB_CANCEL_MY'$a$;
  b := $b$    return api.ok(jsonb_build_object('request', api.dvb_req_json(v_id, false), 'requests', v_ids));

  elsif p_action = 'DVB_CANCEL_MY'$b$;
  if position(a in d)=0 then raise exception 'anchor missing: %', left(a,60); end if;
  d := replace(d, a, b);
  execute d;
end $do$;
revoke all on all functions in schema api from public, anon, authenticated;
-- الحد الأقصى للعضو ضمن DVB_OFFERS ليعرض الواجهة «يمكنك حجز حتى N»
select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$      'myCount', (select count(*)$a$,
  $b$      'myLimit', case when pid is null then null else activities.dvb_limit(pid) end,
      'myCount', (select count(*)$b$);
revoke all on all functions in schema api from public, anon, authenticated;

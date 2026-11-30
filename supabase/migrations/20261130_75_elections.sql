-- إدارة العملية الانتخابية: كل الدورات (السابقة/الجارية/القادمة) + المرشحون والنتائج
-- التعديل مسموح للدورة الجارية والمخططة فقط؛ المنتهية قراءة.
create or replace function api.handle_elections(p_action text, p jsonb, uid uuid) returns jsonb
language plpgsql security definer set search_path = api, core, governance, public as $f$
declare t governance.terms; pid uuid; cid uuid;
begin
  if not core.can(uid, 'governance.manage') then return api.err('غير مسموح.'); end if;

  if p_action = 'ELEC_TERMS' then
    return jsonb_build_object('success', true, 'items', coalesce((select jsonb_agg(api.term_json(x.id)
      order by x.start_date desc) from governance.terms x), '[]'));
  end if;

  if p_action in ('ELEC_SAVE_CAND', 'ELEC_DEL_CAND') then
    if p_action = 'ELEC_DEL_CAND' then
      select t2.* into t from governance.candidates c join governance.terms t2 on t2.id = c.term_id where c.id = (p->>'id')::uuid;
    else
      select * into t from governance.terms where id = (p->>'termId')::uuid;
    end if;
    if t.id is null then return api.err('الدورة غير موجودة.'); end if;
    if t.status = 'منتهية' then return api.err('الدورة منتهية — لا يُعدَّل مرشحوها.'); end if;

    if p_action = 'ELEC_DEL_CAND' then
      delete from governance.candidates where id = (p->>'id')::uuid;
      return jsonb_build_object('success', true);
    end if;

    select id into pid from core.persons where job_id = trim(p->>'jobId');
    if pid is null then return api.err('لا يوجد عضو بهذا الرقم الوظيفي.'); end if;
    if nullif(p->>'nomination_date','') is not null and t.election_date is not null and (p->>'nomination_date')::date > t.election_date then
      return api.err('تاريخ الترشح لا يكون بعد تاريخ الانتخاب.'); end if;
    cid := nullif(p->>'id','')::uuid;
    if cid is null then
      insert into governance.candidates(term_id, person_id, position, nomination_date, votes, rank, result, notes)
      values (t.id, pid, coalesce(nullif(p->>'position',''), 'عضو'), nullif(p->>'nomination_date','')::date,
              nullif(p->>'votes','')::int, nullif(p->>'rank','')::int, nullif(p->>'result',''), nullif(p->>'notes',''));
    else
      update governance.candidates set person_id = pid, position = coalesce(nullif(p->>'position',''), 'عضو'),
        nomination_date = nullif(p->>'nomination_date','')::date, votes = nullif(p->>'votes','')::int,
        rank = nullif(p->>'rank','')::int, result = nullif(p->>'result',''), notes = nullif(p->>'notes','')
      where id = cid and term_id = t.id;
    end if;
    return jsonb_build_object('success', true, 'term', api.term_json(t.id));
  end if;
  return api.err('إجراء غير معروف.');
exception when unique_violation then return api.err('العضو مرشح بالفعل لنفس المنصب في هذه الدورة.');
  when others then return api.err(sqlerrm);
end $f$;

select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$elsif p_action like 'GOV\_%' then return api.handle_governance(p_action, p, uid);$a$,
  $b$elsif p_action like 'ELEC\_%' then return api.handle_elections(p_action, p, uid);
    elsif p_action like 'GOV\_%' then return api.handle_governance(p_action, p, uid);$b$);

-- المرشحون: تفاصيل إضافية للعرض والتعديل
select core.patch_function('api.term_json(uuid)'::regprocedure,
  $a$'position', c.position, 'votes', c.votes, 'rank', c.rank, 'result', c.result)$a$,
  $b$'position', c.position, 'votes', c.votes, 'rank', c.rank, 'result', c.result, 'nomination_date', c.nomination_date, 'notes', c.notes, 'workplace', core.state_at(p.id,'workplace'))$b$);

revoke all on all functions in schema api from public, anon, authenticated;

-- إدخال ELEC_ في بوابة الجلسة
select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$or p_action like 'TKT\_%' or p_action like 'ACTV\_%' then$a$,
  $b$or p_action like 'TKT\_%' or p_action like 'ACTV\_%' or p_action like 'ELEC\_%' then$b$);
revoke all on all functions in schema api from public, anon, authenticated;

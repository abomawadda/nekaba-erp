-- Cover both clean installs and production, where 264 already limits BOARD_ME.
do $$
begin
  if strpos(pg_get_functiondef('api.handle_board_me(text,jsonb,uuid,uuid)'::regprocedure),
            $s$m.status <> 'بانتظار التأكيد' or core.is_admin(uid)$s$) = 0 then
    perform core.patch_function('api.handle_board_me(text,jsonb,uuid,uuid)'::regprocedure,
      $a$where m.term_id = seat.term_id), '[]'),$a$,
      $b$where m.term_id = seat.term_id and (m.status <> 'بانتظار التأكيد' or core.is_admin(uid))), '[]'),$b$);
  end if;
end $$;
select core.patch_function('api.handle_board_me(text,jsonb,uuid,uuid)'::regprocedure,
  $a$where m.term_id = seat.term_id and x.status$a$,
  $b$where m.term_id = seat.term_id and (m.status <> 'بانتظار التأكيد' or core.is_admin(uid)) and x.status$b$);

select core.patch_function('api.handle_reports(text,jsonb,uuid)'::regprocedure,
  $a$    if p_action = 'REP_BOARD_MONTHS' then$a$,
  $b$    if coalesce((p->>'asMember')::boolean,false) or
        (not coalesce(core.is_admin(uid),false) and exists (
          select 1 from core.users u where u.id = uid and governance.board_role_at(u.person_id, (now() at time zone 'Africa/Cairo')::date) is not null
        )) then
      if p_action = 'REP_BOARD_MONTHS' then
        return api.ok(jsonb_build_object('items', '[]'::jsonb));
      end if;
      p := jsonb_build_object('month', to_char(now() at time zone 'Africa/Cairo','YYYY-MM'));
    end if;
    if p_action = 'REP_BOARD_MONTHS' then$b$);

-- Keep scheduled votes usable. Pending confirmation is a distinct meeting state.
select core.patch_function('api.handle_bvote(text,jsonb,uuid,uuid)'::regprocedure,
  $a$from governance.meetings m where m.status <> 'ملغى' and$a$,
  $b$from governance.meetings m where m.status <> 'ملغى'
          and (m.status <> 'بانتظار التأكيد' or core.is_admin(uid)) and$b$);
select core.patch_function('api.handle_bvote(text,jsonb,uuid,uuid)'::regprocedure,
  $a$where v.status = 'مفتوح'
          and not exists$a$,
  $b$where v.status = 'مفتوح'
          and exists (select 1 from governance.meetings mm where mm.id = v.meeting_id and (mm.status <> 'بانتظار التأكيد' or core.is_admin(uid)))
          and not exists$b$);
select core.patch_function('api.handle_bvote(text,jsonb,uuid,uuid)'::regprocedure,
  $a$  if p_action = 'BVOTE_HOME' then$a$,
  $b$  if p_action in ('BVOTE_MEETING','BVOTE_SIGN','BVOTE_CAST') and not coalesce(core.is_admin(uid),false) then
    if exists (select 1 from governance.meetings mm where mm.status = 'بانتظار التأكيد'
      and mm.id = case p_action when 'BVOTE_SIGN' then (p->>'meetingId')::uuid
        when 'BVOTE_CAST' then (select vi.meeting_id from governance.vote_items vi where vi.id = (p->>'id')::uuid)
        else (p->>'id')::uuid end) then return api.err('الجلسة غير موجودة.'); end if;
  end if;
  if p_action = 'BVOTE_HOME' then$b$);
revoke all on all functions in schema api from public, anon, authenticated;

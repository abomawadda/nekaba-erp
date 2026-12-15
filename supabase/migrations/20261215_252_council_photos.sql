-- 252: «مجلسك» — صور أعضاء المجلس: القائمة تعيد has_photo، وPHOTO_GET يسمح لأي عضو بقراءة الصورة المعتمدة لعضو مجلس حالي فقط
select core.patch_function('api.handle_council(text,jsonb,uuid,uuid)'::regprocedure,
 $a$'gender', pr.gender, 'bio', bp.bio,$a$,
 $b$'gender', pr.gender, 'has_photo', pr.photo_path is not null, 'bio', bp.bio,$b$);
select core.patch_function('api.handle_photos(text,jsonb,uuid,uuid)'::regprocedure,
 $a$v_pid := coalesce((p->>'personId')::uuid, pid);
    if v_pid is null or (v_pid is distinct from pid and not staff) then$a$,
 $b$v_pid := coalesce((p->>'personId')::uuid, pid);
    if v_pid is null or (v_pid is distinct from pid and not staff
        and not (not coalesce((p->>'pending')::boolean, false)
                 and exists (select 1 from governance.board_seats s where s.person_id = v_pid and (s.to_date is null or s.to_date >= current_date)))) then$b$);
revoke all on all functions in schema api from public, anon, authenticated;

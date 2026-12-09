-- كشوف النشاط: ضيوف من خارج النقابة (طلبات مؤكدة/مقبولة) تُرسل للإدارة فقط مع ACT_GET
select core.patch_function('api.handle_activities(text,jsonb,uuid,uuid)'::regprocedure,
  $a$    r := api.activity_json(v_act, pid);
    if r is null then return api.err('النشاط غير موجود.'); end if;$a$,
  $b$    r := api.activity_json(v_act, pid);
    if r is null then return api.err('النشاط غير موجود.'); end if;
    if core.can(uid,'activities.manage') then
      r := r || jsonb_build_object('guests', coalesce((select jsonb_agg(jsonb_build_object('booking_no', gr.booking_no, 'full_name', g.full_name,
        'member_no', g.member_no, 'org', g.org, 'phone', g.phone, 'companions', gr.companions, 'amount', gr.amount, 'paid', gr.paid, 'status', gr.status)
        order by gr.created_at, g.member_no)
        from activities.guest_requests gr join core.guests g on g.id = gr.guest_id where gr.activity_id = v_act and gr.status in ('مقبول','مؤكد')), '[]'));
    end if;$b$);

revoke all on all functions in schema api from public, anon, authenticated;

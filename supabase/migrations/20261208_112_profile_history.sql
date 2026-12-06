-- ملف العضو — المرحلة 6: «سجلي مع النقابة» خط زمني موحّد لكل ما يخص العضو (قراءة فقط)
-- MY_HISTORY: للعضو لنفسه، أو للموظف بـ profile.view مع personId. بلا أرقام شيكات/قيود (عرض عضو).

create or replace function core.person_history(p_id uuid)
returns jsonb language sql stable
set search_path = core, public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(e order by (e->>'date') desc nulls last, e->>'t'), '[]') from (
    select jsonb_build_object('date', hire_date, 'i', '🏢', 'g', 'job', 't', 'التعيين', 's', null) e from core.persons where id = p_id and hire_date is not null
    union all select jsonb_build_object('date', effective_date, 'i', '🔁', 'g', 'job', 't', kind,
        's', concat_ws(' ← ', nullif(from_value,''), nullif(to_value,''))) from core.person_movements where person_id = p_id
    union all select jsonb_build_object('date', from_date, 'i', '🏛️', 'g', 'board', 't', 'عضوية مجلس — ' || role,
        's', case when to_date is not null then 'حتى ' || to_date || coalesce(' · ' || end_reason, '') else 'حالياً' end)
      from governance.board_seats where person_id = p_id
    union all select jsonb_build_object('date', nomination_date, 'i', '🗳️', 'g', 'board', 't', 'ترشح — ' || coalesce(position, ''), 's', result)
      from governance.candidates where person_id = p_id
    union all select jsonb_build_object('date', benefit_date, 'i', '🤝', 'g', 'ben', 't', coalesce(category, kind), 's', basis, 'amount', amount)
      from benefits.all_benefits where person_id = p_id and coalesce(status, '') <> 'ملغى'
    union all select jsonb_build_object('date', b.created_at::date, 'i', '🎫', 'g', 'act', 't', a.title, 's', b.status)
      from activities.bookings b join activities.activities a on a.id = b.activity_id where b.person_id = p_id
    union all select jsonb_build_object('date', s.submitted_at::date, 'i', '🏖️', 'g', 'act', 't', ss.title, 's', s.status)
      from activities.summer_applications s join activities.summer_seasons ss on ss.id = s.season_id where s.person_id = p_id
    union all select jsonb_build_object('date', r.created_at::date, 'i', '🎁', 'g', 'grant', 't', coalesce(t.name, r.type_code),
        's', concat_ws(' · ', r.status, nullif(r.subject_name, '')), 'amount', r.amount)
      from grants.requests r left join grants.types t on t.code = r.type_code where r.person_id = p_id
    union all select jsonb_build_object('date', created_at::date, 'i', '💬', 'g', 'req', 't', 'شكوى/استفسار — ' || subject, 's', status)
      from core.member_tickets where person_id = p_id
    union all select jsonb_build_object('date', created_at::date, 'i', '📝', 'g', 'req',
        't', case when entity = 'family' then 'طلب تعديل بيانات فرد من الأسرة' else 'طلب تعديل بيانات' end, 's', status)
      from core.change_requests where person_id = p_id
    union all select jsonb_build_object('date', created_at::date, 'i', '👨‍👩‍👧', 'g', 'fam', 't', 'تسجيل ' || relation || ': ' || full_name, 's', null)
      from core.family_members where person_id = p_id and active
    union all select jsonb_build_object('date', decided_at::date, 'i', '📷', 'g', 'req', 't', 'اعتماد الصورة الشخصية', 's', null)
      from core.person_photos where person_id = p_id and status in ('معتمدة', 'مستبدلة') and decided_at is not null
  ) q where e->>'date' is not null;
$$;

do $$
declare f regprocedure := 'api.handle_core(text,jsonb,jsonb)'::regprocedure;
begin
  if position('''MY_HISTORY''' in pg_get_functiondef(f)) = 0 then
    perform core.patch_function(f, $a$elsif p_action like 'PADM\_%' then$a$,
      $b$elsif p_action = 'MY_HISTORY' then
    if (p->>'personId') is not null then
      if not core.can(uid, 'profile.view') then return api.err('غير مسموح.'); end if;
      return api.ok(jsonb_build_object('items', core.person_history((p->>'personId')::uuid)));
    end if;
    if pid is null then return api.err('غير مسموح.'); end if;
    return api.ok(jsonb_build_object('items', core.person_history(pid)));
  elsif p_action like 'PADM\_%' then$b$);
  end if;
end $$;

revoke all on all functions in schema core, api from public, anon, authenticated;

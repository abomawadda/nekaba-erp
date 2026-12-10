-- ربط أفراد الحجز (المقاعد «فرد أسرة N») بأفراد الأسرة المسجّلين للعضو — وفق ما يحدّثه العضو في ملفه
-- تغيير أسماء/ربط فقط: لا يمس السعر ولا الفئة ولا أي مبلغ. مسموح لصاحب الحجز ولـ activities.manage، حتى في النشاط المغلق.
create or replace function api.act_fam(p_action text, p jsonb, uid uuid, pid uuid)
returns jsonb language plpgsql security definer set search_path = core, public as $$
declare b activities.bookings; mgr boolean := core.can(uid, 'activities.manage'); x jsonb; fid uuid; v_seq int; n int := 0; v_act uuid; r record;
begin
  if p_action = 'ACT_FAM_AUTO_ALL' then
    if not mgr then return api.err('غير مسموح.'); end if;
    v_act := (p->>'activityId')::uuid;
    for r in select id from activities.bookings where activity_id = v_act and status <> 'ملغى' loop
      n := n + coalesce((api.act_fam('ACT_FAM_LINK', jsonb_build_object('bookingId', r.id, 'auto', true), uid, pid)->>'linked')::int, 0);
    end loop;
    return api.ok(jsonb_build_object('linked', n));
  end if;
  select * into b from activities.bookings where id = (p->>'bookingId')::uuid;
  if not found then return api.err('الحجز غير موجود.'); end if;
  if not (mgr or b.person_id = pid) then return api.err('غير مسموح.'); end if;

  if p_action = 'ACT_FAM_OPTIONS' then
    return api.ok(jsonb_build_object(
      'seats', coalesce((select jsonb_agg(jsonb_build_object('seq', bp.seq, 'full_name', bp.full_name, 'relation', bp.relation, 'fid', bp.family_member_id, 'category', bp.category) order by bp.seq)
                 from activities.booking_people bp where bp.booking_id = b.id and bp.seq > 1), '[]'),
      'family', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'full_name', f.full_name, 'relation', f.relation, 'birth_date', f.birth_date) order by f.relation, f.birth_date)
                 from core.family_members f where f.person_id = b.person_id and f.active), '[]')));

  elsif p_action = 'ACT_FAM_LINK' then
    if coalesce((p->>'auto')::boolean, false) then
      for r in select f.* from core.family_members f where f.person_id = b.person_id and f.active
                 and not exists (select 1 from activities.booking_people bp where bp.booking_id = b.id and bp.family_member_id = f.id)
               order by case when f.relation in ('زوج','زوجة') then 0 else 1 end, f.birth_date nulls last loop
        select min(seq) into v_seq from activities.booking_people where booking_id = b.id and seq > 1 and family_member_id is null and full_name ~ '^فرد أسرة [0-9]+$';
        exit when v_seq is null;
        update activities.booking_people set family_member_id = r.id, full_name = r.full_name, relation = r.relation,
          national_id = coalesce(national_id, r.national_id) where booking_id = b.id and seq = v_seq;
        n := n + 1;
      end loop;
      return api.ok(jsonb_build_object('linked', n));
    end if;
    for x in select * from jsonb_array_elements(coalesce(p->'links','[]')) loop
      v_seq := (x->>'seq')::int; fid := nullif(x->>'fid','')::uuid;
      if v_seq is null or v_seq <= 1 then continue; end if;
      if fid is null then
        update activities.booking_people set family_member_id = null, full_name = 'فرد أسرة ' || (seq - 1), relation = 'أسرة', national_id = null
         where booking_id = b.id and seq = v_seq and family_member_id is not null;
      else
        if not exists (select 1 from core.family_members where id = fid and person_id = b.person_id) then return api.err('فرد الأسرة لا يخص صاحب الحجز.'); end if;
        update activities.booking_people set family_member_id = null, full_name = 'فرد أسرة ' || (seq - 1), relation = 'أسرة', national_id = null
         where booking_id = b.id and family_member_id = fid and seq <> v_seq;
        update activities.booking_people bp set family_member_id = f.id, full_name = f.full_name, relation = f.relation, national_id = f.national_id
          from core.family_members f where f.id = fid and bp.booking_id = b.id and bp.seq = v_seq;
      end if;
      n := n + 1;
    end loop;
    return api.ok(jsonb_build_object('linked', n));
  end if;
  return api.err('عملية غير معروفة: ' || p_action);
end $$;

select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$    elsif p_action like 'ACT\_%' then return api.handle_activities(p_action, p, uid, (s->>'pid')::uuid);$a$,
  $b$    elsif p_action like 'ACT\_FAM\_%' then return api.act_fam(p_action, p, uid, (s->>'pid')::uuid);
    elsif p_action like 'ACT\_%' then return api.handle_activities(p_action, p, uid, (s->>'pid')::uuid);$b$);

revoke all on all functions in schema api from public, anon, authenticated;

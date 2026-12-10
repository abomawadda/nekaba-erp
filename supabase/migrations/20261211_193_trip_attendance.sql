-- 193: حضور الرحلات بمسح QR بطاقة العضو: المشرف (أو مسئول الأنشطة) يمسح البطاقة ⇒ حضور الحجز كله،
-- يلغي حضور من تخلّف من المرافقين، ويقفل التفقد ⇒ من لم يحضر «غائب» (booking_people.attended = false).
-- ملاحظة: إقفال النشاط القائم أصلاً لا يسجّل الدعم إلا لمن coalesce(attended, true) — أي الغائب لا يُحتسب له دعم.
alter table activities.booking_people add column if not exists attended_at timestamptz;
alter table activities.booking_people add column if not exists attended_by uuid;
alter table activities.booking_people add column if not exists attend_method text;
alter table activities.activities add column if not exists roll_closed_at timestamptz;
alter table activities.activities add column if not exists roll_closed_by uuid;

create or replace function api.act_att_can(p_uid uuid, p_pid uuid, p_act uuid) returns boolean
language sql stable security definer set search_path = activities, core, public, pg_temp as $$
  select core.can(p_uid, 'activities.manage')
      or (p_pid is not null and exists (select 1 from activities.supervisors s where s.activity_id = p_act and s.person_id = p_pid))
$$;

create or replace function api.act_att_sheet(p_act uuid) returns jsonb
language sql stable security definer set search_path = activities, core, public, pg_temp as $$
  with bk as (
    select b.id, b.booking_no, b.status, b.person_id, c.full_name, c.job_id, c.phone,
           greatest(coalesce(b.total,0) - coalesce(b.paid,0) - coalesce(b.direct_paid,0), 0) due
    from activities.bookings b left join core.person_current c on c.id = b.person_id
    where b.activity_id = p_act and b.status in ('مؤكد','بانتظار السداد')),
  ppl as (select bp.* from activities.booking_people bp join bk on bk.id = bp.booking_id)
  select jsonb_build_object(
    'activity', (select jsonb_build_object('id', a.id, 'title', a.title, 'code', a.code, 'start_date', a.start_date, 'end_date', a.end_date,
                   'location', a.location, 'status', a.status, 'rollClosedAt', a.roll_closed_at,
                   'supervisors', coalesce((select jsonb_agg(c.full_name) from activities.supervisors s join core.person_current c on c.id = s.person_id where s.activity_id = a.id), '[]'))
                 from activities.activities a where a.id = p_act),
    'items', coalesce((select jsonb_agg(jsonb_build_object('bookingId', bk.id, 'bookingNo', bk.booking_no, 'status', bk.status,
        'name', bk.full_name, 'jobId', bk.job_id, 'phone', bk.phone, 'due', bk.due,
        'people', coalesce((select jsonb_agg(jsonb_build_object('seq', x.seq, 'name', x.full_name, 'relation', x.relation, 'seat', x.seat_no,
                    'attended', x.attended, 'at', x.attended_at, 'method', x.attend_method) order by x.seq) from ppl x where x.booking_id = bk.id), '[]'))
      order by bk.full_name) from bk), '[]'),
    'summary', jsonb_build_object(
      'bookings', (select count(*) from bk),
      'people', (select count(*) from ppl),
      'present', (select count(*) from ppl where attended),
      'absent', (select count(*) from ppl where attended = false),
      'pending', (select count(*) from ppl where attended is null)))
$$;

create or replace function api.act_att(p_action text, p jsonb, uid uuid, pid uuid) returns jsonb
language plpgsql security definer set search_path = activities, core, public, pg_temp as $$
declare v_act uuid := nullif(p->>'activityId','')::uuid; v_a record; v_code text; v_person uuid; v_bk record; n int;
begin
  if p_action = 'ACT_ATT_MINE' then
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'start_date', a.start_date,
        'end_date', a.end_date, 'location', a.location, 'rollClosedAt', a.roll_closed_at,
        'people', (select count(*) from activities.bookings b join activities.booking_people bp on bp.booking_id = b.id where b.activity_id = a.id and b.status in ('مؤكد','بانتظار السداد')),
        'present', (select count(*) from activities.bookings b join activities.booking_people bp on bp.booking_id = b.id where b.activity_id = a.id and b.status in ('مؤكد','بانتظار السداد') and bp.attended))
        order by a.start_date)
      from activities.activities a
      where a.status not in ('ملغى','مسودة') and coalesce(a.end_date, a.start_date) >= (now() at time zone 'Africa/Cairo')::date - 3
        and exists (select 1 from activities.supervisors s where s.activity_id = a.id and s.person_id = pid)), '[]')));
  end if;

  if v_act is null then return api.err('النشاط مطلوب.'); end if;
  select * into v_a from activities.activities where id = v_act;
  if not found then return api.err('النشاط غير موجود.'); end if;
  if not api.act_att_can(uid, pid, v_act) then return api.err('تسجيل الحضور لمشرفي الرحلة ومسئول الأنشطة فقط.'); end if;

  if p_action = 'ACT_ATT_SHEET' then
    return api.ok(api.act_att_sheet(v_act));
  end if;

  if v_a.status in ('ملغى','مسودة') then return api.err('النشاط غير منعقد.'); end if;
  if v_a.start_date > (now() at time zone 'Africa/Cairo')::date + 1 then return api.err('تسجيل الحضور يبدأ يوم الرحلة (أو قبلها بيوم).'); end if;

  if p_action = 'ACT_ATT_SCAN' then
    v_code := btrim(coalesce(p->>'code', ''));
    if v_code ~ '[0-9a-f]{48}' then
      select m.person_id into v_person from core.member_cards m where m.token = substring(v_code from '[0-9a-f]{48}');
      if v_person is null then return api.err('البطاقة غير صحيحة أو أُلغيت.'); end if;
    elsif v_code ~ '^[0-9]{1,12}$' then
      v_person := api.pid_by_job(v_code);
      if v_person is null then return api.err('رقم وظيفي غير موجود.'); end if;
    else return api.err('امسح QR البطاقة أو اكتب الرقم الوظيفي.');
    end if;
    select b.id, b.booking_no, b.status, c.full_name, c.job_id into v_bk
    from activities.bookings b join core.person_current c on c.id = b.person_id
    where b.activity_id = v_act and b.person_id = v_person and b.status in ('مؤكد','بانتظار السداد') limit 1;
    if not found then
      return api.err('«' || coalesce((select full_name from core.person_current where id = v_person), 'العضو') || '» مش مسجّل في الرحلة دي.');
    end if;
    if exists (select 1 from activities.booking_people where booking_id = v_bk.id and attended) then
      return api.ok(jsonb_build_object('already', true, 'bookingId', v_bk.id, 'name', v_bk.full_name, 'jobId', v_bk.job_id, 'status', v_bk.status,
        'at', (select max(attended_at) from activities.booking_people where booking_id = v_bk.id)));
    end if;
    update activities.booking_people set attended = true, attended_at = now(), attended_by = uid, attend_method = 'qr'
    where booking_id = v_bk.id;
    return api.ok(jsonb_build_object('bookingId', v_bk.id, 'name', v_bk.full_name, 'jobId', v_bk.job_id, 'status', v_bk.status,
      'people', (select jsonb_agg(jsonb_build_object('seq', seq, 'name', full_name, 'relation', relation, 'seat', seat_no) order by seq)
                 from activities.booking_people where booking_id = v_bk.id)));

  elsif p_action = 'ACT_ATT_MARK' then
    if not exists (select 1 from activities.bookings where id = (p->>'bookingId')::uuid and activity_id = v_act) then return api.err('الحجز غير موجود في النشاط.'); end if;
    update activities.booking_people set
      attended = case when p ? 'attended' and jsonb_typeof(p->'attended') = 'boolean' then (p->>'attended')::boolean else null end,
      attended_at = case when (p->>'attended') = 'true' then now() end,
      attended_by = uid, attend_method = 'manual'
    where booking_id = (p->>'bookingId')::uuid and (p->>'seq' is null or seq = (p->>'seq')::int);
    get diagnostics n = row_count;
    return api.ok(jsonb_build_object('updated', n));

  elsif p_action = 'ACT_ATT_CLOSE' then
    if v_a.start_date > (now() at time zone 'Africa/Cairo')::date then return api.err('يُقفل التفقد يوم الرحلة أو بعدها.'); end if;
    update activities.booking_people bp set attended = false, attended_by = uid, attend_method = 'close'
    from activities.bookings b where b.id = bp.booking_id and b.activity_id = v_act and b.status in ('مؤكد','بانتظار السداد') and bp.attended is null;
    get diagnostics n = row_count;
    update activities.activities set roll_closed_at = now(), roll_closed_by = uid where id = v_act;
    return api.ok(jsonb_build_object('absent', n) || api.act_att_sheet(v_act));
  end if;
  return api.err('عملية غير معروفة: ' || p_action);
end $$;

select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
$a$    elsif p_action like 'ACT\_FAM\_%' then$a$,
$a$    elsif p_action like 'ACT\_ATT\_%' then return api.act_att(p_action, p, uid, (s->>'pid')::uuid);
    elsif p_action like 'ACT\_FAM\_%' then$a$);

revoke all on all functions in schema api from public, anon, authenticated;

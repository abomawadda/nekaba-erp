-- 187: تذكير العضو قبل الرحلة بيوم: الموعد، أرقام الكراسي، مكان/موعد التجمع، والمتبقي إن وُجد (cron يومياً 6 م بتوقيت القاهرة)
alter table activities.bookings add column if not exists eve_reminded_at timestamptz;

create or replace function activities.trip_eve_remind() returns integer
language plpgsql security definer set search_path = activities, core, public, pg_temp as $$
declare r record; n int := 0; v_seats text; v_meet text; v_rest numeric; v_body text;
begin
  for r in select k.id, k.person_id, k.total, k.paid, k.direct_paid, k.status, a.id aid, a.title, a.start_date, a.location, a.meeting_points, a.program, a.whatsapp_link
           from activities.bookings k join activities.activities a on a.id = k.activity_id
           where k.status in ('مؤكد','بانتظار السداد') and k.eve_reminded_at is null
             and a.status not in ('ملغى','مسودة')
             and a.start_date = (now() at time zone 'Africa/Cairo')::date + 1 loop
    select string_agg(coalesce(nullif(split_part(p.full_name, ' ', 1), ''), p.relation) || ' ' || p.seat_no, '، ' order by p.seat_no)
      into v_seats from activities.booking_people p where p.booking_id = r.id and p.seat_no is not null;
    v_meet := coalesce(
      (select string_agg(coalesce(x->>'place', x->>'name', x #>> '{}') || coalesce(' ' || nullif(x->>'time', ''), ''), ' أو ')
         from jsonb_array_elements(case when jsonb_typeof(r.meeting_points) = 'array' then r.meeting_points else '[]'::jsonb end) x),
      (select nullif(btrim(coalesce(x->>'time', '') || ' ' || coalesce(x->>'text', x #>> '{}')), '') from jsonb_array_elements(case when jsonb_typeof(r.program) = 'array' then r.program else '[]'::jsonb end) x limit 1));
    v_rest := greatest(coalesce(r.total, 0) - coalesce(r.paid, 0) - coalesce(r.direct_paid, 0), 0);
    v_body := 'رحلتك «' || r.title || '» بكرة ' || to_char(r.start_date, 'YYYY/MM/DD')
      || coalesce(' · الوجهة: ' || nullif(r.location, ''), '')
      || coalesce(' · التجمع: ' || v_meet, '')
      || coalesce(' · الكراسي: ' || v_seats, '')
      || case when v_rest > 0.01 then ' · متبقٍ عليك ' || trim(to_char(v_rest, 'FM999G999D00')) || ' ج — برجاء السداد قبل التحرك' else '' end
      || '. نتمنى لك رحلة سعيدة 🌿';
    perform core.notify(r.person_id, 'activities', '🚌 تذكير: رحلتك بكرة', v_body, '#/trip/' || r.aid);
    update activities.bookings set eve_reminded_at = now() where id = r.id; n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function activities.trip_eve_remind() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'trip-eve-remind';
select cron.schedule('trip-eve-remind', '0 16 * * *', $c$select activities.trip_eve_remind()$c$);

revoke all on all functions in schema api from public, anon, authenticated;

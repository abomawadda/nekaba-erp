-- ربط أفراد الأسرة المسجّلين بحجوزات الرحلتين التاريخية (بدل «فرد أسرة N»): الاسم الكامل والرقم القومي من سجل الأسرة.
-- الاسم القصير لابن/ابنة عضو ذكر يُكمَّل باسم العضو. لا تغيير في أي سعر أو دعم أو مبلغ.
do $$
declare r record; v_bid uuid; v_seq int; v_name text;
begin
  for r in select * from (values
    ('حجز-2026-00007','7420bcc5-c4e0-478a-b1e9-1d06c0e51f3b'::uuid, null::int),
    ('حجز-2026-00012','2b40e104-fe47-4f28-8d23-fab828f1ca93'::uuid, null),
    ('حجز-2026-00012','6d17b897-5889-48fa-b4af-3ea60cf8872e'::uuid, null),
    ('حجز-2026-00012','95a10f37-6a02-43f1-a524-2c06268f38f8'::uuid, null),
    ('حجز-2025-00012','678970db-83ea-4d7b-9445-099f87ff7be7'::uuid, null),
    ('حجز-2025-00012','35c0a9ef-9123-452f-989b-e61f362dbcf4'::uuid, null),
    ('حجز-2025-00025','cff33f5d-1465-4753-8fb7-c186b9e3579c'::uuid, null),
    ('حجز-2025-00027','66ae32bc-3b3c-4a0b-bf15-6504424c1400'::uuid, null),
    ('حجز-2025-00028','de544826-bedb-4a37-bd14-9ff15e199cc3'::uuid, null),
    ('حجز-2025-00028','8cf2a239-ebc9-4ccd-b55a-76de497dd1cc'::uuid, null),
    ('حجز-2025-00028','dd6da730-60a6-45b8-a416-e3405c52209e'::uuid, 1)  -- الثالثة سُجّلت مرافقاً بسعر كامل في الكشف: يُسمّى أول مرافق دون تغيير سعره
  ) t(bno, fid, as_comp)
  loop
    select id into v_bid from activities.bookings where booking_no = r.bno;
    if exists (select 1 from activities.booking_people where booking_id = v_bid and family_member_id = r.fid) then continue; end if;
    select min(seq) into v_seq from activities.booking_people where booking_id = v_bid and family_member_id is null
      and full_name ~ case when r.as_comp is null then '^فرد أسرة [0-9]+$' else '^مرافق [0-9]+$' end;
    if v_seq is null then continue; end if;
    select case when array_length(regexp_split_to_array(trim(f.full_name), '\s+'), 1) <= 2 and f.relation in ('ابن','ابنة') and pe.gender = 'ذكر'
                then split_part(trim(f.full_name), ' ', 1) || ' ' || pe.full_name else trim(f.full_name) end
      into v_name from core.family_members f join core.persons pe on pe.id = f.person_id where f.id = r.fid;
    update activities.booking_people p set family_member_id = r.fid, full_name = v_name, relation = 'أسرة',
      national_id = coalesce(p.national_id, (select national_id from core.family_members where id = r.fid))
     where booking_id = v_bid and seq = v_seq;
  end loop;
end $$;

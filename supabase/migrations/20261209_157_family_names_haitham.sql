-- (1) إكمال الأسماء القصيرة في سجل الأسرة باسم الأب العضو (4 أفراد)، ومطابقتها في الحجوزات المرتبطة
-- (2) زوجة العضو صاحب حجز-2026-00026: الرقم القومي كان مسجّلاً مكان الاسم → يُنقل لحقله ويُترك الاسم للاستكمال
-- (3) ربط حجز-2026-00026 (الفيوم): الزوجة + الابنتان. بلا أي تغيير مالي.
update core.family_members f set full_name = split_part(trim(f.full_name), ' ', 1) || ' ' || pe.full_name
  from core.persons pe where pe.id = f.person_id
   and f.id in ('7420bcc5-c4e0-478a-b1e9-1d06c0e51f3b','cff33f5d-1465-4753-8fb7-c186b9e3579c','8cf2a239-ebc9-4ccd-b55a-76de497dd1cc','dd6da730-60a6-45b8-a416-e3405c52209e')
   and array_length(regexp_split_to_array(trim(f.full_name), '\s+'), 1) <= 2;

update core.family_members set national_id = coalesce(national_id, trim(full_name)), full_name = 'الزوجة — الاسم غير مسجّل'
 where id = '174ca986-4407-4537-a15f-00f0bf7c7683' and full_name ~ '^\s*[0-9]{14}\s*$';

do $$
declare v_bid uuid; v_seq int; fid uuid;
begin
  select id into v_bid from activities.bookings where booking_no = 'حجز-2026-00026';
  foreach fid in array array['174ca986-4407-4537-a15f-00f0bf7c7683','57fc7830-f3fd-4f2e-b4a5-1df110058dad','3be5d633-817c-495a-be74-133000c3fcf5']::uuid[] loop
    if exists (select 1 from activities.booking_people where booking_id = v_bid and family_member_id = fid) then continue; end if;
    select min(seq) into v_seq from activities.booking_people where booking_id = v_bid and family_member_id is null and full_name ~ '^فرد أسرة [0-9]+$';
    exit when v_seq is null;
    update activities.booking_people p set family_member_id = fid, relation = 'أسرة',
      full_name = (select full_name from core.family_members where id = fid),
      national_id = coalesce(p.national_id, (select national_id from core.family_members where id = fid))
     where booking_id = v_bid and seq = v_seq;
  end loop;
end $$;

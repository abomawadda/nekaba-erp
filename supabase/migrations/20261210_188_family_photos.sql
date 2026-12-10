-- 188: صور أفراد الأسرة (رفع العضو ← اعتماد مسئول الأعضاء) + عدد أنشطة الفرد هذا العام في ملف الأسرة
alter table core.person_photos add column if not exists family_id uuid references core.family_members(id) on delete cascade;
alter table core.family_members add column if not exists photo_path text, add column if not exists photo_status text;
create index if not exists person_photos_family_idx on core.person_photos(family_id) where family_id is not null;

-- المتغير الجديد أولاً
select core.patch_function('api.handle_photos(text,jsonb,uuid,uuid)'::regprocedure,
  $a$declare v_pid uuid; v_bytes bytea; r core.person_photos; staff boolean;$a$,
  $b$declare v_pid uuid; v_fid uuid; v_bytes bytea; r core.person_photos; staff boolean;$b$);

-- حد الرفع اليومي يشمل صور الأسرة ⇒ 10 بدل 5
select core.patch_function('api.handle_photos(text,jsonb,uuid,uuid)'::regprocedure,
  $a$created_at > now() - interval '1 day') >= 5 then
      return api.err('وصلت للحد اليومي لرفع الصور (5). حاول بكرة.'); end if;$a$,
  $b$created_at > now() - interval '1 day') >= 10 then
      return api.err('وصلت للحد اليومي لرفع الصور (10). حاول بكرة.'); end if;$b$);

-- ① الرفع: familyId اختياري (فرد من أسرة العضو نفسه)؛ صورة العضو لا تمس صور الأسرة
select core.patch_function('api.handle_photos(text,jsonb,uuid,uuid)'::regprocedure,
  $a$    update core.person_photos set status = 'مستبدلة' where person_id = pid and status = 'معلّقة';
    insert into core.person_photos(person_id, content, size_bytes, uploaded_by) values (pid, v_bytes, length(v_bytes), uid::text);
    update core.persons set photo_status = 'معلّقة' where id = pid;$a$,
  $b$    v_fid := nullif(p->>'familyId', '')::uuid;
    if v_fid is not null and not exists (select 1 from core.family_members where id = v_fid and person_id = pid and active) then return api.err('الفرد غير موجود في أسرتك.'); end if;
    update core.person_photos set status = 'مستبدلة' where person_id = pid and family_id is not distinct from v_fid and status = 'معلّقة';
    insert into core.person_photos(person_id, family_id, content, size_bytes, uploaded_by) values (pid, v_fid, v_bytes, length(v_bytes), uid::text);
    if v_fid is null then update core.persons set photo_status = 'معلّقة' where id = pid;
    else update core.family_members set photo_status = 'معلّقة' where id = v_fid; end if;$b$);

-- ② العرض: صورة فرد الأسرة (لصاحب الأسرة أو الموظف المختص)
select core.patch_function('api.handle_photos(text,jsonb,uuid,uuid)'::regprocedure,
  $a$  elsif p_action = 'PHOTO_GET' then
    v_pid := coalesce((p->>'personId')::uuid, pid);$a$,
  $b$  elsif p_action = 'PHOTO_GET' and nullif(p->>'familyId', '') is not null then
    select f.person_id into v_pid from core.family_members f where f.id = (p->>'familyId')::uuid;
    if v_pid is null or (v_pid is distinct from pid and not staff) then return api.err('غير مسموح.'); end if;
    select ph.* into r from core.family_members f join core.person_photos ph on 'db:' || ph.id = f.photo_path where f.id = (p->>'familyId')::uuid;
    if r.id is null then return api.ok(jsonb_build_object('url', null)); end if;
    return api.ok(jsonb_build_object('id', r.id, 'status', r.status,
      'url', 'data:' || r.mime || ';base64,' || replace(encode(r.content, 'base64'), E'\n', '')));

  elsif p_action = 'PHOTO_GET' then
    v_pid := coalesce((p->>'personId')::uuid, pid);$b$);

-- صورة العضو المعلّقة لا تختلط بصور الأسرة
select core.patch_function('api.handle_photos(text,jsonb,uuid,uuid)'::regprocedure,
  $a$      select * into r from core.person_photos where person_id = v_pid and status = 'معلّقة' order by created_at desc limit 1;$a$,
  $b$      select * into r from core.person_photos where person_id = v_pid and family_id is null and status = 'معلّقة' order by created_at desc limit 1;$b$);

-- ③ الحذف: familyId اختياري
select core.patch_function('api.handle_photos(text,jsonb,uuid,uuid)'::regprocedure,
  $a$    update core.person_photos set status = 'محذوفة' where person_id = pid and status in ('معلّقة','معتمدة');
    update core.persons set photo_path = null, photo_status = null where id = pid;$a$,
  $b$    v_fid := nullif(p->>'familyId', '')::uuid;
    if v_fid is not null and not exists (select 1 from core.family_members where id = v_fid and person_id = pid) then return api.err('غير مسموح.'); end if;
    update core.person_photos set status = 'محذوفة' where person_id = pid and family_id is not distinct from v_fid and status in ('معلّقة','معتمدة');
    if v_fid is null then update core.persons set photo_path = null, photo_status = null where id = pid;
    else update core.family_members set photo_path = null, photo_status = null where id = v_fid; end if;$b$);

-- ④ قائمة الاعتماد: اسم الفرد وصلته بالعضو
select core.patch_function('api.handle_photos(text,jsonb,uuid,uuid)'::regprocedure,
  $a$'full_name', x.full_name, 'job_id', x.job_id, 'gender', x.gender, 'created_at', ph.created_at, 'has_old', x.photo_path is not null,$a$,
  $b$'full_name', x.full_name, 'job_id', x.job_id, 'gender', x.gender, 'created_at', ph.created_at,
        'has_old', case when ph.family_id is null then x.photo_path is not null else (select fm.photo_path is not null from core.family_members fm where fm.id = ph.family_id) end,
        'family_id', ph.family_id, 'family_name', (select fm.full_name from core.family_members fm where fm.id = ph.family_id), 'relation', (select fm.relation from core.family_members fm where fm.id = ph.family_id),$b$);

-- ⑤ القرار: يُطبَّق على فرد الأسرة أو العضو حسب الصورة
select core.patch_function('api.handle_photos(text,jsonb,uuid,uuid)'::regprocedure,
  $a$      update core.person_photos set status = 'مستبدلة' where person_id = r.person_id and status = 'معتمدة';
      update core.person_photos set status = 'معتمدة', decided_by = uid::text, decided_at = now() where id = r.id;
      update core.persons set photo_path = 'db:' || r.id, photo_status = 'معتمدة' where id = r.person_id;$a$,
  $b$      update core.person_photos set status = 'مستبدلة' where person_id = r.person_id and family_id is not distinct from r.family_id and status = 'معتمدة';
      update core.person_photos set status = 'معتمدة', decided_by = uid::text, decided_at = now() where id = r.id;
      if r.family_id is null then update core.persons set photo_path = 'db:' || r.id, photo_status = 'معتمدة' where id = r.person_id;
      else update core.family_members set photo_path = 'db:' || r.id, photo_status = 'معتمدة' where id = r.family_id; end if;$b$);

select core.patch_function('api.handle_photos(text,jsonb,uuid,uuid)'::regprocedure,
  $a$      update core.persons set photo_status = 'مرفوضة' where id = r.person_id;$a$,
  $b$      if r.family_id is null then update core.persons set photo_status = 'مرفوضة' where id = r.person_id;
      else update core.family_members set photo_status = 'مرفوضة' where id = r.family_id; end if;$b$);

-- ⑥ إشعار القرار: كان يقارن بـ 'معلّق' (والحالة الفعلية 'معلّقة') فلم يكن يُرسل أبداً
select core.patch_function('core.trg_notify_photo()'::regprocedure,
  $a$  if old.status = 'معلّق' and new.status in ('معتمدة','مرفوضة') then
    perform core.notify(new.person_id, 'الصورة الشخصية',
      case when new.status = 'معتمدة' then '✅ اعتُمدت صورتك الشخصية' else '❌ رُفضت صورتك الشخصية' end,$a$,
  $b$  if old.status = 'معلّقة' and new.status in ('معتمدة','مرفوضة') then
    perform core.notify(new.person_id, 'الصورة الشخصية',
      case when new.family_id is not null then (case when new.status = 'معتمدة' then '✅ اعتُمدت صورة ' else '❌ رُفضت صورة ' end) || coalesce((select fm.full_name from core.family_members fm where fm.id = new.family_id), 'فرد الأسرة')
        when new.status = 'معتمدة' then '✅ اعتُمدت صورتك الشخصية' else '❌ رُفضت صورتك الشخصية' end,$b$);

-- ⑦ ملف الأسرة: عدد الأنشطة التي شارك فيها الفرد هذا العام (لشارة «مستفيد»)
select core.patch_function('api.profile(uuid)'::regprocedure,
  $a$'family', coalesce((select jsonb_agg(to_jsonb(f) - 'books_key' order by f.relation, f.birth_date)$a$,
  $b$'family', coalesce((select jsonb_agg(to_jsonb(f) - 'books_key' || jsonb_build_object('acts_year', (select count(distinct b.activity_id)
        from activities.booking_people bp join activities.bookings b on b.id = bp.booking_id join activities.activities a on a.id = b.activity_id
        where bp.family_member_id = f.id and b.status not in ('ملغى', 'ملغي', 'مرفوض') and a.start_date >= date_trunc('year', now())::date)) order by f.relation, f.birth_date)$b$);

revoke all on all functions in schema api from public, anon, authenticated;

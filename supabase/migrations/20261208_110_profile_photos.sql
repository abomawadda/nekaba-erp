-- ملف العضو — المرحلة 4: الصورة الشخصية
-- العضو يرفع صورة مقصوصة مربعة (JPEG ≤ 400 ك.ب) ⇒ «معلّقة» حتى يعتمدها المسؤول ⇒ تظهر في الملف وعلى بطاقة العضوية.
-- الصورة المعتمدة السابقة تبقى ظاهرة حتى اعتماد الجديدة. core.persons.photo_path = 'db:<id>' للمعتمدة.

create table if not exists core.person_photos (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references core.persons(id),
  content bytea not null,
  mime text not null default 'image/jpeg',
  size_bytes int not null,
  status text not null default 'معلّقة' check (status in ('معلّقة','معتمدة','مرفوضة','مستبدلة','محذوفة')),
  note text,
  uploaded_by text,
  decided_by text,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists person_photos_person on core.person_photos(person_id, status);
alter table core.person_photos enable row level security;

create or replace function api.handle_photos(p_action text, p jsonb, uid uuid, pid uuid)
returns jsonb language plpgsql security definer
set search_path = core, public, extensions, pg_temp as $$
declare v_pid uuid; v_bytes bytea; r core.person_photos; staff boolean;
begin
  staff := core.can(uid, 'profile.view') or core.can(uid, 'profile.change.approve');
  if p_action = 'PHOTO_UPLOAD' then
    if pid is null or not core.can(uid, 'profile.self.edit') then return api.err('غير مسموح.'); end if;
    begin v_bytes := decode(p->>'data', 'base64'); exception when others then return api.err('صورة تالفة.'); end;
    if v_bytes is null or length(v_bytes) < 500 then return api.err('الصورة فاضية.'); end if;
    if length(v_bytes) > 409600 then return api.err('الصورة أكبر من المسموح (400 ك.ب).'); end if;
    if substring(v_bytes from 1 for 3) <> '\xffd8ff'::bytea then return api.err('الصورة لازم تكون JPEG.'); end if;
    if (select count(*) from core.person_photos where person_id = pid and created_at > now() - interval '1 day') >= 5 then
      return api.err('وصلت للحد اليومي لرفع الصور (5). حاول بكرة.'); end if;
    update core.person_photos set status = 'مستبدلة' where person_id = pid and status = 'معلّقة';
    insert into core.person_photos(person_id, content, size_bytes, uploaded_by) values (pid, v_bytes, length(v_bytes), uid::text);
    update core.persons set photo_status = 'معلّقة' where id = pid;
    return api.ok(jsonb_build_object('profile', api.profile(pid)));

  elsif p_action = 'PHOTO_GET' then   -- {personId?, pending?} ⇒ data URL
    v_pid := coalesce((p->>'personId')::uuid, pid);
    if v_pid is null or (v_pid is distinct from pid and not staff) then return api.err('غير مسموح.'); end if;
    if coalesce((p->>'pending')::boolean, false) then
      select * into r from core.person_photos where person_id = v_pid and status = 'معلّقة' order by created_at desc limit 1;
    else
      select ph.* into r from core.persons x join core.person_photos ph on 'db:' || ph.id = x.photo_path where x.id = v_pid;
    end if;
    if r.id is null then return api.ok(jsonb_build_object('url', null)); end if;
    return api.ok(jsonb_build_object('id', r.id, 'status', r.status, 'note', r.note,
      'url', 'data:' || r.mime || ';base64,' || replace(encode(r.content, 'base64'), E'\n', '')));

  elsif p_action = 'PHOTO_REMOVE' then
    if pid is null or not core.can(uid, 'profile.self.edit') then return api.err('غير مسموح.'); end if;
    update core.person_photos set status = 'محذوفة' where person_id = pid and status in ('معلّقة','معتمدة');
    update core.persons set photo_path = null, photo_status = null where id = pid;
    return api.ok(jsonb_build_object('profile', api.profile(pid)));

  elsif p_action = 'PHOTO_PENDING' then
    if not core.can(uid, 'profile.change.approve') then return api.err('غير مسموح.'); end if;
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object('id', ph.id, 'person_id', x.id,
        'full_name', x.full_name, 'job_id', x.job_id, 'gender', x.gender, 'created_at', ph.created_at, 'has_old', x.photo_path is not null,
        'url', 'data:' || ph.mime || ';base64,' || replace(encode(ph.content, 'base64'), E'\n', '')) order by ph.created_at)
      from core.person_photos ph join core.persons x on x.id = ph.person_id where ph.status = 'معلّقة'), '[]')));

  elsif p_action = 'PHOTO_DECIDE' then   -- {id, approve, note}
    if not core.can(uid, 'profile.change.approve') then return api.err('غير مسموح.'); end if;
    select * into r from core.person_photos where id = (p->>'id')::uuid and status = 'معلّقة' for update;
    if r.id is null then return api.err('الصورة غير موجودة أو اتحسمت.'); end if;
    if coalesce((p->>'approve')::boolean, false) then
      update core.person_photos set status = 'مستبدلة' where person_id = r.person_id and status = 'معتمدة';
      update core.person_photos set status = 'معتمدة', decided_by = uid::text, decided_at = now() where id = r.id;
      update core.persons set photo_path = 'db:' || r.id, photo_status = 'معتمدة' where id = r.person_id;
    else
      if api.t(p, 'note') is null then return api.err('سبب الرفض مطلوب (يظهر للعضو).'); end if;
      update core.person_photos set status = 'مرفوضة', note = api.t(p, 'note'), decided_by = uid::text, decided_at = now() where id = r.id;
      update core.persons set photo_status = 'مرفوضة' where id = r.person_id;
    end if;
    return api.ok();
  end if;
  return api.err('عملية غير معروفة.');
end $$;

do $$
declare f regprocedure := 'api.handle_core(text,jsonb,jsonb)'::regprocedure;
begin
  if position('api.handle_photos' in pg_get_functiondef(f)) = 0 then
    perform core.patch_function(f, $a$elsif p_action = 'GET_LISTS' then$a$,
      $b$elsif p_action like 'PHOTO\_%' then
    return api.handle_photos(p_action, p, uid, pid);
  elsif p_action = 'GET_LISTS' then$b$);
  end if;
  -- سبب رفض آخر صورة يظهر للعضو
  if position('photo_note' in pg_get_functiondef('api.profile(uuid)'::regprocedure)) = 0 then
    perform core.patch_function('api.profile(uuid)'::regprocedure,
      $a$'photo_status', x.photo_status,$a$,
      $b$'photo_status', x.photo_status, 'photo_note', (select note from core.person_photos where person_id = x.id and status = 'مرفوضة' order by decided_at desc limit 1),$b$);
  end if;
end $$;

revoke all on all functions in schema core, api from public, anon, authenticated;
revoke all on core.person_photos from public, anon, authenticated;

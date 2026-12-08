-- 135: المؤهلات الأعلى (دبلوم دراسات عليا / ماجستير / دكتوراه) منفصلة عن المؤهل الأساسي
create table if not exists core.higher_quals (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references core.persons(id) on delete cascade,
  degree text not null check (degree in ('دبلوم دراسات عليا','ماجستير','دكتوراه')),
  track text check (track in ('أكاديمي','مهني')),
  university text, faculty text, specialization text,
  thesis text, awarded_on date, grade text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (degree = 'دبلوم دراسات عليا' or track is not null or awarded_on is null and thesis is null)
);
create index if not exists higher_quals_person on core.higher_quals(person_id);
revoke all on core.higher_quals from public, anon, authenticated;
drop trigger if exists hq_audit on core.higher_quals;
create trigger hq_audit after insert or update or delete on core.higher_quals for each row execute function audit.track();

-- المؤهل الأساسي لا يقبل الدرجات العليا بعد الآن (تُضاف من «إضافة مؤهلات أعلى»)
update core.ref_lists set active = false where list_key = 'qualification' and value in ('دبلوم دراسات عليا','ماجستير','دكتوراه');

create or replace function api.handle_hq(p_action text, p jsonb, uid uuid, pid uuid) returns jsonb
language plpgsql security definer set search_path to 'core','public' as $$
declare v_pid uuid; v_id uuid; d text := btrim(coalesce(p->>'degree','')); t text := nullif(btrim(coalesce(p->>'track','')),'');
begin
  if api.t(p,'personId') is not null and (api.t(p,'personId'))::uuid is distinct from pid then
    if not core.can(uid,'profile.edit') then return api.err('غير مسموح.'); end if;
    v_pid := (api.t(p,'personId'))::uuid;
  else v_pid := pid; end if;
  if v_pid is null then return api.err('لا يوجد ملف عضو مرتبط.'); end if;
  if p_action = 'HQ_DELETE' then
    delete from core.higher_quals where id = (api.t(p,'id'))::uuid and person_id = v_pid;
    return api.ok('{}'::jsonb);
  elsif p_action = 'HQ_SAVE' then
    if d not in ('دبلوم دراسات عليا','ماجستير','دكتوراه') then return api.err('اختر الدرجة.'); end if;
    if d <> 'دبلوم دراسات عليا' and t is null then return api.err('حدّد: أكاديمي أم مهني.'); end if;
    if nullif(btrim(coalesce(p->>'university','')),'') is null then return api.err('اختر الجامعة.'); end if;
    if coalesce(p->>'awarded_on','') <> '' and (p->>'awarded_on')::date > current_date then return api.err('تاريخ الحصول لا يكون في المستقبل.'); end if;
    v_id := nullif(api.t(p,'id'),'')::uuid;
    if v_id is null then
      insert into core.higher_quals(person_id, degree, track, university, faculty, specialization, thesis, awarded_on, grade)
      values (v_pid, d, case when d = 'دبلوم دراسات عليا' then null else t end, btrim(p->>'university'), nullif(btrim(coalesce(p->>'faculty','')),''),
              nullif(btrim(coalesce(p->>'specialization','')),''), case when d = 'دبلوم دراسات عليا' then null else nullif(btrim(coalesce(p->>'thesis','')),'') end,
              nullif(p->>'awarded_on','')::date, nullif(btrim(coalesce(p->>'grade','')),'')) returning id into v_id;
    else
      update core.higher_quals set degree = d, track = case when d = 'دبلوم دراسات عليا' then null else t end, university = btrim(p->>'university'),
        faculty = nullif(btrim(coalesce(p->>'faculty','')),''), specialization = nullif(btrim(coalesce(p->>'specialization','')),''),
        thesis = case when d = 'دبلوم دراسات عليا' then null else nullif(btrim(coalesce(p->>'thesis','')),'') end,
        awarded_on = nullif(p->>'awarded_on','')::date, grade = nullif(btrim(coalesce(p->>'grade','')),''), updated_at = now()
      where id = v_id and person_id = v_pid;
      if not found then return api.err('غير موجود.'); end if;
    end if;
    return api.ok(jsonb_build_object('id', v_id));
  end if;
  return api.err('عملية غير معروفة.');
exception when invalid_datetime_format or datetime_field_overflow then return api.err('تاريخ غير صحيح.');
end $$;

select core.patch_function('api.handle_core(text,jsonb,jsonb)'::regprocedure,
  $a$  elsif p_action like 'PHOTO\_%' then$a$,
  $b$  elsif p_action in ('HQ_SAVE','HQ_DELETE') then
    return api.handle_hq(p_action, p, uid, pid);
  elsif p_action like 'PHOTO\_%' then$b$);

select core.patch_function('api.profile(uuid)'::regprocedure,
  $a$'courses', x.courses,$a$,
  $b$'courses', x.courses, 'higher_quals', coalesce((select jsonb_agg(to_jsonb(h) - 'person_id' order by case h.degree when 'دكتوراه' then 1 when 'ماجستير' then 2 else 3 end, h.awarded_on desc nulls last) from core.higher_quals h where h.person_id = x.id), '[]'),$b$);

-- معالجة من اختاروا درجة عليا كمؤهل أساسي: تُنقل للمؤهلات الأعلى (يكمل العضو الجامعة/التفاصيل) ويعود الأساسي «عالي»
select set_config('erp.actor', 'SYSTEM', true);
select set_config('erp.reason', 'نقل الدرجة العليا من المؤهل الأساسي إلى المؤهلات الأعلى (migration 135)', true);
insert into core.higher_quals(person_id, degree, track, university)
select id, qualification, null, null from core.persons where qualification in ('دبلوم دراسات عليا','ماجستير','دكتوراه');
update core.persons set qualification = 'عالي (بكالوريوس/ليسانس)' where qualification in ('دبلوم دراسات عليا','ماجستير','دكتوراه');

revoke all on all functions in schema api from public, anon, authenticated;

-- الحفظ/الحذف يرجعان الملف المحدَّث لتحديث الشاشة مباشرة
select core.patch_function('api.handle_hq(text,jsonb,uuid,uuid)'::regprocedure,
  $a$    return api.ok(jsonb_build_object('id', v_id));$a$,
  $b$    return api.ok(jsonb_build_object('id', v_id, 'profile', api.profile(v_pid)));$b$);
select core.patch_function('api.handle_hq(text,jsonb,uuid,uuid)'::regprocedure,
  $a$    return api.ok('{}'::jsonb);$a$,
  $b$    return api.ok(jsonb_build_object('profile', api.profile(v_pid)));$b$);
revoke all on all functions in schema api from public, anon, authenticated;

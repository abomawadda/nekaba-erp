-- 120: روابط تسجيل الأعضاء الجدد (تعيين جديد بلا بيانات مسجّلة)
-- الإدارة تُنشئ رابطاً (رمز عشوائي + صلاحية زمنية + حد استخدام) وترسله للمعيّنين الجدد.
-- العضو يملأ بياناته الأساسية والوظيفية من الرابط دون دخول؛ يُنشأ ملفه فوراً في السجل (نشط، النقابة العامة)
-- بحركات «افتتاحي»، ويُعلَّم «تسجيل ذاتي» ليراجعه المسؤول. بعدها يدخل بالرقم الوظيفي + آخر 4 من القومي + الموبايل ليكمل أسرته وبقية ملفه.

create table if not exists core.join_links (
  token       text primary key,
  label       text not null,
  workplace   text,                                   -- جهة عمل مقترحة (اختياري)
  expires_at  timestamptz not null,
  max_uses    int not null default 50 check (max_uses between 1 and 1000),
  uses        int not null default 0,
  active      boolean not null default true,
  created_by  text,
  created_at  timestamptz not null default now());
alter table core.join_links enable row level security;

alter table core.persons add column if not exists self_reg_at timestamptz;
alter table core.persons add column if not exists self_reg_link text references core.join_links(token);
alter table core.persons add column if not exists self_reg_reviewed boolean;

create or replace function api.join_link_ok(p_token text) returns core.join_links
language sql stable security definer set search_path = core, public as $$
  select * from core.join_links where token = p_token and active and expires_at > now() and uses < max_uses
$$;

-- ── العمليات العامة (بلا جلسة؛ حد معدل في erp-api) ──
create or replace function api.join_public(p_action text, p jsonb) returns jsonb
language plpgsql security definer set search_path = api, core, public as $f$
declare l core.join_links := api.join_link_ok(api.t(p,'token')); f jsonb := coalesce(p->'fields','{}');
  nm text := btrim(regexp_replace(coalesce(f->>'full_name',''), '\s+', ' ', 'g'));
  nid text := regexp_replace(translate(coalesce(f->>'national_id',''), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '\D', '', 'g');
  job text := regexp_replace(translate(coalesce(f->>'job_id',''), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '\s', '', 'g');
  ph text := core.norm_mobile(f->>'phone'); hd date; v_id uuid; k text; eff date;
begin
  if l.token is null then return api.err('الرابط غير صالح أو انتهت صلاحيته. اطلب رابطاً جديداً من اللجنة النقابية.'); end if;

  if p_action = 'JOIN_INFO' then
    return api.ok(jsonb_build_object('label', l.label, 'workplace', l.workplace,
      'lists', (select jsonb_object_agg(list_key, vals) from (
          select list_key, jsonb_agg(case when list_key = 'district' then jsonb_build_object('v', value, 'p', parent) else to_jsonb(value) end order by sort nulls last, value) vals
          from core.ref_lists where active and list_key in ('job_title','grade','workplace','qualification','governorate','district','marital_status','blood_type','university','emergency_relation','school_type')
          group by list_key) x)));
  end if;

  if p_action <> 'JOIN_SUBMIT' then return api.err('إجراء غير معروف.'); end if;
  if array_length(string_to_array(nm, ' '), 1) < 3 then return api.err('اكتب الاسم رباعياً كما في البطاقة (ثلاثي على الأقل).'); end if;
  if nid !~ '^[23]\d{13}$' then return api.err('الرقم القومي 14 رقماً يبدأ بـ 2 أو 3.'); end if;
  if job !~ '^\d{3,12}$' then return api.err('الرقم الوظيفي أرقام فقط.'); end if;
  if length(coalesce(ph,'')) <> 11 then return api.err('رقم الموبايل 11 رقماً يبدأ بـ 01.'); end if;
  if api.t(f,'job_title') is null or api.t(f,'grade') is null or api.t(f,'workplace') is null then
    return api.err('اختر الوظيفة والدرجة وجهة العمل.'); end if;
  begin hd := nullif(f->>'hire_date','')::date; exception when others then return api.err('تاريخ التعيين غير صحيح.'); end;
  if hd is null or hd > current_date + 31 or hd < date '1970-01-01' then return api.err('اكتب تاريخ التعيين.'); end if;
  if exists (select 1 from core.persons where job_id = job) then
    return api.err('الرقم الوظيفي مسجّل بالفعل — ادخل من شاشة الدخول برقمك الوظيفي، أو كلّم اللجنة إن لم يكن ملفك.'); end if;
  if exists (select 1 from core.persons where national_id = nid) then
    return api.err('الرقم القومي مسجّل بالفعل — كلّم اللجنة النقابية لمراجعة ملفك.'); end if;
  perform core.list_check('job_title', api.t(f,'job_title'));
  perform core.list_check('grade', api.t(f,'grade'));
  perform core.list_check('workplace', api.t(f,'workplace'));

  insert into core.persons(full_name, national_id, job_id, phone, hire_date, person_type, self_reg_at, self_reg_link, self_reg_reviewed)
    values (nm, nid, job, ph, hd, 'موظف', now(), l.token, false) returning id into v_id;
  -- بقية الحقول الذاتية عبر نفس دالة الحفظ (تتحقق من القوائم والصيغ)
  for k in select x from jsonb_object_keys(f) x where x = any(api.self_fields()) and x <> 'phone' order by x <> 'gov', x <> 'university', x loop
    perform api.set_person_field(v_id, k, case when k = 'emergency' then (f->k)::text else nullif(btrim(f->>k),'') end);
  end loop;
  eff := least(hd, current_date);
  insert into core.person_movements(person_id, kind, field, to_value, effective_date, notes, created_by)
  select v_id, 'افتتاحي', x.fld, x.val, eff, 'تسجيل ذاتي برابط: ' || l.label, 'join:' || l.token
  from (values ('job_title', api.t(f,'job_title')), ('grade', api.t(f,'grade')), ('workplace', api.t(f,'workplace')),
               ('union_org', 'النقابة العامة'), ('member_state', 'نشط')) x(fld, val);
  update core.join_links set uses = uses + 1 where token = l.token;
  return api.ok(jsonb_build_object('name', nm, 'jobId', job));
exception
  when unique_violation then return api.err('البيانات مسجّلة بالفعل (الرقم الوظيفي أو القومي أو الموبايل).');
  when check_violation then return api.err('تأكد من صحة البيانات (القومي/الموبايل).');
  when raise_exception then return api.err(sqlerrm);
end $f$;

-- ── إدارة الروابط ومراجعة المسجّلين (صلاحية profile.edit) ──
create or replace function api.handle_join_admin(p_action text, p jsonb, uid uuid) returns jsonb
language plpgsql security definer set search_path = api, core, public as $f$
declare tok text;
begin
  if uid is null then return api.err('انتهت الجلسة. سجّل الدخول مرة أخرى.') || '{"expired":true}'; end if;
  if not core.can(uid, 'profile.edit') then return api.err('غير مسموح.'); end if;
  if p_action = 'JOINADM_LIST' then
    return api.ok(jsonb_build_object(
      'links', coalesce((select jsonb_agg(jsonb_build_object('token', token, 'label', label, 'workplace', workplace, 'expires_at', expires_at,
          'max_uses', max_uses, 'uses', uses, 'active', active and expires_at > now() and uses < max_uses, 'created_at', created_at) order by created_at desc)
        from core.join_links), '[]'),
      'pending', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'full_name', c.full_name, 'job_id', c.job_id, 'job_title', c.job_title,
          'grade', c.grade, 'workplace', c.workplace, 'hire_date', c.hire_date, 'self_reg_at', p2.self_reg_at, 'link', l.label) order by p2.self_reg_at desc)
        from core.persons p2 join core.person_current c on c.id = p2.id left join core.join_links l on l.token = p2.self_reg_link
        where p2.self_reg_at is not null and not coalesce(p2.self_reg_reviewed, false)), '[]')));
  elsif p_action = 'JOINADM_CREATE' then
    if api.t(p,'label') is null then return api.err('اكتب اسماً للرابط (مثال: دفعة تعيين ديسمبر).'); end if;
    tok := encode(extensions.gen_random_bytes(12), 'hex');
    insert into core.join_links(token, label, workplace, expires_at, max_uses, created_by)
      values (tok, api.t(p,'label'), api.t(p,'workplace'),
              now() + make_interval(days => least(greatest(coalesce(nullif(p->>'days','')::int, 14), 1), 90)),
              least(greatest(coalesce(nullif(p->>'maxUses','')::int, 50), 1), 1000), uid::text);
    return api.ok(jsonb_build_object('token', tok));
  elsif p_action = 'JOINADM_STOP' then
    update core.join_links set active = false where token = api.t(p,'token'); return api.ok('{}');
  elsif p_action = 'JOINADM_REVIEW' then
    update core.persons set self_reg_reviewed = true where id = (p->>'id')::uuid and self_reg_at is not null; return api.ok('{}');
  end if;
  return api.err('إجراء غير معروف.');
end $f$;

select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$if p_action = 'VERIFY_CARD' then return api.verify_card(p); end if;$a$,
  $b$if p_action = 'VERIFY_CARD' then return api.verify_card(p); end if;
  if p_action in ('JOIN_INFO','JOIN_SUBMIT') then return api.join_public(p_action, p); end if;
  if p_action like 'JOINADM\_%' then return api.handle_join_admin(p_action, p, api.session_user(s)); end if;$b$);

revoke all on all functions in schema api from public, anon, authenticated;

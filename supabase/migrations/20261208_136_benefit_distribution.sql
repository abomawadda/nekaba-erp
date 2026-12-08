-- 136: أداة «توزيع مزايا نشاط سابق»: نشاط تاريخي + كشف مستفيدين ⇒ قيود في benefits.ledger مربوطة بالنشاط (بلا قيود محاسبية)
create table if not exists benefits.past_events (
  id bigserial primary key,
  title text not null, kind text not null, category text not null, event_date date not null,
  decision_ref text, notes text, status text not null default 'معتمد' check (status in ('معتمد','ملغى')),
  created_by text, created_at timestamptz not null default now(), cancel_reason text
);
revoke all on benefits.past_events from public, anon, authenticated;
drop trigger if exists pe_audit on benefits.past_events;
create trigger pe_audit after insert or update or delete on benefits.past_events for each row execute function audit.track();

create or replace function api.ben_dist(p_action text, p jsonb, uid uuid) returns jsonb
language plpgsql security definer set search_path to 'core','public' as $$
declare v_user text := (select coalesce(username, '?') from core.users where id = uid);
  ev benefits.past_events; v_id bigint; r jsonb; ins int := 0; skip int := 0; x jsonb;
begin
  if not core.can(uid, 'benefits.manage') then return api.err('غير مسموح: يلزم صلاحية إدارة المزايا.'); end if;

  if p_action = 'BEN_DIST_LIST' then
    return api.ok(jsonb_build_object('events', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'title', e.title, 'kind', e.kind, 'category', e.category,
        'date', e.event_date, 'decision', e.decision_ref, 'notes', e.notes, 'status', e.status, 'by', e.created_by, 'at', e.created_at,
        'n', (select count(*) from benefits.ledger l where l.source_module = 'الأنشطة' and l.source_ref = 'EV:' || e.id and l.status = 'فعّالة'),
        'total', (select coalesce(sum(amount), 0) from benefits.ledger l where l.source_module = 'الأنشطة' and l.source_ref = 'EV:' || e.id and l.status = 'فعّالة'))
        order by e.event_date desc, e.id desc) from benefits.past_events e), '[]'),
      'categories', coalesce((select jsonb_agg(distinct category) from benefits.ledger), '[]')));

  elsif p_action = 'BEN_DIST_ROWS' then
    return api.ok(jsonb_build_object('rows', coalesce((select jsonb_agg(jsonb_build_object('job_id', pc.job_id, 'name', pc.full_name, 'workplace', pc.workplace,
        'amount', l.amount, 'notes', l.notes, 'status', l.status) order by pc.full_name)
      from benefits.ledger l join core.person_current pc on pc.id = l.person_id where l.source_module = 'الأنشطة' and l.source_ref = 'EV:' || (p->>'id')), '[]')));

  elsif p_action = 'BEN_DIST_PREVIEW' then
    -- كل سطر: رقم وظيفي [مبلغ] [ملاحظة] — بفاصل تاب أو فاصلة أو مسافة؛ المبلغ الافتراضي p.amount
    with lines as (
      select n, btrim(l) l from unnest(string_to_array(replace(coalesce(p->>'text',''), E'\r', ''), E'\n')) with ordinality t(l, n) where btrim(l) <> ''),
    tok as (
      select n, l, regexp_split_to_array(regexp_replace(translate(l, '٠١٢٣٤٥٦٧٨٩', '0123456789'), '[,،;\t]+', ' ', 'g'), '\s+') a from lines),
    parsed as (
      select n, l, a[1] job_id,
        case when a[2] ~ '^\d+(\.\d+)?$' then a[2]::numeric else nullif(p->>'amount','')::numeric end amount,
        nullif(btrim(array_to_string(case when a[2] ~ '^\d+(\.\d+)?$' then a[3:] else a[2:] end, ' ')), '') note from tok),
    m as (
      select pr.*, pc.id pid, pc.full_name, pc.workplace, count(*) over (partition by pr.job_id) dup from parsed pr left join core.person_current pc on pc.job_id = pr.job_id)
    select jsonb_agg(jsonb_build_object('n', n, 'job_id', job_id, 'personId', pid, 'name', full_name, 'workplace', workplace, 'amount', amount, 'note', note,
        'error', case when pid is null then 'رقم وظيفي غير موجود' when coalesce(amount, 0) <= 0 then 'بلا مبلغ' when dup > 1 then 'مكرر في الكشف'
                      when nullif(p->>'eventId','') is not null and exists (select 1 from benefits.ledger z where z.source_module = 'الأنشطة' and z.source_ref = 'EV:' || (p->>'eventId') and z.person_id = pid) then 'مسجّل في هذا النشاط' end,
        'warn', case when pid is not null and exists (select 1 from benefits.ledger z where z.person_id = pid and z.status = 'فعّالة' and z.category = p->>'category'
                      and (nullif(p->>'date','') is null or z.benefit_date between (p->>'date')::date - 45 and (p->>'date')::date + 45 or z.benefit_date = '2025-08-31'))
                      then 'له قيد سابق بنفس البند — تأكد أنه ليس تكراراً' end) order by n) into r from m;
    return api.ok(jsonb_build_object('rows', coalesce(r, '[]')));

  elsif p_action = 'BEN_DIST_POST' then
    x := coalesce(p->'event', '{}');
    if nullif(x->>'id','') is not null then
      select * into ev from benefits.past_events where id = (x->>'id')::bigint and status = 'معتمد';
      if ev.id is null then return api.err('النشاط غير موجود أو ملغى.'); end if;
    else
      if coalesce(btrim(x->>'title'),'') = '' then return api.err('اكتب اسم النشاط.'); end if;
      if coalesce(x->>'kind','') not in ('منحة','دعم','إعفاء','خصم','بدل','جائزة','ميزة عينية') then return api.err('نوع الميزة غير صحيح.'); end if;
      if coalesce(btrim(x->>'category'),'') = '' then return api.err('اكتب البند (مثلاً: دعم رحلة).'); end if;
      if nullif(x->>'date','') is null or (x->>'date')::date > current_date then return api.err('تاريخ النشاط غير صحيح (لا يكون في المستقبل).'); end if;
      insert into benefits.past_events(title, kind, category, event_date, decision_ref, notes, created_by)
      values (btrim(x->>'title'), x->>'kind', btrim(x->>'category'), (x->>'date')::date, nullif(btrim(coalesce(x->>'decision','')),''), nullif(btrim(coalesce(x->>'notes','')),''), v_user)
      returning * into ev;
    end if;
    if jsonb_array_length(coalesce(p->'rows','[]')) = 0 then return api.err('الكشف فارغ.'); end if;
    perform set_config('erp.reason', 'توزيع مزايا نشاط سابق: ' || ev.title, true);
    for x in select * from jsonb_array_elements(p->'rows') loop
      if nullif(x->>'personId','') is null or coalesce((x->>'amount')::numeric, 0) <= 0 then skip := skip + 1; continue; end if;
      if benefits.record((x->>'personId')::uuid, ev.event_date, ev.kind, ev.category, (x->>'amount')::numeric, 'الأنشطة', 'EV:' || ev.id,
           ev.title || coalesce(' — ' || ev.decision_ref, ''), null, nullif(x->>'note','')) is null then skip := skip + 1; else ins := ins + 1; end if;
    end loop;
    return api.ok(jsonb_build_object('id', ev.id, 'inserted', ins, 'skipped', skip));

  elsif p_action = 'BEN_DIST_CANCEL' then
    if length(coalesce(btrim(p->>'reason'),'')) < 5 then return api.err('اكتب سبب الإلغاء.'); end if;
    update benefits.past_events set status = 'ملغى', cancel_reason = btrim(p->>'reason') where id = (p->>'id')::bigint and status = 'معتمد' returning * into ev;
    if ev.id is null then return api.err('النشاط غير موجود أو ملغى من قبل.'); end if;
    perform set_config('erp.reason', 'إلغاء توزيع: ' || btrim(p->>'reason'), true);
    update benefits.ledger set status = 'ملغاة' where source_module = 'الأنشطة' and source_ref = 'EV:' || ev.id;
    return api.ok('{}'::jsonb);
  end if;
  return api.err('عملية غير معروفة.');
exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then return api.err('قيمة أو تاريخ غير صحيح.');
end $$;

select core.patch_function('api.handle_benefits(text,jsonb,uuid,uuid)'::regprocedure,
  $a$  if p_action in ('BEN_ADD','BEN_UPDATE','BEN_CANCEL') then return api.benefit_manage(p_action, p, uid); end if;$a$,
  $b$  if p_action in ('BEN_ADD','BEN_UPDATE','BEN_CANCEL') then return api.benefit_manage(p_action, p, uid); end if;
  if p_action like 'BEN\_DIST\_%' then return api.ben_dist(p_action, p, uid); end if;$b$);
revoke all on all functions in schema api from public, anon, authenticated;

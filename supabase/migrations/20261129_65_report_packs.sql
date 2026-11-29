-- حزمة التقارير المرنة حسب الجهة (REVIEW §7.3): سجل مرقّم لكل حزمة تُصدر (الجهة، الفترة، الأقسام، من أصدرها)
-- المحتوى نفسه يُجلب من نفس تقارير الخادم المعتمدة (لا حسابات في المتصفح)؛ هذا السجل للترقيم والتتبع الرقابي.
create table if not exists core.report_packs (
  id          uuid primary key default gen_random_uuid(),
  pack_no     text not null unique,
  audience    text not null check (audience in ('جهة رقابية','مجلس الإدارة','الجمعية العمومية','النقابة العامة','مخصص')),
  addressee   text,
  year        int,
  sections    text[] not null check (cardinality(sections) > 0),
  notes       text,
  issued_by   text not null,
  issued_at   timestamptz not null default now()
);
alter table core.report_packs enable row level security;
create trigger report_packs_audit after insert or update or delete on core.report_packs for each row execute function audit.track();

select core.patch_function('api.handle_reports(text,jsonb,uuid)'::regprocedure,
  $a$if p_action = 'REP_OVERVIEW' then$a$,
  $b$if p_action = 'REP_PACK_ISSUE' then
    declare v_secs text[] := array(select jsonb_array_elements_text(coalesce(p->'sections','[]'::jsonb)) intersect
                                   select unnest(array['fs','tb','bud','bank','adv','grt','dec','ben']));
            v_aud text := coalesce(nullif(trim(p->>'audience'),''), 'مخصص');
            v_yr int := nullif(p->>'year','')::int; v_no text;
    begin
      if cardinality(v_secs) = 0 then return api.err('اختر قسماً واحداً على الأقل.'); end if;
      v_no := core.next_doc_no('PACK', 'حزمة', coalesce(v_yr, extract(year from current_date)::int));
      insert into core.report_packs(pack_no, audience, addressee, year, sections, notes, issued_by)
      values (v_no, v_aud, nullif(trim(p->>'addressee'),''), v_yr, v_secs, nullif(trim(p->>'notes'),''), uid::text);
      return api.ok(jsonb_build_object('pack_no', v_no, 'sections', to_jsonb(v_secs), 'issued_at', now(),
        'signatories', governance.signatories_at(current_date)));
    end;
  elsif p_action = 'REP_PACK_LIST' then
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object('pack_no', r.pack_no, 'audience', r.audience,
      'addressee', r.addressee, 'year', r.year, 'sections', r.sections, 'issued_by', api.actor_label(r.issued_by), 'issued_at', r.issued_at) order by r.issued_at desc)
      from (select * from core.report_packs order by issued_at desc limit 50) r), '[]'::jsonb)));
  elsif p_action = 'REP_OVERVIEW' then$b$);

revoke all on all functions in schema api from public, anon, authenticated;
revoke all on all functions in schema core from public, anon, authenticated;

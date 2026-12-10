-- 190: (أ) تقسيم api.handle_dvb (27 ألف حرف) إلى دالتين أصغر بلا أي تغيير في المنطق:
--      api.handle_dvb_member: عمليات العضو والعامة (العروض، الحجز، طلباتي، الإلغاء، قبول السعر، البحث المختصر، IMEI)
--      api.handle_dvb_admin : عمليات الإدارة (بعد شرط devices.manage كما كان)
--      وapi.handle_dvb يصبح موجّهاً فقط. التقسيم آلي من نص الدالة الحالي عند مرساتين، ويرفض إن غابت أي مرساة.
-- (ب) سحب EXECUTE من 3 دوال مُشغّلات كانت متاحة لـ anon (اختبار الانحدار 7.1).
do $m$
declare
  src text; i_begin int; i_split int; pre text; blk1 text; blk2 text;
  split_mark constant text := E'\n  if not staff then return api.err(''غير مسموح.''); end if;\n';
  cfg constant text := E'language plpgsql set search_path to ''core'', ''public'', ''extensions'', ''pg_temp''';
begin
  select prosrc into src from pg_proc where oid = 'api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure;
  if position('handle_dvb_member' in src) > 0 then raise notice 'مقسّمة من قبل'; return; end if;
  i_begin := position(E'\nbegin\n' in src);
  i_split := position(split_mark in src);
  if i_begin = 0 or i_split = 0 or position(split_mark in substr(src, i_split + 1)) > 0
     or position(E'\n  if p_action = ''DVB_SET_IMEI'' then' in src) = 0
     or position(E'\n  if p_action = ''DVB_ADMIN'' then' in src) < i_split then
    raise exception 'المرساة غير موجودة أو مكررة في api.handle_dvb — أوقف التقسيم';
  end if;
  pre  := substr(src, 1, i_begin + 6);                      -- declare … begin\n
  blk1 := substr(src, i_begin + 7, i_split - i_begin - 7);  -- if p_action = 'DVB_SET_IMEI' … end if;
  blk2 := substr(src, i_split);                             -- if not staff … end

  execute format('create or replace function api.handle_dvb_member(p_action text, p jsonb, uid uuid, pid uuid) returns jsonb %s as %L', cfg,
    pre || blk1 || E'\n  return api.err(''عملية غير معروفة: '' || p_action);\nend ');
  execute format('create or replace function api.handle_dvb_admin(p_action text, p jsonb, uid uuid, pid uuid) returns jsonb %s as %L', cfg,
    pre || blk2);
  execute format('create or replace function api.handle_dvb(p_action text, p jsonb, uid uuid, pid uuid) returns jsonb %s as %L', cfg,
    E'\nbegin\n  -- موجّه فقط (migration 190): عمليات العضو والعامة ثم الإدارة\n'
    || E'  if p_action in (''DVB_SET_IMEI'',''DVB_PERSON_SEARCH'',''DVB_TYPES'',''DVB_MY'',''DVB_OFFERS'',''DVB_REQUEST'',''DVB_NOTIFY_ME'',''DVB_CANCEL_MY'',''DVB_PRICE_ACK'') then\n'
    || E'    return api.handle_dvb_member(p_action, p, uid, pid);\n  end if;\n'
    || E'  return api.handle_dvb_admin(p_action, p, uid, pid);\nend ');
end $m$;

-- كل فروع الكتلة الأولى يجب أن تكون في قائمة الموجّه
do $c$
declare v text;
begin
  select string_agg(m[1], ',') into v
  from pg_proc p, regexp_matches(p.prosrc, E'\n  (?:els)?if p_action = ''([A-Z_]+)'' then', 'g') m
  where p.oid = 'api.handle_dvb_member(text,jsonb,uuid,uuid)'::regprocedure
    and m[1] not in ('DVB_SET_IMEI','DVB_PERSON_SEARCH','DVB_TYPES','DVB_MY','DVB_OFFERS','DVB_REQUEST','DVB_NOTIFY_ME','DVB_CANCEL_MY','DVB_PRICE_ACK');
  if v is not null then raise exception 'عمليات في دالة العضو غير موجّهة: %', v; end if;
end $c$;

revoke all on function core.chk_active_has_union() from public, anon, authenticated;
revoke all on function benefits.default_nature(text,text,text) from public, anon, authenticated;
revoke all on function benefits.ledger_nature_tg() from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;
revoke all on all functions in schema core, benefits from public, anon, authenticated;

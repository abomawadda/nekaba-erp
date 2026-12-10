-- 184: تسجيل الاستلام: IMEI/الرقم التسلسلي (اختياري) + ملاحظة + من سلّم — لإيصال الاستلام الفردي وكشف التسليم
alter table activities.dvb_requests add column if not exists imei text, add column if not exists delivered_by text, add column if not exists delivery_note text;

-- DVB_ACT → مستلم يقبل imei/note اختيارياً؛ IMEI بين 6 و20 حرفاً/رقماً إن أُدخل
select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$    elsif v_st not in ('مؤكد','جاهز للاستلام','مستلم','ملغى') then return api.err('إجراء غير معروف.'); end if;$a$,
  $b$    elsif v_st not in ('مؤكد','جاهز للاستلام','مستلم','ملغى') then return api.err('إجراء غير معروف.');
    elsif v_st = 'مستلم' and api.t(p,'imei') is not null and api.t(p,'imei') !~ '^[A-Za-z0-9-]{6,20}$' then return api.err('IMEI / الرقم التسلسلي: من 6 إلى 20 حرفاً أو رقماً (أو اتركه فارغاً).'); end if;$b$);
select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$      delivered_at = case when v_st = 'مستلم' then now() else delivered_at end,$a$,
  $b$      delivered_at = case when v_st = 'مستلم' then now() else delivered_at end,
      imei = case when v_st = 'مستلم' then upper(api.t(p,'imei')) else imei end,
      delivery_note = case when v_st = 'مستلم' then api.t(p,'note') else delivery_note end,
      delivered_by = case when v_st = 'مستلم' then a else delivered_by end,$b$);

-- تعديل IMEI لطلب مستلم لاحقاً (المسئول)
select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$  if p_action = 'DVB_PERSON_SEARCH' then$a$,
  $b$  if p_action = 'DVB_SET_IMEI' then
    if not staff then return api.err('غير مسموح.'); end if;
    select * into rq from activities.dvb_requests where id = (p->>'id')::uuid for update;
    if not found or rq.status <> 'مستلم' then return api.err('يُسجَّل IMEI للأجهزة المستلمة فقط.'); end if;
    if api.t(p,'imei') is not null and api.t(p,'imei') !~ '^[A-Za-z0-9-]{6,20}$' then return api.err('IMEI / الرقم التسلسلي: من 6 إلى 20 حرفاً أو رقماً.'); end if;
    update activities.dvb_requests set imei = upper(api.t(p,'imei')) where id = rq.id;
    return api.ok(jsonb_build_object('request', api.dvb_req_json(rq.id, true)));

  elsif p_action = 'DVB_PERSON_SEARCH' then$b$);

select core.patch_function('api.dvb_req_json(uuid,boolean)'::regprocedure,
  $a$'ready_at', r.ready_at, 'reminded_at', r.reminded_at,$a$,
  $b$'ready_at', r.ready_at, 'reminded_at', r.reminded_at, 'imei', r.imei, 'delivery_note', r.delivery_note,
    'delivered_by', (select coalesce(pp.full_name, u.username) from core.users u left join core.persons pp on pp.id = u.person_id where u.id::text = r.delivered_by),$b$);

revoke all on all functions in schema api from public, anon, authenticated;

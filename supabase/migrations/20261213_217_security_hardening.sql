-- 217: حزمة الأمان (د) — تثبيت search_path لـ 38 دالة + RLS على 8 جداول (منع كامل؛ الوصول عبر erp-api فقط)
-- استُثنيت 5 دوال SQL مساعدة بلا SECURITY DEFINER (today_eg, norm_mobile, state_at, entry_is_effective, entry_in_bank): تثبيت search_path يمنع تضمينها (inlining) في استعلامات التقارير.

alter function treasury.settlement_carry(treasury.settlements) set search_path to 'treasury', 'core', 'public', 'extensions', 'pg_temp';
alter function audit.track_document() set search_path to 'audit', 'core', 'public', 'extensions', 'pg_temp';
alter function api.report_overview(integer) set search_path to 'api', 'core', 'public', 'extensions', 'pg_temp';
alter function treasury.reorder_cheques(jsonb,uuid) set search_path to 'treasury', 'core', 'public', 'extensions', 'pg_temp';
alter function core.sync_legal_retirements(text) set search_path to 'core', 'public', 'extensions', 'pg_temp';
alter function core.poll_is_open(core.polls) set search_path to 'core', 'public', 'extensions', 'pg_temp';
alter function core.movement_target(text) set search_path to 'core', 'public', 'extensions', 'pg_temp';
alter function treasury.same_custodian(uuid,text,uuid,text) set search_path to 'treasury', 'core', 'public', 'extensions', 'pg_temp';
alter function core.patch_function(regprocedure,text,text) set search_path to 'core', 'public', 'extensions', 'pg_temp';
alter function treasury.cheque_basis_trg() set search_path to 'treasury', 'core', 'public', 'extensions', 'pg_temp';
alter function activities.dvb_cat_add(text,text,text) set search_path to 'activities', 'core', 'public', 'extensions', 'pg_temp';
alter function core.chk_dates() set search_path to 'core', 'public', 'extensions', 'pg_temp';
alter function activities.dvb_priority(uuid,uuid) set search_path to 'activities', 'core', 'public', 'extensions', 'pg_temp';
alter function finance.policy_manual_trg() set search_path to 'finance', 'core', 'public', 'extensions', 'pg_temp';
alter function finance.policy_cheque_trg() set search_path to 'finance', 'core', 'public', 'extensions', 'pg_temp';
alter function core.b32_decode(text) set search_path to 'core', 'public', 'extensions', 'pg_temp';
alter function core.b32_encode(bytea) set search_path to 'core', 'public', 'extensions', 'pg_temp';
alter function core.totp_check(text,text,bigint) set search_path to 'core', 'public', 'extensions', 'pg_temp';
alter function activities.dvb_active(uuid) set search_path to 'activities', 'core', 'public', 'extensions', 'pg_temp';
alter function core.patch_function_re(regprocedure,text,text) set search_path to 'core', 'public', 'extensions', 'pg_temp';
alter function activities.dvb_plans(numeric,jsonb) set search_path to 'activities', 'core', 'public', 'extensions', 'pg_temp';
alter function activities.dvb_limit(uuid) set search_path to 'activities', 'core', 'public', 'extensions', 'pg_temp';
alter function api.handle_notifications(text,jsonb,uuid,uuid) set search_path to 'api', 'core', 'public', 'extensions', 'pg_temp';
alter function core.field_list(text) set search_path to 'core', 'public', 'extensions', 'pg_temp';
alter function core.legal_retirement_date(date,text) set search_path to 'core', 'public', 'extensions', 'pg_temp';
alter function treasury.check_cheque_no() set search_path to 'treasury', 'core', 'public', 'extensions', 'pg_temp';
alter function finance.reorder_ledger(jsonb,uuid) set search_path to 'finance', 'core', 'public', 'extensions', 'pg_temp';
alter function treasury.admin_edit_receipt(jsonb,uuid) set search_path to 'treasury', 'core', 'public', 'extensions', 'pg_temp';
alter function treasury.admin_delete_receipt(jsonb,uuid) set search_path to 'treasury', 'core', 'public', 'extensions', 'pg_temp';
alter function treasury.admin_edit_cheque(jsonb,uuid) set search_path to 'treasury', 'core', 'public', 'extensions', 'pg_temp';
alter function core.b64url(bytea) set search_path to 'core', 'public', 'extensions', 'pg_temp';
alter function core.mfa_deadline() set search_path to 'core', 'public', 'extensions', 'pg_temp';
alter function api.benefits_of(uuid,integer) set search_path to 'api', 'core', 'public', 'extensions', 'pg_temp';

alter table finance.ledger_order enable row level security;
alter table core.nid_governorates enable row level security;
alter table core.security_alerts enable row level security;
alter table core.access_reviews enable row level security;
alter table core.higher_quals enable row level security;
alter table benefits.past_events enable row level security;
alter table legacy.benefits_purged_20261209 enable row level security;
alter table core.ntf_batches enable row level security;

revoke all on all functions in schema api from public, anon, authenticated;

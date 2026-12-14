-- 227: تثبيت search_path لدوال مساعدة (ملاحظة Supabase Advisor: function_search_path_mutable)
alter function finance.entry_in_bank(uuid) set search_path = pg_catalog, public;
alter function finance.entry_is_effective(uuid) set search_path = pg_catalog, public;
alter function core.norm_mobile(text) set search_path = pg_catalog, public;
alter function core.state_at(uuid,text,date) set search_path = pg_catalog, public;
alter function core.today_eg() set search_path = pg_catalog, public;
revoke all on all functions in schema core from public, anon, authenticated;
revoke all on all functions in schema finance from public, anon, authenticated;

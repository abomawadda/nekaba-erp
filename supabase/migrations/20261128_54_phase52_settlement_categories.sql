-- المرحلة 52: إضافة عناصر مصروفات جديدة لقائمة التسويات (finance.category_map)
-- + إرجاع قائمة البنود والحسابات وجميع الاجتماعات بحضورها في FIN_SETTLE_HELP لدعم بدل الضيافة وبدل الانتقال الذكي

CREATE OR REPLACE FUNCTION api.settle_categories_json()
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path TO 'core', 'public', 'extensions', 'pg_temp'
AS $function$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'category', cm.category,
    'account', cm.account,
    'account_name', a.name
  ) ORDER BY
    CASE cm.category WHEN 'بدل جلسات' THEN 1 WHEN 'بدل ضيافة' THEN 2 WHEN 'بدل انتقال' THEN 3 ELSE 10 END,
    cm.category
  ), '[]')
  FROM finance.category_map cm
  JOIN finance.accounts a ON a.code = cm.account
$function$;

CREATE OR REPLACE FUNCTION api.settle_all_meetings_json()
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path TO 'core', 'public', 'extensions', 'pg_temp'
AS $function$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', m.id,
    'meeting_no', m.meeting_no,
    'title', m.title,
    'meeting_date', m.meeting_date,
    'present', (SELECT count(*) FROM governance.attendance a WHERE a.meeting_id = m.id AND a.status = 'حاضر'),
    'attendees', coalesce((
      SELECT jsonb_agg(jsonb_build_object('person_id', a.person_id, 'job_id', p.job_id, 'full_name', p.full_name, 'role', governance.board_role_at(a.person_id, m.meeting_date)) ORDER BY p.job_id)
      FROM governance.attendance a
      JOIN core.persons p ON p.id = a.person_id
      WHERE a.meeting_id = m.id AND a.status = 'حاضر'
    ), '[]')
  ) ORDER BY m.meeting_date DESC, m.meeting_no DESC), '[]')
  FROM governance.meetings m
  WHERE m.meeting_date <= current_date
$function$;

CREATE OR REPLACE FUNCTION api.settle_exp_accounts_json()
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path TO 'core', 'public', 'extensions', 'pg_temp'
AS $function$
  SELECT coalesce(jsonb_agg(jsonb_build_object('code', code, 'name', name) ORDER BY code), '[]')
  FROM finance.accounts
  WHERE type = 'مصروفات' AND length(code) = 4
$function$;

-- ربط FIN_CAT_ADD وتحديث FIN_SETTLE_HELP داخل api.handle_finance
DO $$
DECLARE
  d text := pg_get_functiondef('api.handle_finance(text,jsonb,uuid)'::regprocedure);
BEGIN
  -- 1) إضافة categories و all_meetings و expense_accounts إلى FIN_SETTLE_HELP
  IF position('settle_categories_json' IN d) = 0 THEN
    d := replace(
      d,
      $a$'meetings', governance.unpaid_allowance_meetings()$a$,
      $b$'meetings', governance.unpaid_allowance_meetings(), 'all_meetings', api.settle_all_meetings_json(), 'categories', api.settle_categories_json(), 'expense_accounts', api.settle_exp_accounts_json()$b$
    );
  END IF;

  -- 2) إضافة عملية FIN_CAT_ADD لحفظ بند مصروف جديد في السيرفر (finance.category_map)
  IF position('FIN_CAT_ADD' IN d) = 0 THEN
    d := replace(
      d,
      $a$elsif p_action = 'FIN_SETTLE_HELP' then$a$,
      $b$elsif p_action = 'FIN_CAT_ADD' then
    if not (core.can(uid,'treasury.settlement') or core.can(uid,'finance.journal')) then return api.err('غير مسموح.'); end if;
    if coalesce(trim(p->>'category'),'') = '' then return api.err('اسم البند مطلوب.'); end if;
    if not exists (select 1 from finance.accounts where code = coalesce(nullif(trim(p->>'account'),''), '5501') and type = 'مصروفات') then
      return api.err('حساب المصروف غير صحيح.');
    end if;
    insert into finance.category_map(category, account)
    values (trim(p->>'category'), coalesce(nullif(trim(p->>'account'),''), '5501'))
    on conflict (category) do update set account = excluded.account;
    return api.ok(jsonb_build_object('category', trim(p->>'category'), 'categories', api.settle_categories_json()));
  elsif p_action = 'FIN_SETTLE_HELP' then$b$
    );
  END IF;

  EXECUTE d;
END $$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA api FROM public, anon, authenticated;

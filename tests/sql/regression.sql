-- اختبارات الانحدار لمنطق الخادم (الأولوية 4 — مراجعة 6 ديسمبر)
-- التشغيل: الصق الملف كاملاً في SQL Editor أو execute_sql على مشروع mynekaba.
-- الكتلة تنتهي دائماً بـ raise ⇒ كل ما كتبته الاختبارات يُلغى (rollback) نجحت أو فشلت؛ لا أثر على البيانات.
-- النتيجة: رسالة «✓ نجحت كل الاختبارات (N)» أو «✗ فشل K من N» مع قائمة الإخفاقات.
-- عند إضافة ميزة: أضف حالتها هنا قبل الدمج.

do $tests$
declare
  n int := 0; fails text[] := '{}';
  sa jsonb; sm jsonb; sb jsonb; r jsonb; v numeric; v2 numeric; t text; pid uuid; fid uuid;

begin
  select jsonb_build_object('uid', id, 'pid', person_id, 'sv', session_ver) into sa from core.users where username = 'admin';
  select jsonb_build_object('uid', u.id, 'pid', u.person_id, 'sv', u.session_ver) into sm
    from core.users u where u.username is null and u.person_id is not null and u.active
      and not exists (select 1 from core.user_roles x where x.user_id = u.id and x.role not in ('MEMBER','NON_MEMBER'))
      and not exists (select 1 from governance.board_seats s where s.person_id = u.person_id) limit 1;   -- 239: لأصحاب المقاعد حسابات جاهزة
  if sa is null or sm is null then raise exception 'إعداد الاختبار: لا يوجد مستخدم admin أو عضو نشط'; end if;
  pid := (sm->>'pid')::uuid;

  -- ═════ 1) المحاسبة: سلامة القيود ═════
  n := n + 1; select coalesce(sum(debit - credit), 0) into v from finance.lines;
  if v <> 0 then fails := fails || format('1.1 مجموع كل السطور ليس صفراً (%s)', v); end if;

  n := n + 1; select count(*) into v from (select entry_id from finance.lines group by entry_id having sum(debit) <> sum(credit)) q;
  if v > 0 then fails := fails || format('1.2 %s قيد غير متوازن', v); end if;

  n := n + 1; select count(*) into v from finance.entries e where not exists (select 1 from finance.lines l where l.entry_id = e.id);
  if v > 0 then fails := fails || format('1.3 %s قيد بلا سطور', v); end if;

  n := n + 1; select count(*) into v from finance.lines where debit < 0 or credit < 0 or (debit > 0 and credit > 0);
  if v > 0 then fails := fails || format('1.4 %s سطر بمدين/دائن سالب أو بالاثنين', v); end if;

  n := n + 1; select count(*) into v from finance.lines l where not exists (select 1 from finance.accounts a where a.code = l.account and a.postable);
  if v > 0 then fails := fails || format('1.5 %s سطر على حساب غير موجود أو غير قابل للترحيل', v); end if;

  n := n + 1; select count(*) into v from (select entry_no from finance.entries group by entry_no having count(*) > 1) q;
  if v > 0 then fails := fails || format('1.6 %s رقم قيد مكرر', v); end if;

  -- ═════ 2) الشيكات غير المصروفة (قرار 7–8 ديسمبر) ═════
  n := n + 1;
  select coalesce(sum(debit - credit), 0) into v from finance.lines where account = '1102' and finance.entry_is_effective(entry_id);
  select coalesce(sum(debit - credit), 0) into v2 from finance.lines where account = '1102' and finance.entry_in_bank(entry_id);
  if v2 - v <> (select coalesce(sum(amount), 0) from treasury.cheques where bank_account = '1102' and status <> 'ملغى' and cleared_date is null) then
    fails := fails || format('2.1 الفرق بين كشف البنك (%s) والدفتر (%s) لا يساوي الشيكات المعلّقة', v2, v); end if;

  n := n + 1; select coalesce(sum(l.debit - l.credit), 0) into v from finance.lines l where not finance.entry_is_effective(l.entry_id);
  if v <> 0 then fails := fails || format('2.2 صافي قيود الشيكات الملغاة ليس صفراً (%s)', v); end if;

  n := n + 1; select coalesce(sum(debit), 0) into v from finance.trial_balance('1900-01-01', current_date);
  select coalesce(sum(credit), 0) into v2 from finance.trial_balance('1900-01-01', current_date);
  if v <> v2 then fails := fails || format('2.3 ميزان المراجعة غير متوازن (%s ≠ %s)', v, v2); end if;

  n := n + 1; t := pg_get_functiondef('api.ops_statement(jsonb)'::regprocedure);
  if position('entry_in_bank' in t) = 0 then fails := fails || ('2.4 كشف البنك لا يستخدم entry_in_bank')::text; end if;

  n := n + 1; t := pg_get_functiondef('finance.trial_balance(date,date)'::regprocedure);
  if position('entry_in_bank' in t) > 0 then fails := fails || ('2.5 ميزان المراجعة يستبعد الشيكات غير المصروفة (يجب أن تُثبت مصروفاً مستحقاً)')::text; end if;

  -- ═════ 3) حوكمة الحذف ═════
  n := n + 1; r := treasury.admin_delete_cheque(jsonb_build_object('id', (select id from treasury.cheques limit 1)), (sa->>'uid')::uuid);
  if (r->>'success')::boolean then fails := fails || ('3.1 حذف شيك بلا سبب قُبل')::text; end if;

  n := n + 1; r := treasury.admin_delete_cheque(jsonb_build_object('id', (select id from treasury.cheques limit 1), 'reason', 'سبب كافٍ للاختبار'), (sm->>'uid')::uuid);
  if (r->>'success')::boolean then fails := fails || ('3.2 عضو عادي حذف شيكاً')::text; end if;

  n := n + 1;
  if not exists (select 1 from audit.log where action = 'MEMO' and entity_id = 'MEMO-2026-12-08') then
    fails := fails || ('3.3 مذكرة الحذف السابق غير موجودة')::text; end if;

  -- ═════ 4) الموجّه والصلاحيات (migration 115) ═════
  n := n + 1; r := api.handle_core('GET_ME', '{}', sa);
  if r->>'success' = 'false' then fails := fails || ('4.1 GET_ME للمدير فشل')::text; end if;

  n := n + 1; r := api.handle_core('SEARCH_PERSONS', '{"limit":1}', sm);
  if (r->>'success')::boolean then fails := fails || ('4.2 عضو عادي بحث في الأعضاء')::text; end if;

  n := n + 1; r := api.handle_core('SEARCH_PERSONS', '{"limit":1}', sa);
  if not (r->>'success')::boolean or jsonb_array_length(r->'items') <> 1 then fails := fails || ('4.3 بحث المدير لم يرجع نتيجة')::text; end if;

  n := n + 1; r := api.handle_core('XYZ_UNKNOWN', '{}', sa);
  if (r->>'success')::boolean or r->>'message' not like 'عملية غير معروفة%' then fails := fails || ('4.4 عملية مجهولة لم تُرفض')::text; end if;

  n := n + 1; r := api.handle_core('GET_ME', '{}', sa || '{"sv":-1}');
  if not coalesce((r->>'expired')::boolean, false) then fails := fails || ('4.5 جلسة بإصدار قديم لم تنتهِ')::text; end if;

  n := n + 1; r := api.handle_core('ADD_MOVEMENT', jsonb_build_object('personId', pid, 'field', 'grade', 'toValue', 'x', 'effectiveDate', '2026-13-45'), sa);
  if r->>'message' is distinct from 'تاريخ غير صحيح (yyyy-mm-dd).' then fails := fails || ('4.6 خطأ التاريخ لم يُترجم لرسالة')::text; end if;

  n := n + 1; r := api.handle_core('MY_COMPLETENESS', '{}', sm);
  if (r->>'pct') is null then fails := fails || ('4.7 اكتمال ملف العضو لم يرجع نسبة')::text; end if;

  n := n + 1; r := api.handle_core('MY_HISTORY', jsonb_build_object('personId', (select id from core.persons where id <> pid limit 1)), sm);
  if (r->>'success')::boolean then fails := fails || ('4.8 عضو قرأ سجل غيره')::text; end if;

  n := n + 1;
  if exists (select 1 from information_schema.columns where table_schema = 'core' and table_name = 'persons'
             and column_name not in ('self_reg_at','self_reg_link','self_reg_reviewed','profile_confirmed_at','profile_confirm_link')   -- أعمدة إدارية لروابط التسجيل/التحديث، ليست من الملف
             and column_name not in (select column_name from information_schema.columns where table_schema = 'core' and table_name = 'person_current')) then
    fails := fails || ('4.9 core.person_current ينقصه أعمدة من core.persons')::text; end if;

  -- ═════ 5) الرقم القومي والأسرة ═════
  n := n + 1; r := core.natid_info('123');
  if (r->>'valid')::boolean then fails := fails || ('5.1 رقم قومي قصير اعتُبر صالحاً')::text; end if;

  n := n + 1;
  begin
    perform core.family_prepare('{"full_name":"اختبار","relation":"ابن","gender":"أنثى"}', pid, true);
    fails := fails || ('5.2 ابن بنوع أنثى قُبل')::text;
  exception when others then null; end;

  n := n + 1;
  begin
    perform core.family_prepare('{"full_name":"اختبار","relation":"ابن","birth_date":"2999-01-01"}', pid, true);
    fails := fails || ('5.3 تاريخ ميلاد في المستقبل قُبل')::text;
  exception when others then null; end;

  n := n + 1;
  begin
    perform core.family_prepare('{"full_name":"اختبار","relation":"قيمة_غير_موجودة"}', pid, true);
    fails := fails || ('5.4 صلة قرابة خارج القائمة قُبلت')::text;
  exception when others then null; end;

  n := n + 1; r := api.handle_core('SAVE_MY_FAMILY_MEMBER', '{"member":{"full_name":"اختبار انحدار","relation":"ابن"}}', sm);
  if not coalesce((r->>'success')::boolean, false) then fails := fails || ('5.5 إضافة ابن صحيح فشلت: ' || coalesce(r->>'message',''))::text; end if;

  -- ═════ 6) الصور ═════
  n := n + 1; r := api.handle_core('PHOTO_UPLOAD', '{"data":"aGVsbG8="}', sm);
  if (r->>'success')::boolean then fails := fails || ('6.1 رفع صورة ليست JPEG قُبل')::text; end if;

  n := n + 1; r := api.handle_core('PHOTO_PENDING', '{}', sm);
  if (r->>'success')::boolean then fails := fails || ('6.2 عضو عادي رأى الصور المعلّقة')::text; end if;

  -- ═════ 8) الاعتمادات والمعاش (migration 116) ═════
  n := n + 1; r := api.handle_core('PADM_RETIRE_QUEUE', '{}', sm);
  if (r->>'success')::boolean then fails := fails || ('8.1 عضو عادي رأى قائمة المعاش')::text; end if;

  n := n + 1; r := api.handle_core('PADM_RETIRE_QUEUE', '{}', sa);
  if not (r->>'success')::boolean then fails := fails || ('8.2 قائمة المعاش للمدير فشلت')::text; end if;

  n := n + 1; r := api.handle_core('PADM_RETIRE_HOLD', jsonb_build_object('personId', pid, 'until', '2000-01-01', 'reason', 'قرار اختبار'), sa);
  if (r->>'success')::boolean then fails := fails || ('8.3 تأجيل بتاريخ ماضٍ قُبل')::text; end if;

  n := n + 1; r := api.handle_core('PADM_RETIRE_ONE', jsonb_build_object('personId', pid), sa);
  if (r->>'success')::boolean and coalesce((select retirement_date from core.persons where id = pid), current_date + 1) > current_date then
    fails := fails || ('8.4 إحالة عضو لم يبلغ سن المعاش')::text; end if;

  n := n + 1;
  insert into core.change_requests(person_id, field, old_value, new_value) values (pid, 'phone', 'a', 'b') returning id into fid;
  update core.change_requests set status = 'مرفوض', decision_note = 'اختبار' where id = fid;
  if not exists (select 1 from core.notifications where person_id = pid and kind = 'طلب تعديل' and created_at >= now()) then
    fails := fails || ('8.5 لم يصل إشعار للعضو عند البت في طلبه')::text; end if;

  -- ═════ 9) الجامعات والكليات (migration 117) ═════
  n := n + 1; r := api.handle_core('UPDATE_MY_PROFILE', '{"fields":{"faculty":"كلية التجارة","university":"جامعة المنصورة"}}', sm);
  if not coalesce((r->>'success')::boolean, false) or (select faculty from core.persons where id = pid) is distinct from 'كلية التجارة' then
    fails := fails || ('9.1 حفظ الجامعة ثم الكلية فشل: ' || coalesce(r->>'message',''))::text; end if;

  n := n + 1;
  begin
    perform api.set_person_field(pid, 'faculty', 'تمريض');
    fails := fails || ('9.2 كلية لا تتبع الجامعة قُبلت')::text;
  exception when others then null; end;

  n := n + 1; perform api.set_person_field(pid, 'university', 'المعهد الفني للتمريض');
  if (select faculty from core.persons where id = pid) is not null then fails := fails || ('9.3 تغيير الجامعة لم يمسح الكلية القديمة')::text; end if;

  n := n + 1; r := api.handle_core('SAVE_MY_FAMILY_MEMBER', '{"member":{"full_name":"اختبار جامعي","relation":"ابن","edu_stage":"جامعي","university":"جامعة القاهرة","faculty":"كلية الطب","school_type":"حكومي"}}', sm);
  if not coalesce((r->>'success')::boolean, false)
     or (select school_type is null and faculty = 'كلية الطب' from core.family_members where id = (r->>'id')::uuid) is not true then
    fails := fails || ('9.4 فرد جامعي: الحفظ أو مسح نوع المدرسة فشل: ' || coalesce(r->>'message',''))::text; end if;

  -- ═════ 15) أدوات مدير المنظومة للحسابات (migration 218) — قبل القسم 10 لأن 10.6 يغيّر mfa_deadline ═════
  n := n + 1; r := api.handle('SYS_USER_DELETE', jsonb_build_object('userId', sa->>'uid', 'reason', 'اختبار حذف النفس'), sa);
  if (r->>'success')::boolean or coalesce(r->>'message','') not like '%حسابك%' then fails := fails || ('15.1 حذف المدير لحسابه لم يُرفض كما يجب: ' || coalesce(r->>'message',''))::text; end if;
  n := n + 1; r := api.handle('SYS_USER_DELETE', jsonb_build_object('userId', sm->>'uid', 'reason', 'اختبار حذف عضو'), sa);
  if (r->>'success')::boolean or coalesce(r->>'message','') not like '%حساب العضو%' then fails := fails || ('15.2 حذف حساب عضو لم يُرفض كما يجب: ' || coalesce(r->>'message',''))::text; end if;
  n := n + 1; r := api.handle('SYS_USER_RESET', jsonb_build_object('userId', sa->>'uid'), sm);
  if (r->>'success')::boolean then fails := fails || ('15.3 العضو العادي أعاد تعيين حساب')::text; end if;

  -- ═════ 10) المستخدمون والصلاحيات (migrations 129–130) ═════
  n := n + 1; r := api.handle_system('SYS_ROLE_SAVE', '{"code":"ZZ_ROLE","name":"دور اختبار","perms":[{"code":"users.manage"}]}', (sa->>'uid')::uuid);
  if (r->>'success')::boolean then fails := fails || ('10.1 دور مخصّص مُنح إدارة المستخدمين')::text; end if;

  n := n + 1; r := api.handle_system('SYS_ROLE_SAVE', '{"code":"SYS_ADMIN","name":"تعديل"}', (sa->>'uid')::uuid);
  if (r->>'success')::boolean then fails := fails || ('10.2 دور مدير المنظومة عُدّل')::text; end if;

  n := n + 1; r := api.handle_system('SYS_ROLE_DELETE', '{"code":"BOARD"}', (sa->>'uid')::uuid);
  if (r->>'success')::boolean then fails := fails || ('10.3 دور أساسي حُذف')::text; end if;

  n := n + 1;
  for i in 1..5 loop insert into core.login_log(account, kind, ok, note) values ('zz_lock', 'staff', false, 'اختبار'); end loop;
  r := api.login_admin('{"username":"zz_lock","password":"x"}');
  if r->>'message' not like 'تم إيقاف الدخول مؤقتاً%' then fails := fails || ('10.4 لم يُقفل الدخول بعد 5 محاولات خاطئة')::text; end if;

  n := n + 1; r := api.handle_system('SYS_USER_SAVE', '{"username":"zz_sess","password":"12345678","roles":["MEDICAL_OFFICER"],"active":true}', (sa->>'uid')::uuid);
  v := (select session_ver from core.users where username = 'zz_sess');
  r := api.handle_system('SYS_USER_SAVE', '{"username":"zz_sess","roles":[],"active":true}', (sa->>'uid')::uuid);
  if (select session_ver from core.users where username = 'zz_sess') <= v then fails := fails || ('10.5 سحب دور لم يُنهِ جلسات المستخدم')::text; end if;

  n := n + 1;
  update core.users set totp_enabled = false where username = 'zz_sess';
  insert into core.user_roles(user_id, role) select id, 'TREASURER' from core.users where username = 'zz_sess';
  create or replace function core.mfa_deadline() returns timestamptz language sql immutable as $f$ select timestamptz '2020-01-01' $f$;
  if core.can((select id from core.users where username = 'zz_sess'), 'treasury.receipt') then fails := fails || ('10.6 صلاحية دور 🔐 بقيت بعد المهلة دون تحقق بخطوتين')::text; end if;

  n := n + 1;
  r := api.handle_system('SYS_USER_SAVE', '{"username":"zz_tmp","password":"12345678","roles":[],"active":true}', (sa->>'uid')::uuid);
  r := api.handle_system('SYS_ROLE_TEMP', jsonb_build_object('username','zz_tmp','role','MEDICAL_OFFICER','until',(current_date + 3)::text), (sa->>'uid')::uuid);
  r := api.handle_system('SYS_USER_SAVE', '{"username":"zz_tmp","roles":[],"active":true}', (sa->>'uid')::uuid);
  if not core.can((select id from core.users where username = 'zz_tmp'), 'medical.manage') then fails := fails || ('10.7 حفظ المستخدم أسقط الدور المؤقت')::text; end if;
  update core.user_roles set expires_at = now() - interval '1 minute' where user_id = (select id from core.users where username = 'zz_tmp');
  if core.can((select id from core.users where username = 'zz_tmp'), 'medical.manage') then fails := fails || ('10.8 دور مؤقت منتهٍ ما زال يمنح صلاحية')::text; end if;

  n := n + 1;
  v := (select count(*) from core.security_alerts);
  r := api.handle_system('SYS_ROLE_TEMP', jsonb_build_object('username','zz_tmp','role','TREASURER','until',(current_date + 3)::text), (sa->>'uid')::uuid);
  if (select count(*) from core.security_alerts) <> v + 1 then fails := fails || ('10.9 إسناد دور 🔐 لم يُنشئ تنبيه أمان')::text; end if;
  r := api.handle_system('SYS_USER_DETAIL', '{"username":"zz_tmp"}', (sa->>'uid')::uuid);
  if not coalesce((r->>'success')::boolean, true) or jsonb_typeof(r->'grants') <> 'array' or r->'effective' is null then fails := fails || ('10.10 ملف المستخدم SYS_USER_DETAIL')::text; end if;
  r := api.handle_system('SYS_REVIEW_DONE', '{"note":"اختبار"}', (sa->>'uid')::uuid);
  if (api.handle_system('SYS_USERS', '{}', (sa->>'uid')::uuid))->'lastReview' is null then fails := fails || ('10.11 المراجعة الدورية لم تُسجَّل')::text; end if;

  n := n + 1;
  r := api.handle_system('SYS_USER_SAVE', '{"username":"zz_tmp","roles":["TREASURER"],"active":true}', (sa->>'uid')::uuid);
  if (select expires_at from core.user_roles where role = 'TREASURER' and user_id = (select id from core.users where username = 'zz_tmp')) is not null then
    fails := fails || ('10.12 إسناد دور دائم بقي مؤقتاً')::text; end if;

  -- ═════ 11) المؤهلات الأعلى (migration 135) ═════
  n := n + 1; r := api.handle_core('HQ_SAVE', '{"degree":"ماجستير","university":"جامعة المنصورة"}', sm);
  if (r->>'success')::boolean then fails := fails || ('11.1 ماجستير بلا (أكاديمي/مهني) قُبل')::text; end if;
  n := n + 1; r := api.handle_core('HQ_SAVE', '{"degree":"دبلوم دراسات عليا","university":"جامعة المنصورة","faculty":"كلية التجارة"}', sm);
  if not coalesce((r->>'success')::boolean, false) or jsonb_array_length(r->'profile'->'person'->'higher_quals') < 1 then fails := fails || ('11.2 إضافة دبلوم دراسات عليا فشلت: ' || coalesce(r->>'message',''))::text; end if;
  n := n + 1; r := api.handle_core('HQ_SAVE', jsonb_build_object('personId', (select id from core.persons where id <> pid limit 1), 'degree', 'دكتوراه', 'track', 'مهني', 'university', 'x'), sm);
  if (r->>'success')::boolean then fails := fails || ('11.3 عضو أضاف مؤهلاً لغيره')::text; end if;
  n := n + 1;
  if exists (select 1 from core.persons where qualification in ('دبلوم دراسات عليا','ماجستير','دكتوراه')) then fails := fails || ('11.4 درجة عليا ما زالت في المؤهل الأساسي')::text; end if;

  -- ═════ 12) توزيع مزايا الأنشطة السابقة (migration 136) ═════
  n := n + 1; r := api.ben_dist('BEN_DIST_LIST', '{}', (sm->>'uid')::uuid);
  if (r->>'success')::boolean then fails := fails || ('12.1 عضو عادي فتح توزيع المزايا')::text; end if;
  n := n + 1; r := api.ben_dist('BEN_DIST_PREVIEW', jsonb_build_object('amount', '100', 'text', (select job_id from core.persons where id = pid) || E'\n' || (select job_id from core.persons where id = pid) || E'\n000000000'), (sa->>'uid')::uuid);
  if (select count(*) from jsonb_array_elements(r->'rows') x where x->>'error' is not null) <> 3 then fails := fails || ('12.2 المعاينة لم تكشف المكرر/غير الموجود')::text; end if;
  n := n + 1; r := api.ben_dist('BEN_DIST_POST', jsonb_build_object('event', jsonb_build_object('title', 'اختبار', 'kind', 'دعم', 'category', 'دعم رحلة', 'date', '2024-01-01'),
    'rows', jsonb_build_array(jsonb_build_object('personId', pid, 'amount', 100), jsonb_build_object('personId', pid, 'amount', 100))), (sa->>'uid')::uuid);
  if (r->>'inserted')::int <> 1 or (r->>'skipped')::int <> 1 then fails := fails || ('12.3 التوزيع سجّل العضو مرتين')::text; end if;
  n := n + 1; r := api.ben_dist('BEN_DIST_CANCEL', jsonb_build_object('id', r->>'id', 'reason', 'اختبار الإلغاء'), (sa->>'uid')::uuid);
  if exists (select 1 from benefits.ledger where source_module = 'الأنشطة' and source_ref like 'EV:%' and person_id = pid and benefit_date = '2024-01-01' and status = 'فعّالة' and category = 'دعم رحلة' and basis = 'اختبار') then fails := fails || ('12.4 إلغاء التوزيع لم يُلغِ القيود')::text; end if;

  -- ═════ 6ب) المنحة الفورية GRT_EXPRESS (migration 189) ═════
  n := n + 1; r := api.handle('GRT_EXPRESS', jsonb_build_object('personId', pid, 'type', 'DEATH', 'cheque_no', '1'), sm);
  if (r->>'success')::boolean then fails := fails || ('6b.1 العضو العادي نفّذ صرفاً فورياً')::text; end if;
  n := n + 1; r := api.handle('GRT_EXPRESS', jsonb_build_object('personId', pid, 'type', 'DEATH'), sa);
  if (r->>'success')::boolean or coalesce(r->>'message','') not like '%رقم الشيك%' then fails := fails || ('6b.2 صرف فوري بلا رقم شيك')::text; end if;
  n := n + 1; select count(*) into v from grants.requests;
  r := api.handle('GRT_EXPRESS', jsonb_build_object('personId', pid, 'type', 'MARRIAGE', 'subject_relation', 'العضو', 'event_date', current_date::text, 'cheque_no', 'ZZ-NOT-IN-BOOK'), sa);
  select count(*) into v2 from grants.requests;
  if (r->>'success')::boolean or v2 <> v then fails := fails || format('6b.3 فشل الصرف ترك %s طلباً معلّقاً (لا رجوع كامل)', v2 - v); end if;

  -- ═════ 13) القيود المرحّلة لا تُعدَّل ولا تُحذف (migration 214) ═════
  select e.id into fid from finance.entries e where e.created_at < now() - interval '1 day'
    and exists (select 1 from finance.lines l where l.entry_id = e.id and l.debit > 0) order by e.created_at limit 1;
  n := n + 1;
  begin
    update finance.lines set debit = debit + 1 where entry_id = fid and debit > 0;
    fails := fails || ('13.1 تعديل مبلغ سطر قيد مرحّل نجح')::text;
  exception when others then null; end;
  n := n + 1;
  begin
    insert into finance.lines(entry_id, account, debit, credit) select fid, account, 0, 0.01 from finance.lines where entry_id = fid limit 1;
    fails := fails || ('13.2 أُضيف سطر لقيد مرحّل سابق')::text;
  exception when others then
    if sqlerrm not like '%مرحّل%' then fails := fails || format('13.2 رسالة رفض غير متوقعة: %s', sqlerrm); end if;
  end;
  n := n + 1;
  begin
    delete from finance.entries where id = fid;
    fails := fails || ('13.3 حُذف قيد مرحّل')::text;
  exception when others then null; end;
  n := n + 1; select count(*) into v from pg_trigger where tgname in ('entries_no_truncate','lines_no_truncate','lines_guard','lines_audit','entries_stamp') and not tgisinternal;
  if v <> 5 then fails := fails || format('13.4 مُشغّلات حماية القيود ناقصة (%s من 5)', v); end if;

  -- ═════ 14) منع التحصيل خارج الصندوق للأنشطة الجديدة (migration 216) ═════
  n := n + 1;
  if not exists (select 1 from pg_trigger where tgname = 'bookings_direct_paid_guard' and tgrelid = 'activities.bookings'::regclass) then
    fails := fails || ('14.1 مُشغّل bookings_direct_paid_guard مفقود')::text; end if;
  n := n + 1; r := api.handle('ACT_PAY_BATCH', jsonb_build_object('activityId', gen_random_uuid(), 'bookingIds', '[]'::jsonb), sm);
  if (r->>'success')::boolean then fails := fails || ('14.2 العضو العادي نفّذ تحصيلاً مجمّعاً')::text; end if;

  -- ═════ 16) أرشفة سجل التدقيق (migration 219) ═════
  n := n + 1;
  insert into audit.log(at, actor, action, entity, entity_id, reason) values ('2020-01-01', 'zz', 'TEST', 'zz.test', '1', 'اختبار أرشفة') returning id into v;
  r := audit.archive(24);
  if exists (select 1 from audit.log where id = v) or not exists (select 1 from audit.log_archive where id = v) then fails := fails || ('16.1 الأرشفة لم تنقل السجل القديم')::text; end if;
  n := n + 1; r := api.handle('SYS_AUDIT_GET', jsonb_build_object('id', v), sa);
  if r->'item'->>'reason' is distinct from 'اختبار أرشفة' then fails := fails || ('16.2 شاشة التدقيق لا تجد السجل المؤرشف')::text; end if;
  n := n + 1;
  begin delete from audit.log_archive where id = v; fails := fails || ('16.3 حُذف سجل من الأرشيف')::text; exception when others then null; end;
  n := n + 1;
  begin perform set_config('audit.archiving', 'on', true); delete from audit.log where id = (select max(id) from audit.log);
    fails := fails || ('16.4 حُذف سجل حديث غير مؤرشف')::text; exception when others then null; end;
  perform set_config('audit.archiving', 'off', true);
  n := n + 1;
  if not exists (select 1 from cron.job where jobname = 'audit-archive-monthly' and active) then fails := fails || ('16.5 جدولة الأرشفة الشهرية مفقودة')::text; end if;

  -- ═════ 17) تقرير الاستخدام (migration 235): للمدير فقط ═════
  n := n + 1; r := api.handle('REP_USAGE', '{"days":7}', sa);
  if not coalesce((r->>'success')::boolean, false) or (r#>>'{report,days}')::int <> 7 or jsonb_array_length(r#>'{report,daily}') <> 7
    then fails := fails || ('17.1 تقرير الاستخدام للمدير فشل: ' || coalesce(r->>'message',''))::text; end if;
  n := n + 1; r := api.handle('REP_USAGE', '{}', sm);
  if (r->>'success')::boolean then fails := fails || ('17.2 العضو العادي فتح تقرير الاستخدام')::text; end if;

  -- ═════ 18) مراجعة الصلاحيات (migration 236) ═════
  n := n + 1;
  if exists (select 1 from pg_proc p join pg_namespace s on s.oid = p.pronamespace, regexp_matches(p.prosrc, '''([A-Z][A-Z0-9]*_[A-Z0-9_]+)''', 'g') m
             where s.nspname = 'api' and p.proname like 'handle%'
               and m[1] !~ '^(LOGIN_|GUEST_REGISTER|JOIN_|VERIFY_CARD|ACTV_REQUEST|IMPORT_|RETIRE_SYNC|SYS_BULK_RETIRE|DUES_|NTF_PUSH_TEST|BOOKS_SSO)'
               and coalesce((api.handle(m[1], '{}'::jsonb, null)->>'success')::boolean, false)) then
    fails := fails || ('18.1 إجراء ينجح بلا جلسة')::text; end if;
  r := api.handle('TKT_CREATE', '{"subject":"اختبار","body":"اختبار"}', sm);
  select id into fid from core.member_tickets where person_id = pid order by created_at desc limit 1;
  insert into core.user_roles(user_id, role, granted_by) values ((sm->>'uid')::uuid, 'AUDITOR', 'TEST');
  n := n + 1; r := api.handle('TKT_REPLY', jsonb_build_object('id', fid, 'reply', 'x'), sm);
  if (r->>'success')::boolean then fails := fails || ('18.2 دور القراءة فقط (المراجع) ردّ على شكوى')::text; end if;
  delete from core.user_roles where user_id = (sm->>'uid')::uuid and role = 'AUDITOR';
  n := n + 1; r := api.handle('TKT_REPLY', jsonb_build_object('id', fid, 'reply', 'x'), sa);
  if not coalesce((r->>'success')::boolean, false) then fails := fails || ('18.3 المدير لم يستطع الرد على شكوى: ' || coalesce(r->>'message',''))::text; end if;
  n := n + 1; r := api.handle('SOC_GREET', '{}', sm);
  if (r->>'success')::boolean or coalesce(r->>'message','') !~ 'غير صالحة' then fails := fails || ('18.4 تهنئة بلا نوع لم تُرفض برسالة')::text; end if;

  -- ═════ 19) سلامة بيانات المجلس (migration 237) ═════
  select m.id into fid from governance.meetings m where m.status = 'منعقد'
    and (governance.quorum(m.id)->>'ok')::boolean and (governance.quorum(m.id)->>'recorded')::int > 2
    and not exists (select 1 from governance.decisions d where d.meeting_id = m.id
      and coalesce(d.votes_for,0) + coalesce(d.votes_against,0) + coalesce(d.votes_abstain,0) > (governance.quorum(m.id)->>'present')::int)
    order by m.meeting_date desc limit 1;
  if fid is not null then
    n := n + 1; r := api.handle('GOV_SAVE_ATTENDANCE', jsonb_build_object('meetingId', fid, 'attendance',
      (select jsonb_agg(jsonb_build_object('person_id', a.person_id, 'status', a.status)) from governance.attendance a where a.meeting_id = fid)), sa);
    if not coalesce((r->>'success')::boolean, false) or exists (select 1 from governance.attendance where meeting_id = fid and seat_id is null) then
      fails := fails || ('19.1 إعادة حفظ حضور سليم فشلت أو لم يُربط المقعد: ' || coalesce(r->>'message',''))::text; end if;
    n := n + 1; r := api.handle('GOV_SAVE_ATTENDANCE', jsonb_build_object('meetingId', fid, 'attendance',
      (select jsonb_agg(jsonb_build_object('person_id', a.person_id, 'status', 'غائب')) from governance.attendance a where a.meeting_id = fid)), sa);
    if (r->>'success')::boolean or coalesce(r->>'message','') !~ 'النصاب' then fails := fails || ('19.2 اجتماع منعقد بلا نصاب لم يُرفض')::text; end if;
  end if;
  n := n + 1; r := api.handle('GOV_SAVE_MEETING', jsonb_build_object('meeting', jsonb_build_object('title', 'اختبار 19', 'meeting_date', (current_date + 10)::text, 'status', 'منعقد')), sa);
  if (r->>'success')::boolean or exists (select 1 from governance.meetings where title = 'اختبار 19') then fails := fails || ('19.3 اجتماع منعقد بتاريخ قادم لم يُرفض')::text; end if;
  n := n + 1;
  if not exists (select 1 from cron.job where jobname = 'board-watch-daily' and active) or governance.board_watch(false) ? 'items' is not true then
    fails := fails || ('19.4 تنبيهات المجلس اليومية مفقودة')::text; end if;

  -- ═════ 20) وحدة «مجلس الإدارة» لعضو المجلس (migration 238) ═════
  n := n + 1; r := api.handle('BOARD_ME', '{}', sm);
  if (r->>'success')::boolean and not exists (select 1 from governance.board_seats s where s.person_id = pid and s.to_date is null) then
    fails := fails || ('20.1 عضو ليس في المجلس فتح وحدة مجلس الإدارة')::text; end if;
  select jsonb_build_object('uid', u.id, 'pid', u.person_id, 'sv', u.session_ver) into sb
    from core.users u join governance.board_seats s on s.person_id = u.person_id
    where u.active and s.from_date <= current_date and (s.to_date is null or s.to_date >= current_date) limit 1;
  if sb is not null then
    n := n + 1; r := api.handle('BOARD_ME', '{}', sb);
    if not coalesce((r->>'success')::boolean, false) then fails := fails || ('20.2 عضو المجلس لم يفتح وحدته: ' || coalesce(r->>'message',''))::text;
    elsif exists (select 1 from jsonb_array_elements(r->'board') b, jsonb_object_keys(b) k where k not in ('full_name','role','from_date','join_method','me')) then
      fails := fails || ('20.3 وحدة المجلس تكشف حقولاً زائدة عن الأعضاء')::text; end if;
    n := n + 1; r := api.handle('BOARD_DEC_EXEC', jsonb_build_object('id', (select id from governance.decisions where assignee_id is distinct from (sb->>'pid')::uuid limit 1), 'exec_status', 'منفّذ'), sb);
    if (r->>'success')::boolean then fails := fails || ('20.4 عضو المجلس عدّل تنفيذ قرار غير مكلّف به')::text; end if;
  end if;

  -- ═════ 21) حسابات أعضاء المجلس جاهزة تلقائياً بلا أدوار إدارية (migration 239) ═════
  n := n + 1;
  if exists (select 1 from governance.board_at() b where not exists (select 1 from core.users u where u.person_id = b.person_id)) then
    fails := fails || ('21.1 صاحب مقعد قائم بلا حساب')::text; end if;
  select p.id into fid from core.persons p
   where p.national_id is not null and p.phone is not null and length(core.norm_mobile(p.phone)) = 11 and p.job_id is not null
     and core.is_union_beneficiary(p.id, current_date)
     and not exists (select 1 from core.users u where u.person_id = p.id)
     and not exists (select 1 from governance.board_seats s where s.person_id = p.id) limit 1;
  if fid is not null then
    n := n + 1; r := api.handle('GOV_ADD_SEAT', jsonb_build_object('personId', fid, 'role', 'عضو مجلس إدارة', 'fromDate', current_date::text, 'joinMethod', 'تصعيد'), sa);
    select jsonb_build_object('uid', u.id, 'pid', u.person_id, 'sv', u.session_ver) into sb from core.users u where u.person_id = fid;
    if not coalesce((r->>'success')::boolean, false) or sb is null then
      fails := fails || ('21.2 إضافة مقعد لم تُنشئ حساباً لصاحبه: ' || coalesce(r->>'message',''))::text;
    else
      n := n + 1;
      if exists (select 1 from core.user_roles x where x.user_id = (sb->>'uid')::uuid and x.role not in ('MEMBER','NON_MEMBER','FORMER_MEMBER'))
         or exists (select 1 from core.users u join core.user_roles x on x.user_id = u.id join governance.board_at() b on b.person_id = u.person_id
                    where x.granted_by = 'BOARD_SYNC' and x.role = 'BOARD' and b.role <> 'أمين الصندوق') then
        fails := fails || ('21.3 مُنح دور إداري/مالي تلقائياً لعضو مجلس')::text; end if;
      n := n + 1;
      if (select last_login from core.users where id = (sb->>'uid')::uuid) is not null
         or not exists (select 1 from jsonb_array_elements(api.handle('GOV_OVERVIEW', '{}', sa)->'term'->'seats') x
                        where (x->>'person_id')::uuid = fid and x->'account' ? 'created') then
        fails := fails || ('21.4 الحساب الجاهز سُجّل كدخول أو لا يظهر في تشكيل المجلس')::text; end if;
      n := n + 1; r := api.handle('BOARD_ME', '{}', sb);
      if not coalesce((r->>'success')::boolean, false) then fails := fails || ('21.5 عضو المجلس الجديد لم يفتح وحدته: ' || coalesce(r->>'message',''))::text; end if;
      n := n + 1;
      select api.handle('LOGIN_MEMBER', jsonb_build_object('jobId', p.job_id, 'secret', right(p.national_id, 4), 'mobile', p.phone), null) into r from core.persons p where p.id = fid;
      if not coalesce((r->>'success')::boolean, false) or r->'session'->>'uid' <> sb->>'uid' or r->'session'->>'kind' <> 'member' then
        fails := fails || ('21.6 دخول عضو المجلس بحسابه الجاهز فشل: ' || coalesce(r->>'message',''))::text; end if;
    end if;
  end if;

  -- ═════ 22) لوحة المجلس للإدارة (migration 240) ═════
  n := n + 1; r := api.handle('GOV_BOARD_DASH', '{}', sa);
  if not coalesce((r->>'success')::boolean, false) then fails := fails || ('22.1 لوحة المجلس فشلت للمدير: ' || coalesce(r->>'message',''))::text;
  else
    n := n + 1;
    if (r->'dash'->'decisions'->>'total')::int is distinct from (select coalesce(sum(value::int), 0)::int from jsonb_each_text(r->'dash'->'decisions'->'byExec'))
       or jsonb_array_length(r->'dash'->'members') <> (select count(*) from governance.board_seats s where s.term_id = (r->'dash'->'term'->>'id')::uuid)
       or exists (select 1 from jsonb_array_elements(r->'dash'->'matrix'->'rows') x
                  where jsonb_array_length(x->'cells') <> jsonb_array_length(r->'dash'->'matrix'->'meetings')) then
      fails := fails || ('22.2 أرقام لوحة المجلس غير متسقة')::text; end if;
  end if;
  n := n + 1; r := api.handle('GOV_BOARD_DASH', '{}', sm);
  if (r->>'success')::boolean then fails := fails || ('22.3 عضو عادي فتح لوحة المجلس')::text; end if;

  -- ═════ 23) سلامة سجل المجلس بعد التصحيح (migrations 241/242) ═════
  n := n + 1;
  if exists (select 1 from governance.decisions x where coalesce(x.votes_for,0) + coalesce(x.votes_against,0) + coalesce(x.votes_abstain,0)
             > (governance.quorum(x.meeting_id)->>'present')::int) then
    fails := fails || ('23.1 قرار أصواته أكثر من حاضري اجتماعه')::text; end if;
  n := n + 1;
  if exists (select 1 from governance.meetings m where m.status = 'منعقد' and not (governance.quorum(m.id)->>'ok')::boolean) then
    fails := fails || ('23.2 اجتماع منعقد بلا نصاب')::text; end if;
  n := n + 1;
  if exists (select 1 from governance.board_seats s join governance.candidates c on c.term_id = s.term_id and c.person_id = s.person_id
             where s.election_votes is distinct from c.votes) then
    fails := fails || ('23.3 أصوات مقعد تخالف سجل المرشحين (المصدر المعتمد)')::text; end if;

  -- ═════ 7) الأمان ═════
  n := n + 1;
  select count(*) into v from pg_proc p join pg_namespace s on s.oid = p.pronamespace
  where s.nspname in ('api','core','finance','treasury','benefits','grants','activities','governance','audit')
    and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))
    and not (s.nspname = 'api' and p.proname = 'handle');
  if v > 0 then fails := fails || format('7.1 %s دالة قابلة للتنفيذ من anon/authenticated', v); end if;

  -- ═════ النتيجة (دائماً raise ⇒ rollback) ═════
  if cardinality(fails) = 0 then
    raise exception using message = format('✓ نجحت كل الاختبارات (%s) — لم يُحفظ شيء', n), errcode = 'P0001';
  else
    raise exception using message = format('✗ فشل %s من %s:%s%s', cardinality(fails), n, E'\n  • ', array_to_string(fails, E'\n  • ')), errcode = 'P0002';
  end if;
end $tests$;

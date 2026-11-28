-- المرحلة 44:
-- 1) تعديل وحذف أي ميزة مسجّلة لعضو (BEN_UPDATE / BEN_CANCEL المحسّنة)
-- 2) تصحيح وتحديث مؤهل الأعضاء تلقائياً (متوسط/فوق متوسط => عالي بكالوريوس/ليسانس عند درجة أخصائي/مهندس/محام)
-- 3) دعم الأنشطة والرحلات التاريخية + تسجيل كشف الأعضاء ومبلغ الميزة الموحد (ACT_BULK_BENEFITS)
-- 4) حذف الرحلة أو النشاط بأمان (ACT_DELETE) + رحلات بدون تدخل أو دعم من الصندوق (no_fund)

-- ═══════════════════════════════════════════════════════════════
-- 1) تعديل وحذف أي ميزة في سجل مزايا العضو (benefits.ledger)
-- ═══════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION api.benefit_manage(p_action text, p jsonb, uid uuid)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'core', 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_pid uuid;
  v_amt numeric := (nullif(p->>'amount',''))::numeric;
  v_ref text;
  v_id uuid;
  v_dec uuid := (nullif(p->>'decision_id',''))::uuid;
  v_actor text;
  n int;
BEGIN
  IF NOT core.can(uid,'benefits.manage') THEN
    RETURN api.err('غير مسموح: يلزم صلاحية إدارة المزايا.');
  END IF;
  SELECT coalesce(username, '?') INTO v_actor FROM core.users WHERE id = uid;

  IF p_action = 'BEN_ADD' THEN
    v_pid := coalesce((nullif(p->>'person_id',''))::uuid, api.pid_by_job(p->>'job_id'));
    IF v_pid IS NULL THEN RETURN api.err('العضو غير موجود.'); END IF;
    IF coalesce(v_amt,0) <= 0 THEN RETURN api.err('القيمة لازم تكون أكبر من صفر.'); END IF;
    IF coalesce(p->>'kind','') NOT IN ('منحة','دعم','إعفاء','خصم','بدل','جائزة','ميزة عينية') THEN RETURN api.err('نوع الميزة غير صحيح.'); END IF;
    IF coalesce(trim(p->>'category'),'') = '' THEN RETURN api.err('اكتب البند (مثلاً: خصم كتب، دعم مبادرة).'); END IF;
    IF coalesce(trim(p->>'basis'),'') = '' AND v_dec IS NULL THEN RETURN api.err('لازم سند: رقم المستند/الكشف أو قرار المجلس.'); END IF;
    IF (nullif(p->>'date',''))::date IS NULL OR (p->>'date')::date > current_date THEN RETURN api.err('تاريخ غير صحيح.'); END IF;
    IF v_dec IS NOT NULL AND NOT exists (SELECT 1 FROM governance.decisions WHERE id = v_dec) THEN RETURN api.err('القرار غير موجود.'); END IF;
    v_ref := 'MAN:' || gen_random_uuid();
    v_id := benefits.record(v_pid, (p->>'date')::date, p->>'kind', trim(p->>'category'), v_amt, 'يدوي', v_ref,
      nullif(trim(p->>'basis'),''), v_dec, concat_ws(' — ', nullif(trim(p->>'notes'),''), 'سجّلها: ' || v_actor));
    RETURN api.ok(jsonb_build_object('id', v_id, 'ref', v_ref));

  ELSIF p_action = 'BEN_UPDATE' THEN
    v_pid := coalesce((nullif(p->>'person_id',''))::uuid, api.pid_by_job(p->>'job_id'));
    IF v_pid IS NULL THEN RETURN api.err('معرّف العضو مطلوب.'); END IF;
    IF coalesce(v_amt, 0) <= 0 THEN RETURN api.err('المبلغ لازم يكون أكبر من صفر.'); END IF;
    UPDATE benefits.ledger
    SET amount = v_amt,
        benefit_date = coalesce((nullif(p->>'date',''))::date, benefit_date),
        kind = CASE WHEN coalesce(p->>'kind','') IN ('منحة','دعم','إعفاء','خصم','بدل','جائزة','ميزة عينية') THEN p->>'kind' ELSE kind END,
        category = coalesce(nullif(trim(p->>'category'),''), category),
        basis = coalesce(nullif(trim(p->>'basis'),''), basis),
        notes = CASE WHEN p ? 'notes' THEN nullif(trim(p->>'notes'),'') ELSE notes END
    WHERE person_id = v_pid
      AND source_ref = p->>'ref'
      AND (nullif(p->>'source','') IS NULL OR source_module = p->>'source')
      AND status = 'فعّالة';
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n = 0 THEN RETURN api.err('الميزة غير موجودة أو غير قابلة للتعديل (مزايا خصم الكتب محسوبة تلقائياً).'); END IF;
    RETURN api.ok(jsonb_build_object('updated', n));

  ELSIF p_action = 'BEN_CANCEL' THEN
    IF coalesce(trim(p->>'reason'),'') = '' THEN RETURN api.err('اكتب سبب الحذف/الإلغاء.'); END IF;
    v_pid := coalesce((nullif(p->>'person_id',''))::uuid, api.pid_by_job(p->>'job_id'));
    UPDATE benefits.ledger
    SET status = 'ملغاة',
        notes = concat_ws(' — ', notes, 'حُذفت (' || v_actor || '): ' || trim(p->>'reason'))
    WHERE source_ref = p->>'ref'
      AND (v_pid IS NULL OR person_id = v_pid)
      AND (nullif(p->>'source','') IS NULL OR source_module = p->>'source')
      AND status = 'فعّالة';
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n = 0 THEN RETURN api.err('الميزة غير موجودة أو محذوفة بالفعل.'); END IF;
    RETURN api.ok(jsonb_build_object('cancelled', n));
  END IF;

  RETURN api.err('عملية غير معروفة: ' || p_action);
END
$function$;

DO $$
DECLARE
  d text := pg_get_functiondef('api.handle_benefits(text,jsonb,uuid,uuid)'::regprocedure);
BEGIN
  IF position('BEN_UPDATE' IN d) > 0 THEN RETURN; END IF;
  d := replace(d, $a$in ('BEN_ADD','BEN_CANCEL')$a$, $b$in ('BEN_ADD','BEN_UPDATE','BEN_CANCEL')$b$);
  d := replace(d, $a$ARRAY['BEN_ADD'::text, 'BEN_CANCEL'::text]$a$, $b$ARRAY['BEN_ADD'::text, 'BEN_UPDATE'::text, 'BEN_CANCEL'::text]$b$);
  EXECUTE d;
END $$;

-- ═══════════════════════════════════════════════════════════════
-- 2) ترقية المؤهل التلقائية للأعضاء (متوسط / فوق متوسط => عالي بكالوريوس/ليسانس)
--    عند وجود الدرجة الوظيفية (أخصائي / مهندس / محام)
-- ═══════════════════════════════════════════════════════════════
UPDATE core.persons p
SET qualification = 'عالي (بكالوريوس/ليسانس)'
FROM core.person_current pc
WHERE pc.id = p.id
  AND p.qualification IN ('مؤهل متوسط', 'مؤهل فوق متوسط', 'دبلوم متوسط')
  AND coalesce(pc.grade, '') ~ 'أخصائي|اخصائي|مهندس|محام';

CREATE OR REPLACE FUNCTION core.sync_qualification_from_grade()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'core', 'public', 'extensions', 'pg_temp'
AS $function$
BEGIN
  IF new.field = 'grade' AND new.to_value IS NOT NULL AND new.to_value ~ 'أخصائي|اخصائي|مهندس|محام' THEN
    UPDATE core.persons
    SET qualification = 'عالي (بكالوريوس/ليسانس)'
    WHERE id = new.person_id
      AND qualification IN ('مؤهل متوسط', 'مؤهل فوق متوسط', 'دبلوم متوسط');
  END IF;
  RETURN new;
END
$function$;

DROP TRIGGER IF EXISTS person_movements_sync_qual ON core.person_movements;
CREATE TRIGGER person_movements_sync_qual
  AFTER INSERT OR UPDATE OF field, to_value ON core.person_movements
  FOR EACH ROW EXECUTE FUNCTION core.sync_qualification_from_grade();

-- ═══════════════════════════════════════════════════════════════
-- 3) الأنشطة والرحلات: بدون دعم من الصندوق (no_fund) + إدخال أنشطة سابقة + كشف الأعضاء ومزاياهم + الحذف
-- ═══════════════════════════════════════════════════════════════
ALTER TABLE activities.activities
  ADD COLUMN IF NOT EXISTS no_fund boolean NOT NULL DEFAULT false;

-- دالة مساعدة لتسجيل كشف أعضاء لنشاط (حالي أو تاريخي) وإيداع مبلغ ميزة موحد لهم (مع استبعاد المشرفين والأنشطة بدون دعم)
CREATE OR REPLACE FUNCTION activities.bulk_record_members(
  p_act uuid,
  p_job_ids text[],
  p_benefit_amount numeric,
  p_category text,
  p_notes text,
  p_actor text
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'core', 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  a activities.activities;
  v_jid text;
  v_p core.persons;
  v_bid uuid;
  v_added int := 0;
  v_ben int := 0;
  v_missing text[] := '{}';
  v_cat text;
BEGIN
  SELECT * INTO a FROM activities.activities WHERE id = p_act FOR UPDATE;
  IF a.id IS NULL THEN RAISE EXCEPTION 'النشاط غير موجود' USING ERRCODE = 'check_violation'; END IF;
  v_cat := coalesce(nullif(trim(p_category), ''), 'دعم ' || a.kind);

  FOREACH v_jid IN ARRAY coalesce(p_job_ids, '{}') LOOP
    v_jid := trim(v_jid);
    IF v_jid = '' THEN CONTINUE; END IF;
    SELECT * INTO v_p FROM core.persons WHERE job_id = v_jid;
    IF v_p.id IS NULL THEN
      v_missing := array_append(v_missing, v_jid);
      CONTINUE;
    END IF;

    -- تسجيل الحجز في كشف النشاط إن لم يكن مسجلاً بالفعل
    SELECT id INTO v_bid FROM activities.bookings WHERE activity_id = p_act AND person_id = v_p.id AND status <> 'ملغى' LIMIT 1;
    IF v_bid IS NULL THEN
      DELETE FROM activities.bookings WHERE activity_id = p_act AND person_id = v_p.id AND status = 'ملغى';
      INSERT INTO activities.bookings(booking_no, activity_id, person_id, status, eligible, total, subsidy, paid, terms, booked_by)
      VALUES (
        core.next_doc_no('BOOKING', 'حجز', extract(year FROM a.start_date)::int),
        p_act, v_p.id,
        CASE WHEN a.start_date <= current_date THEN 'منتهٍ' ELSE 'مؤكد' END,
        core.is_union_beneficiary(v_p.id, a.start_date),
        0, coalesce(p_benefit_amount, 0), 0,
        jsonb_build_object('bulk', true), p_actor
      ) RETURNING id INTO v_bid;
      INSERT INTO activities.booking_people(booking_id, seq, full_name, relation, category, price, full_price, takes_seat, attended)
      VALUES (v_bid, 1, v_p.full_name, 'العضو', 'BULK', 0, coalesce(p_benefit_amount, 0), true, true);
      v_added := v_added + 1;
    END IF;

    -- تسجيل الميزة للعضو إن كان المبلغ > 0 والنشاط غير معفى من تدخل الصندوق والعضو ليس مشرفاً
    IF coalesce(p_benefit_amount, 0) > 0 AND NOT coalesce(a.no_fund, false)
       AND NOT exists (SELECT 1 FROM activities.supervisors sup WHERE sup.activity_id = p_act AND sup.person_id = v_p.id) THEN
      IF benefits.record(
        v_p.id, a.start_date, 'دعم', v_cat, p_benefit_amount, 'الأنشطة',
        'ACTBULK:' || p_act || ':' || v_p.id,
        a.title || ' — ' || a.code, a.decision_id,
        nullif(trim(p_notes), '')
      ) IS NOT NULL THEN
        v_ben := v_ben + 1;
      END IF;
    END IF;
  END LOOP;

  IF a.status = 'مسودة' AND a.start_date <= current_date THEN
    UPDATE activities.activities SET status = 'انتهى' WHERE id = p_act;
  END IF;

  RETURN jsonb_build_object('added', v_added, 'benefits', v_ben, 'missing', to_jsonb(v_missing));
END
$function$;

-- دالة آمنة لحذف النشاط أو الرحلة
CREATE OR REPLACE FUNCTION activities.delete_activity(p_act uuid, p_actor text)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'core', 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  a activities.activities;
  v_fin int;
BEGIN
  SELECT * INTO a FROM activities.activities WHERE id = p_act FOR UPDATE;
  IF a.id IS NULL THEN RAISE EXCEPTION 'النشاط غير موجود' USING ERRCODE = 'check_violation'; END IF;

  -- فحص عدم وجود قيود محاسبية أو شيكات مربوطة بمركز تكلفة النشاط
  SELECT count(*) INTO v_fin
  FROM (
    SELECT 1 FROM finance.lines WHERE cost_center = a.code
    UNION ALL
    SELECT 1 FROM treasury.cheques WHERE cost_center = a.code AND status <> 'ملغى'
    UNION ALL
    SELECT 1 FROM treasury.settlements WHERE activity_id = p_act AND status = 'معتمدة'
  ) x;
  IF v_fin > 0 THEN
    RAISE EXCEPTION 'لا يمكن حذف النشاط لوجود قيود أو شيكات أو تسويات مالية معتمدة مرتبطة به — يمكنك إلغاؤه بدلاً من الحذف.' USING ERRCODE = 'check_violation';
  END IF;

  -- إلغاء أي مزايا مسجلة من هذا النشاط
  UPDATE benefits.ledger
  SET status = 'ملغاة', notes = concat_ws(' — ', notes, 'حُذف النشاط (' || coalesce(p_actor,'?') || ')')
  WHERE source_module = 'الأنشطة'
    AND (source_ref LIKE 'ACT:' || p_act || ':%' OR source_ref LIKE 'ACTSUP:' || p_act || ':%' OR source_ref LIKE 'ACTBULK:' || p_act || ':%' OR source_ref LIKE 'SUP:' || p_act || ':%')
    AND status = 'فعّالة';

  DELETE FROM activities.payments WHERE booking_id IN (SELECT id FROM activities.bookings WHERE activity_id = p_act);
  DELETE FROM activities.bookings WHERE activity_id = p_act;
  DELETE FROM activities.activities WHERE id = p_act;
  RETURN jsonb_build_object('deleted', true, 'code', a.code);
END
$function$;

-- تحديث activities.close_activity لاحترام خيار no_fund (بدون تدخل أو دعم من الصندوق)
CREATE OR REPLACE FUNCTION activities.close_activity(p_act uuid, p_actor text)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'core', 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  a activities.activities; r record; s record;
  nb int := 0; np int := 0; ns int := 0;
  v_full numeric; v_comp_full numeric; v_pool numeric := 0; v_elig_cnt int := 0; v_share numeric := 0;
BEGIN
  SELECT * INTO a FROM activities.activities WHERE id = p_act FOR UPDATE;
  IF a.status NOT IN ('الحجز مقفول','الحجز مفتوح') THEN RAISE EXCEPTION 'النشاط لازم يكون منعقداً لإقفاله' USING ERRCODE = 'check_violation'; END IF;
  IF a.start_date > current_date THEN RAISE EXCEPTION 'لا يُقفل نشاط قبل موعده' USING ERRCODE = 'check_violation'; END IF;

  IF NOT coalesce(a.no_fund, false) THEN
    SELECT max(full_price) INTO v_comp_full FROM activities.price_categories WHERE activity_id = p_act AND applies_to = 'المرافق';

    -- (أ) دعم فرق السعر مع استبعاد المشرفين
    FOR r IN
      SELECT b.person_id, b.id bid,
             sum(greatest(
               greatest(bp.full_price, CASE WHEN bp.relation = 'العضو' THEN coalesce(v_comp_full, bp.full_price) ELSE bp.full_price END) - bp.price,
               0
             )) AS sub
      FROM activities.bookings b
      JOIN activities.booking_people bp ON bp.booking_id = b.id
      WHERE b.activity_id = p_act AND b.status = 'مؤكد' AND b.eligible AND coalesce(bp.attended, true)
        AND NOT exists (SELECT 1 FROM activities.supervisors sup WHERE sup.activity_id = p_act AND sup.person_id = b.person_id)
      GROUP BY b.person_id, b.id
      HAVING sum(greatest(
               greatest(bp.full_price, CASE WHEN bp.relation = 'العضو' THEN coalesce(v_comp_full, bp.full_price) ELSE bp.full_price END) - bp.price,
               0
             )) > 0
    LOOP
      IF benefits.record(
        r.person_id, a.start_date, 'دعم', 'دعم ' || a.kind, r.sub, 'الأنشطة',
        'ACT:' || p_act || ':' || r.bid, a.title || ' — ' || a.code, a.decision_id,
        'فرق سعر العضو عن المرافق'
      ) IS NOT NULL THEN nb := nb + 1; END IF;
    END LOOP;

    -- (ب) توزيع شيك/مبلغ دعم النشاط على الأعضاء المشاركين مع استبعاد الإشراف والإعفاء
    v_pool := coalesce(a.support_amount, 0);
    IF v_pool <= 0 THEN
      SELECT coalesce(sum(amount), 0) INTO v_pool
      FROM treasury.cheques
      WHERE cost_center = a.code AND purpose = 'دعم نشاط' AND status <> 'ملغى';
    END IF;

    IF v_pool > 0 THEN
      SELECT count(*) INTO v_elig_cnt
      FROM activities.bookings b
      WHERE b.activity_id = p_act AND b.status = 'مؤكد' AND b.eligible
        AND exists (SELECT 1 FROM activities.booking_people bp WHERE bp.booking_id = b.id AND bp.relation = 'العضو' AND coalesce(bp.attended, true))
        AND NOT exists (SELECT 1 FROM activities.supervisors sup WHERE sup.activity_id = p_act AND sup.person_id = b.person_id);

      IF v_elig_cnt > 0 THEN
        v_share := round(v_pool / v_elig_cnt, 2);
        IF v_share > 0 THEN
          FOR r IN
            SELECT b.person_id, b.id bid
            FROM activities.bookings b
            WHERE b.activity_id = p_act AND b.status = 'مؤكد' AND b.eligible
              AND exists (SELECT 1 FROM activities.booking_people bp WHERE bp.booking_id = b.id AND bp.relation = 'العضو' AND coalesce(bp.attended, true))
              AND NOT exists (SELECT 1 FROM activities.supervisors sup WHERE sup.activity_id = p_act AND sup.person_id = b.person_id)
          LOOP
            IF benefits.record(
              r.person_id, a.start_date, 'دعم', 'دعم ' || a.kind, v_share, 'الأنشطة',
              'ACTSUP:' || p_act || ':' || r.bid, a.title || ' — ' || a.code, a.decision_id,
              'حصة من دعم النشاط (' || round(v_pool, 2) || ' ج ÷ ' || v_elig_cnt || ' عضو)'
            ) IS NOT NULL THEN np := np + 1; END IF;
          END LOOP;
        END IF;
      END IF;
    END IF;

    -- (ج) إعفاء المشرفين
    v_full := greatest(
      coalesce((SELECT full_price FROM activities.price_categories WHERE activity_id = p_act AND applies_to = 'العضو' ORDER BY sort LIMIT 1), 0),
      coalesce(v_comp_full, 0)
    );
    FOR s IN SELECT * FROM activities.supervisors WHERE activity_id = p_act AND self_exempt_pct > 0 LOOP
      IF v_full > 0 AND benefits.record(
        s.person_id, a.start_date, 'إعفاء', 'إعفاء إشراف', round(v_full * s.self_exempt_pct / 100.0, 2), 'الأنشطة',
        'SUP:' || p_act || ':' || s.person_id, a.title || ' — ' || s.task || coalesce(' — قرار ' || s.decision_ref, ''), a.decision_id
      ) IS NOT NULL THEN ns := ns + 1; END IF;
    END LOOP;
  END IF;

  UPDATE activities.bookings SET status = 'منتهٍ' WHERE activity_id = p_act AND status = 'مؤكد';
  UPDATE activities.bookings SET status = 'ملغى', cancel_reason = 'لم يُستكمل السداد قبل النشاط' WHERE activity_id = p_act AND status IN ('بانتظار السداد','قائمة انتظار');
  UPDATE activities.activities SET status = 'انتهى' WHERE id = p_act;
  RETURN jsonb_build_object('benefits', nb, 'pool_benefits', np, 'pool_share', v_share, 'supervisors', ns);
END
$function$;

-- تحديث api.handle_activities لدعم:
-- 1) إزالة منع تاريخ النشاط في الماضي (للسماح بإدخال أنشطة ورحلات سابقة خلال الدورة)
-- 2) حفظ no_fund وإعفاء أنشطة no_fund من إلزامية قرار الصرف عند فتح الحجز
-- 3) إضافة ACT_BULK_BENEFITS و ACT_DELETE
DO $$
DECLARE
  d text := pg_get_functiondef('api.handle_activities(text,jsonb,uuid,uuid)'::regprocedure);
BEGIN
  -- 1) إزالة منع إدخال تاريخ في الماضي
  d := replace(d, $a$if (api.t(r,'start_date'))::date < current_date then return api.err('تاريخ النشاط في الماضي.'); end if;$a$, '');
  d := replace(d, $a$IF (api.t(r,'start_date'))::date < CURRENT_DATE THEN RETURN api.err('تاريخ النشاط في الماضي.'); END IF;$a$, '');

  -- 2) حفظ no_fund في INSERT و UPDATE
  IF position('no_fund' IN d) = 0 THEN
    d := replace(d, 'support_amount, created_by)', 'support_amount, no_fund, created_by)');
    d := replace(d,
      $a$coalesce((nullif(api.t(r,'support_amount'),''))::numeric, 0), a)$a$,
      $b$coalesce((nullif(api.t(r,'support_amount'),''))::numeric, 0), coalesce((r->>'no_fund')::boolean, false), a)$b$
    );
    d := replace(d,
      $a$support_amount = coalesce((nullif(api.t(r,'support_amount'),''))::numeric, support_amount)$a$,
      $b$support_amount = coalesce((nullif(api.t(r,'support_amount'),''))::numeric, support_amount), no_fund = coalesce((r->>'no_fund')::boolean, no_fund)$b$
    );
    -- إعفاء أنشطة no_fund من إلزامية قرار المجلس عند فتح الحجز
    d := replace(d,
      $a$(select decision_id from activities.activities where id = v_act) is null$a$,
      $b$(select decision_id from activities.activities where id = v_act) is null and not coalesce((select no_fund from activities.activities where id = v_act), false)$b$
    );
  END IF;

  -- 3) إضافة ACT_BULK_BENEFITS و ACT_DELETE قبل ACT_CLOSE
  IF position('ACT_BULK_BENEFITS' IN d) = 0 THEN
    d := replace(d,
      $a$elsif p_action = 'ACT_CLOSE' then$a$,
      $b$elsif p_action = 'ACT_BULK_BENEFITS' then
    return api.ok(jsonb_build_object(
      'result', activities.bulk_record_members(
        v_act,
        coalesce((select array_agg(x) from jsonb_array_elements_text(coalesce(p->'job_ids','[]')) x), '{}'),
        coalesce((nullif(p->>'amount',''))::numeric, 0),
        api.t(p,'category'),
        api.t(p,'notes'),
        a
      ),
      'summary', activities.summary(v_act)
    ));
  elsif p_action = 'ACT_DELETE' then
    return api.ok(activities.delete_activity(v_act, a));
  elsif p_action = 'ACT_CLOSE' then$b$
    );
  END IF;

  EXECUTE d;
END $$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA api, activities, core, benefits FROM public, anon, authenticated;

-- المرحلة 42: احتساب فرق سعر العضو عن المرافق كميزة دعم نقدي + توزيع شيك دعم النشاط/الرحلة على الأعضاء المشاركين (مع استبعاد الإشراف والإعفاء)

ALTER TABLE activities.activities
  ADD COLUMN IF NOT EXISTS support_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (support_amount >= 0);

-- 1) تحديث activities.book لاحتساب فرق سعر العضو تلقائياً مقارنة بسعر المرافق عند الحجز
CREATE OR REPLACE FUNCTION activities.book(p_person uuid, p jsonb, p_actor text)
RETURNS uuid
LANGUAGE plpgsql
SET search_path TO 'core', 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  a activities.activities; v_id uuid; v_elig boolean; f jsonb; i int := 0; cat activities.price_categories; v_age int;
  fm core.family_members; v_name text; v_rel text; v_applies text; v_price numeric; v_eff_full numeric; v_comp_full numeric;
  tot numeric := 0; sub numeric := 0; seats int := 0; comp int := 0; me core.persons; v_status text;
BEGIN
  SELECT * INTO a FROM activities.activities WHERE id = (p->>'activityId')::uuid FOR UPDATE;
  IF a.id IS NULL THEN RAISE EXCEPTION 'النشاط غير موجود' USING ERRCODE = 'check_violation'; END IF;
  PERFORM activities.housekeep(a.id);
  IF a.status <> 'الحجز مفتوح' OR (a.booking_close IS NOT NULL AND now() > a.booking_close) OR (a.booking_open IS NOT NULL AND now() < a.booking_open) THEN
    RAISE EXCEPTION 'الحجز غير متاح الآن' USING ERRCODE = 'check_violation'; END IF;
  IF exists (SELECT 1 FROM activities.bookings WHERE activity_id = a.id AND person_id = p_person AND status <> 'ملغى') THEN
    RAISE EXCEPTION 'لك حجز قائم في هذا النشاط — عدّله أو ألغه' USING ERRCODE = 'check_violation'; END IF;
  DELETE FROM activities.bookings WHERE activity_id = a.id AND person_id = p_person AND status = 'ملغى';
  SELECT * INTO me FROM core.persons WHERE id = p_person;
  v_elig := core.is_union_beneficiary(p_person, a.start_date);
  SELECT max(full_price) INTO v_comp_full FROM activities.price_categories WHERE activity_id = a.id AND applies_to = 'المرافق';

  INSERT INTO activities.bookings(booking_no, activity_id, person_id, status, eligible, terms, booked_by)
  VALUES (core.next_doc_no('BOOKING', 'حجز', extract(year FROM a.start_date)::int), a.id, p_person, 'قائمة انتظار', v_elig,
          jsonb_build_object('cancel_policy', a.cancel_policy, 'hold_hours', a.hold_hours,
            'prices', (SELECT jsonb_agg(to_jsonb(pc) - 'activity_id') FROM activities.price_categories pc WHERE pc.activity_id = a.id)), p_actor)
  RETURNING id INTO v_id;

  FOR f IN SELECT * FROM jsonb_array_elements(jsonb_build_array(jsonb_build_object('self', true)) || coalesce(p->'people','[]')) LOOP
    i := i + 1;
    IF (f->>'self')::boolean THEN
      v_name := me.full_name; v_rel := 'العضو'; v_applies := 'العضو'; v_age := activities.age_on(me.birth_date, a.start_date);
    ELSIF nullif(f->>'family_member_id','') IS NOT NULL THEN
      SELECT * INTO fm FROM core.family_members WHERE id = (f->>'family_member_id')::uuid AND person_id = p_person AND active;
      IF fm.id IS NULL THEN RAISE EXCEPTION 'فرد الأسرة غير موجود في ملفك' USING ERRCODE = 'check_violation'; END IF;
      v_name := fm.full_name; v_rel := fm.relation; v_applies := 'الأسرة'; v_age := activities.age_on(fm.birth_date, a.start_date);
    ELSE
      v_name := nullif(trim(f->>'full_name'),''); v_rel := coalesce(nullif(f->>'relation',''), 'مرافق'); v_applies := 'المرافق';
      v_age := (nullif(f->>'age',''))::int; comp := comp + 1;
      IF v_name IS NULL THEN RAISE EXCEPTION 'اكتب اسم المرافق' USING ERRCODE = 'check_violation'; END IF;
    END IF;
    SELECT * INTO cat FROM activities.price_categories pc WHERE pc.activity_id = a.id AND pc.applies_to = v_applies
      AND (nullif(f->>'category','') IS NULL OR pc.code = f->>'category')
      AND (pc.min_age IS NULL OR coalesce(v_age, 99) >= pc.min_age) AND (pc.max_age IS NULL OR coalesce(v_age, 99) <= pc.max_age)
    ORDER BY pc.sort LIMIT 1;
    IF cat.code IS NULL THEN RAISE EXCEPTION 'لا توجد فئة سعر مناسبة لـ % (%)', v_name, v_rel USING ERRCODE = 'check_violation'; END IF;
    v_price := CASE WHEN v_elig AND v_applies <> 'المرافق' THEN cat.member_price ELSE cat.full_price END;
    -- إذا كان سعر المرافق أعلى من سعر العضو يُعتبر الفرق تلقائياً دعماً للعضو
    v_eff_full := CASE WHEN v_applies = 'العضو' THEN greatest(cat.full_price, coalesce(v_comp_full, cat.full_price)) ELSE cat.full_price END;
    INSERT INTO activities.booking_people(booking_id, seq, full_name, relation, family_member_id, category, age, price, full_price, takes_seat)
    VALUES (v_id, i, v_name, v_rel, fm.id, cat.code, v_age, v_price, v_eff_full, cat.takes_seat);
    tot := tot + v_price; sub := sub + greatest(v_eff_full - v_price, 0);
    IF cat.takes_seat THEN seats := seats + 1; END IF;
    fm := NULL;
  END LOOP;

  IF comp > a.max_companions THEN RAISE EXCEPTION 'الحد الأقصى للمرافقين % فقط', a.max_companions USING ERRCODE = 'check_violation'; END IF;
  v_status := CASE WHEN activities.seats_used(a.id) + seats <= a.capacity THEN 'بانتظار السداد' ELSE 'قائمة انتظار' END;
  IF v_status = 'بانتظار السداد' AND tot = 0 THEN v_status := 'مؤكد'; END IF;
  UPDATE activities.bookings SET total = tot, subsidy = sub, status = v_status,
    priority_at = CASE WHEN v_status = 'مؤكد' THEN clock_timestamp() END,
    hold_until = CASE WHEN v_status = 'بانتظار السداد' THEN now() + make_interval(hours => a.hold_hours) END,
    waitlist_at = CASE WHEN v_status = 'قائمة انتظار' THEN clock_timestamp() END
  WHERE id = v_id;
  RETURN v_id;
END
$function$;

-- 2) تحديث activities.close_activity لتسجيل:
--    (أ) فرق سعر العضو عن المرافق كميزة دعم نقدي (مع استبعاد المشرفين والمعفيين)
--    (ب) تقسيم شيك/مبلغ دعم الرحلة أو النشاط على الأعضاء المشاركين (مع استبعاد الإشراف والإعفاء)
--    (ج) إعفاء المشرفين كبند منفصل (إعفاء إشراف)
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

  SELECT max(full_price) INTO v_comp_full FROM activities.price_categories WHERE activity_id = p_act AND applies_to = 'المرافق';

  -- (أ) دعم فرق السعر (مثال: العضو 150 والمرافق 200 => 50 ج دعم نقدي) مع استبعاد المشرفين
  FOR r IN
    SELECT b.person_id, b.id bid,
           sum(greatest(
             greatest(bp.full_price, CASE WHEN bp.relation = 'العضو' THEN coalesce(v_comp_full, bp.full_price) ELSE bp.full_price END) - bp.price,
             0
           )) AS sub
    FROM activities.bookings b
    JOIN activities.booking_people bp ON bp.booking_id = b.id
    WHERE b.activity_id = p_act
      AND b.status = 'مؤكد'
      AND b.eligible
      AND coalesce(bp.attended, true)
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
    WHERE b.activity_id = p_act
      AND b.status = 'مؤكد'
      AND b.eligible
      AND exists (SELECT 1 FROM activities.booking_people bp WHERE bp.booking_id = b.id AND bp.relation = 'العضو' AND coalesce(bp.attended, true))
      AND NOT exists (SELECT 1 FROM activities.supervisors sup WHERE sup.activity_id = p_act AND sup.person_id = b.person_id);

    IF v_elig_cnt > 0 THEN
      v_share := round(v_pool / v_elig_cnt, 2);
      IF v_share > 0 THEN
        FOR r IN
          SELECT b.person_id, b.id bid
          FROM activities.bookings b
          WHERE b.activity_id = p_act
            AND b.status = 'مؤكد'
            AND b.eligible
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

  UPDATE activities.bookings SET status = 'منتهٍ' WHERE activity_id = p_act AND status = 'مؤكد';
  UPDATE activities.bookings SET status = 'ملغى', cancel_reason = 'لم يُستكمل السداد قبل النشاط' WHERE activity_id = p_act AND status IN ('بانتظار السداد','قائمة انتظار');
  UPDATE activities.activities SET status = 'انتهى' WHERE id = p_act;
  RETURN jsonb_build_object('benefits', nb, 'pool_benefits', np, 'pool_share', v_share, 'supervisors', ns);
END
$function$;

-- 3) تحديث activities.summary ليشمل مبلغ الدعم المخصص وشيكات الدعم المرتبطة
CREATE OR REPLACE FUNCTION activities.summary(p_act uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path TO 'core', 'public', 'extensions', 'pg_temp'
AS $function$
  SELECT jsonb_build_object(
    'seats', a.capacity, 'used', activities.seats_used(a.id),
    'confirmed', (SELECT count(*) FROM activities.bookings WHERE activity_id = a.id AND status IN ('مؤكد','منتهٍ')),
    'pending', (SELECT count(*) FROM activities.bookings WHERE activity_id = a.id AND status = 'بانتظار السداد'),
    'waitlist', (SELECT count(*) FROM activities.bookings WHERE activity_id = a.id AND status = 'قائمة انتظار'),
    'cancelled', (SELECT count(*) FROM activities.bookings WHERE activity_id = a.id AND status = 'ملغى'),
    'collected', (SELECT coalesce(sum(CASE WHEN kind = 'سداد' THEN amount ELSE -amount END),0) FROM activities.payments p JOIN activities.bookings b ON b.id = p.booking_id WHERE b.activity_id = a.id),
    'subsidy', (SELECT coalesce(sum(subsidy),0) FROM activities.bookings WHERE activity_id = a.id AND status IN ('مؤكد','منتهٍ')),
    'support_amount', coalesce(a.support_amount, 0),
    'support_cheques', (SELECT coalesce(sum(amount),0) FROM treasury.cheques WHERE cost_center = a.code AND purpose = 'دعم نشاط' AND status <> 'ملغى'),
    'expenses', (SELECT coalesce(sum(l.debit - l.credit),0) FROM finance.lines l JOIN finance.accounts ac ON ac.code = l.account
                 WHERE l.cost_center = a.code AND ac.type = 'مصروفات'),
    'revenue', (SELECT coalesce(sum(l.credit - l.debit),0) FROM finance.lines l JOIN finance.accounts ac ON ac.code = l.account
                WHERE l.cost_center = a.code AND ac.type = 'إيرادات'))
  FROM activities.activities a WHERE a.id = p_act
$function$;

-- 4) تحديث api.handle_activities لحفظ support_amount عند إضافة أو تعديل النشاط
DO $$
DECLARE
  d text := pg_get_functiondef('api.handle_activities(text,jsonb,uuid,uuid)'::regprocedure);
BEGIN
  IF position('support_amount' IN d) > 0 THEN RETURN; END IF;
  d := replace(
    d,
    'whatsapp_link, decision_id, notes, created_by)',
    'whatsapp_link, decision_id, notes, support_amount, created_by)'
  );
  d := replace(
    d,
    $a$api.t(r,'whatsapp_link'), (nullif(r->>'decision_id',''))::uuid, api.t(r,'notes'), a)$a$,
    $b$api.t(r,'whatsapp_link'), (nullif(r->>'decision_id',''))::uuid, api.t(r,'notes'), coalesce((nullif(api.t(r,'support_amount'),''))::numeric, 0), a)$b$
  );
  d := replace(
    d,
    $a$whatsapp_link = api.t(r,'whatsapp_link'), decision_id = (nullif(r->>'decision_id',''))::uuid, notes = api.t(r,'notes')$a$,
    $b$whatsapp_link = api.t(r,'whatsapp_link'), decision_id = (nullif(r->>'decision_id',''))::uuid, notes = api.t(r,'notes'), support_amount = coalesce((nullif(api.t(r,'support_amount'),''))::numeric, support_amount)$b$
  );
  EXECUTE d;
END $$;

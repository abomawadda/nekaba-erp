-- المرحلة 43: الحوكمة الزمنية الدقيقة لتشكيل مجلس الإدارة (التصعيد · الوفاة · المعاش · الاستقالة)
-- يعتمد النظام تاريخ الحدث الفعلي [from_date .. to_date] أساساً هندسياً عاماً لكل اجتماع وتسوية وميزة

-- 1) تصحيح تواريخ البداية والنهاية الفعلية لمقاعد الدورة الحالية
UPDATE governance.board_seats
SET from_date = '2023-08-31'
WHERE id = 'c6f605e4-7204-4507-84f0-98ac2f21ce18'; -- أحمد فؤاد عبد العزيز محمد (تصعيد نهاية أغسطس 2023)

UPDATE governance.board_seats
SET to_date = '2026-02-28', end_reason = 'معاش'
WHERE id = 'f8b9e9fb-b4e3-474a-8bd8-1b7fcce7205d'; -- منال سعد إبراهيم محمد الغرباوي (معاش نهاية فبراير 2026)

UPDATE governance.board_seats
SET from_date = '2022-06-01'
WHERE id = '8067c930-15ec-4484-aa45-960b05037233'; -- محمود محمد العراقي السيد (عضو منتخب من بداية الدورة)

-- مصطفي المتولي أحمد البشلاوي (1e2d8ede-f86a-45fb-9b2d-dbb860412714) مسجّل بالفعل to_date = 2023-06-18 (وفاة)

-- 2) حارس هندسي على جدول الحضور: يمنع تلقائياً تسجيل أي عضو في اجتماع خارج فترة عضويته الفعلية بالمجلس
CREATE OR REPLACE FUNCTION governance.check_attendance_tenure()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'core', 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_date date;
  v_name text;
BEGIN
  SELECT meeting_date INTO v_date FROM governance.meetings WHERE id = new.meeting_id;
  IF v_date IS NULL THEN RETURN new; END IF;

  IF NOT exists (
    SELECT 1 FROM governance.board_seats bs
    WHERE bs.person_id = new.person_id
      AND bs.from_date <= v_date
      AND (bs.to_date IS NULL OR bs.to_date >= v_date)
  ) THEN
    SELECT full_name INTO v_name FROM core.persons WHERE id = new.person_id;
    RAISE EXCEPTION 'العضو «%» ليس ضمن تشكيل مجلس الإدارة في تاريخ الاجتماع (%)', coalesce(v_name, new.person_id::text), v_date
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN new;
END
$function$;

DROP TRIGGER IF EXISTS attendance_tenure_check ON governance.attendance;
CREATE TRIGGER attendance_tenure_check
  BEFORE INSERT OR UPDATE ON governance.attendance
  FOR EACH ROW EXECUTE FUNCTION governance.check_attendance_tenure();

-- 3) جعل فحص أمين الصندوق في benefits.from_cheque معتمداً على تاريخ الشيك الفعلي (board_at)
CREATE OR REPLACE FUNCTION benefits.from_cheque()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'core', 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_is_treasurer boolean;
BEGIN
  IF new.payee_person_id IS NULL OR new.status = 'ملغى' THEN
    RETURN new;
  END IF;

  IF new.purpose = 'منحة' THEN
    PERFORM benefits.record(
      new.payee_person_id, new.issue_date, 'منحة',
      coalesce((SELECT name FROM finance.accounts WHERE code = new.expense_account), 'منحة'),
      new.amount, 'الخزينة', 'CHQ:' || new.id,
      'شيك ' || coalesce(new.cheque_no, 'بدون رقم'), new.decision_id, new.notes
    );
  ELSIF new.purpose = 'دعم نشاط' THEN
    SELECT exists(
      SELECT 1 FROM governance.board_at(new.issue_date) b
      WHERE b.person_id = new.payee_person_id AND b.role LIKE '%صندوق%'
    ) INTO v_is_treasurer;

    IF NOT v_is_treasurer THEN
      PERFORM benefits.record(
        new.payee_person_id, new.issue_date, 'جائزة', 'جوائز مسابقات',
        new.amount, 'الخزينة', 'CHQ:' || new.id,
        'شيك ' || coalesce(new.cheque_no, 'بدون رقم'), new.decision_id, new.notes
      );
    END IF;
  END IF;

  RETURN new;
END
$function$;

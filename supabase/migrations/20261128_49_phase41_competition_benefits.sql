-- المرحلة 41: احتساب شيكات المسابقات والجوائز للأعضاء كمزايا (مع استثناء أمين الصندوق من السلف/العهد/المناسبات)
-- وتطبيقها بأثر رجعي على شيكات المسابقات القائمة (2023–2025)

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

  -- المنح تُسجّل دائماً كميزة للعضو
  IF new.purpose = 'منحة' THEN
    PERFORM benefits.record(
      new.payee_person_id,
      new.issue_date,
      'منحة',
      coalesce((SELECT name FROM finance.accounts WHERE code = new.expense_account), 'منحة'),
      new.amount,
      'الخزينة',
      'CHQ:' || new.id,
      'شيك ' || coalesce(new.cheque_no, 'بدون رقم'),
      new.decision_id,
      new.notes
    );

  -- شيكات المسابقات والجوائز (دعم نشاط) تُسجّل كميزة للأعضاء ما عدا أمين الصندوق
  ELSIF new.purpose = 'دعم نشاط' THEN
    SELECT exists(
      SELECT 1
      FROM governance.board_seats bs
      JOIN governance.terms t ON t.id = bs.term_id
      WHERE bs.person_id = new.payee_person_id
        AND t.status = 'جارية'
        AND bs.role LIKE '%صندوق%'
    ) INTO v_is_treasurer;

    IF NOT v_is_treasurer THEN
      PERFORM benefits.record(
        new.payee_person_id,
        new.issue_date,
        'جائزة',
        'جوائز مسابقات',
        new.amount,
        'الخزينة',
        'CHQ:' || new.id,
        'شيك ' || coalesce(new.cheque_no, 'بدون رقم'),
        new.decision_id,
        new.notes
      );
    END IF;
  END IF;

  -- السلف والعهد والمصروفات التشغيلية لا تُسجّل كمزايا أبداً
  RETURN new;
END
$function$;

-- تسجيل شيكات المسابقات التاريخية القائمة (2023–2025) كمزايا للأعضاء الفائزين (مع استثناء أمين الصندوق)
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT c.*
    FROM treasury.cheques c
    WHERE c.purpose = 'دعم نشاط'
      AND c.status <> 'ملغى'
      AND c.payee_person_id IS NOT NULL
      AND NOT exists(
        SELECT 1
        FROM governance.board_seats bs
        JOIN governance.terms t ON t.id = bs.term_id
        WHERE bs.person_id = c.payee_person_id
          AND t.status = 'جارية'
          AND bs.role LIKE '%صندوق%'
      )
      AND NOT exists(
        SELECT 1
        FROM benefits.ledger b
        WHERE b.source_module = 'الخزينة'
          AND b.source_ref = 'CHQ:' || c.id
      )
  LOOP
    PERFORM benefits.record(
      r.payee_person_id,
      r.issue_date,
      'جائزة',
      'جوائز مسابقات',
      r.amount,
      'الخزينة',
      'CHQ:' || r.id,
      'شيك ' || coalesce(r.cheque_no, 'بدون رقم'),
      r.decision_id,
      r.notes
    );
  END LOOP;
END $$;

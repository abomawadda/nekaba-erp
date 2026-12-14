-- 236: إصلاحات المراجعة الشاملة لصلاحيات الإجراءات (§101)
-- 1) TKT_REPLY: الرد على شكاوى الأعضاء وتغيير حالتها كان متاحاً لأي دور له profile.view (منها «المراجع — قراءة فقط»
--    ومسئولو الرعاية الطبية والأجور والرحلات). صار لمن يعتمد تعديلات البيانات أو يدير الحوكمة أو مدير النظام؛ العرض كما هو.
select core.patch_function('api.handle_phase36(text,jsonb,uuid,uuid)'::regprocedure,
  $a$if not (core.can(uid, 'profile.view') or core.can(uid, 'profile.change.approve')) then
      return api.err('غير مسموح.');
    end if;
    select * into v_tkt from core.member_tickets where id = (p->>'id')::uuid for update;$a$,
  $n$if not (core.can(uid, 'profile.change.approve') or core.can(uid, 'governance.manage') or core.is_admin(uid)) then
      return api.err('الرد على الشكاوى لمسئول شئون العاملين أو الأمين العام/الرئيس أو مدير النظام.');
    end if;
    select * into v_tkt from core.member_tickets where id = (p->>'id')::uuid for update;$n$);

-- 2) SOC_GREET: نوع التهنئة والمستهدف بلا تحقق ⇒ خطأ قاعدة بيانات خام عند غيابهما، وقبول أي نص كنوع.
select core.patch_function('api.handle_social_msgs(text,jsonb,uuid,uuid)'::regprocedure,
  $a$      tgt := (p->>'target')::uuid;
      if tgt = pid then$a$,
  $n$      if coalesce(p->>'kind', '') not in ('bday', 'anniv') or coalesce(p->>'target', '') !~* '^[0-9a-f-]{36}$' then return api.err('التهنئة غير صالحة.'); end if;
      tgt := (p->>'target')::uuid;
      if tgt = pid then$n$);

-- 3) SOC_SAVE: نوع المناسبة الفارغ كان يمر من الفحص (null not in ⇒ null) ثم يفشل بخطأ قاعدة بيانات.
select core.patch_function('api.handle_social(text,jsonb,uuid,uuid)'::regprocedure,
  $a$if (p->>'kind') not in ('death','wedding','birth','promo','other') then$a$,
  $n$if coalesce(p->>'kind', '') not in ('death','wedding','birth','promo','other') then$n$);
revoke all on all functions in schema api from public, anon, authenticated;

-- حجز جهاز نيابة عن العضو: قبول personId (من البحث الموحّد بالاسم/الرقم الوظيفي/القومي) إلى جانب jobId
select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$    if nullif(p->>'jobId','') is not null then
      if not staff then return api.err('غير مسموح.'); end if;
      v_person := api.pid_by_job(p->>'jobId');
    end if;$a$,
  $b$    if nullif(p->>'personId','') is not null or nullif(p->>'jobId','') is not null then
      if not staff then return api.err('غير مسموح.'); end if;
      v_person := coalesce((select id from core.persons where id = nullif(p->>'personId','')::uuid), api.pid_by_job(p->>'jobId'));
    end if;$b$);
revoke all on all functions in schema api from public, anon, authenticated;

-- 254: بحث ذكي عن الأعضاء (SEARCH_PERSONS) — بطلب المستخدم 15 ديسمبر
-- يتغاضى عن الهمزات (أ إ آ ٱ) والتاء المربوطة والألف المقصورة والياء/الواو المهموزة والتشكيل والتطويل، و«عبد الله»=«عبدالله»، والأرقام العربية،
-- ويقبل خطأ حرف (كلمات 4–6 حروف) أو حرفين (7+) — المطابق تماماً يظهر أولاً ثم المتشابه.
create extension if not exists fuzzystrmatch with schema extensions;

create or replace function core.norm_search(t text) returns text language sql immutable set search_path = pg_catalog as $$
  select btrim(regexp_replace(regexp_replace(regexp_replace(
    translate(lower(coalesce(t, '')), 'أإآٱةىئؤ٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', 'ااااهييو01234567890123456789'),
    E'[\\u064B-\\u065F\\u0670\\u0640]', '', 'g'),
    E'(^|\\s)(عبد|ابو)\\s+', E'\\1\\2', 'g'),
    E'\\s+', ' ', 'g'))
$$;

-- درجة مطابقة الاسم: 2 كل كلمات البحث موجودة · 1 موجودة مع تشابه حروف · 0 لا تطابق
create or replace function core.name_score(p_name text, p_q text) returns int language plpgsql stable set search_path = pg_catalog, extensions as $$
declare t text := core.norm_search(p_name); toks text[] := array_remove(regexp_split_to_array(core.norm_search(p_q), ' '), ''); w text[];
begin
  if toks is null or cardinality(toks) = 0 then return 2; end if;
  if (select bool_and(strpos(t, k) > 0) from unnest(toks) k) then return 2; end if;
  w := regexp_split_to_array(t, ' ');
  if (select bool_and(strpos(t, k) > 0 or (length(k) >= 4 and exists (select 1 from unnest(w) x
        where extensions.levenshtein_less_equal(k, x, case when length(k) >= 7 then 2 else 1 end) <= case when length(k) >= 7 then 2 else 1 end)))
      from unnest(toks) k) then return 1; end if;
  return 0;
end $$;

do $m$
declare d text := pg_get_functiondef('api.handle_persons(text,jsonb,uuid)'::regprocedure); a int; b int; old text;
begin
  a := strpos(d, E'  if p_action = ''SEARCH_PERSONS'' then');
  b := strpos(d, E'  elsif p_action = ''GET_PERSON'' then');
  if a = 0 or b = 0 or b < a then raise exception '254: مرساة SEARCH_PERSONS غير موجودة'; end if;
  old := substr(d, a, b - a);
  perform core.patch_function('api.handle_persons(text,jsonb,uuid)'::regprocedure, old, $new$  if p_action = 'SEARCH_PERSONS' then
    if not core.can(uid,'profile.view') then return api.err('غير مسموح.'); end if;
    -- 254: بحث ذكي — رقم وظيفي/قومي/موبايل، أو الاسم بتوحيد الحروف وتقبّل خطأ حرف؛ الأدق أولاً
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(to_jsonb(x) - 'sc' order by x.sc desc, x.full_name) from (
      select id, job_id, full_name, phone, union_org, member_state, workplace, job_title, grade, email,
             hire_date, retirement_date, birth_date, national_id, sc from (
        select pc.*, case
            when nq = '' then 2
            when pc.job_id = nq or pc.national_id = nq or pc.phone = nq then 4
            when nq ~ '^[0-9]+$' and (pc.job_id like '%' || nq || '%' or (length(nq) >= 6 and (pc.phone like '%' || nq || '%' or pc.national_id like nq || '%'))) then 3
            else core.name_score(pc.full_name, nq) end sc
        from core.person_current pc, (select core.norm_search(api.t(p,'q')) nq) q0) y
      where sc > 0
      order by sc desc, full_name limit least(coalesce((p->>'limit')::int, 50), 200)) x), '[]')));

$new$);
end $m$;

revoke all on all functions in schema core from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;

-- رابط تحديث البيانات: جلسة «تحديث فقط» يقصرها الخادم على الملف والأسرة، وتنتهي بالتأكيد
select core.patch_function('api.login_link(jsonb)'::regprocedure,
  $a$jsonb_build_object('uid', u.id, 'pid', per.id, 'kind', 'member')$a$,
  $b$jsonb_build_object('uid', u.id, 'pid', per.id, 'kind', 'member', 'scope', 'update', 'at', extract(epoch from now())::bigint)$b$);

select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$  if p_action = 'VERIFY_CARD' then return api.verify_card(p); end if;$a$,
  $b$  if s->>'scope' = 'update' then
    if p_action not in ('GET_ME','GET_LISTS','UPDATE_MY_PROFILE','SAVE_MY_FAMILY_MEMBER','REMOVE_MY_FAMILY_MEMBER',
                        'PHOTO_GET','PHOTO_UPLOAD','PHOTO_REMOVE','PROFILE_CONFIRM','NTF_MINE') then
      return api.err('هذا الرابط لتحديث البيانات فقط.');
    end if;
    if exists (select 1 from core.persons where id = (s->>'pid')::uuid
               and profile_confirmed_at >= to_timestamp(coalesce((s->>'at')::bigint, 0))) then
      return api.err('تم تأكيد بياناتك وانتهت جلسة التحديث.') || '{"expired":true}';
    end if;
  end if;
  if p_action = 'VERIFY_CARD' then return api.verify_card(p); end if;$b$);

revoke all on all functions in schema api from public, anon, authenticated;

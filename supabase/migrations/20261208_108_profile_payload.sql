-- ملف العضو — المرحلة 2: api.profile يُرجع أعمدة الملف الجديدة (person_current أقدم منها) ونسبة الاكتمال الجديدة.
do $$
begin
  if position('birth_gov' in pg_get_functiondef('api.profile(uuid)'::regprocedure)) = 0 then
    perform core.patch_function('api.profile(uuid)'::regprocedure,
      $a$'person', to_jsonb(pc) - 'legacy_ref',$a$,
      $b$'person', (to_jsonb(pc) - 'legacy_ref') || (select jsonb_build_object('birth_gov', x.birth_gov, 'gov', x.gov, 'district', x.district,
        'whatsapp', x.whatsapp, 'university', x.university, 'grad_year', x.grad_year, 'chronic', x.chronic, 'languages', x.languages,
        'courses', x.courses, 'photo_status', x.photo_status, 'has_photo', x.photo_path is not null) from core.persons x where x.id = p_id),$b$);
    perform core.patch_function('api.profile(uuid)'::regprocedure,
      $a$'completeness', api.completeness(p_id))$a$,
      $b$'completeness', api.completeness(p_id),
    'pcomp', core.profile_completeness(p_id))$b$);
  end if;
end $$;

revoke all on all functions in schema core, api from public, anon, authenticated;

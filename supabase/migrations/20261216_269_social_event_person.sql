-- Use the linked person, never the event number or a name match.
select core.patch_function('social.event_json(social.events,uuid)'::regprocedure,
  $a$'name', p.full_name, 'wp'$a$,
  $b$'person', p.id, 'name', p.full_name, 'wp'$b$);
revoke all on function social.event_json(social.events,uuid) from public, anon, authenticated;

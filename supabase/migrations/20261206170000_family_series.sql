begin;

alter table vmeste_private.records
  drop constraint if exists records_kind_check,
  drop constraint if exists records_series_shared,
  add constraint records_kind_check check (kind in ('items', 'tasks', 'appointments', 'series')),
  add constraint records_series_shared check (kind <> 'series' or visibility = 'family');

create or replace function vmeste_private.snapshot(actor uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with membership as (
    select p.id, p.name, p.family_id, f.name as family_name, f.created_by = actor as is_owner
    from vmeste_private.people p join vmeste_private.families f on f.id = p.family_id
    where p.account_id = actor
  ),
  visible as (
    select r.kind, r.id, r.details ||
      jsonb_build_object('id', r.id, 'visibility', r.visibility, 'canEdit', r.kind in ('items', 'series') or r.created_by = actor) ||
      case when r.kind = 'tasks' then jsonb_build_object('owner', case when r.assignee_id = m.id then 'Вы' else p.name end)
        else '{}'::jsonb end as entry
    from vmeste_private.records r join membership m on m.family_id = r.family_id
    left join vmeste_private.people p on p.id = r.assignee_id
    where r.visibility = 'family' or r.created_by = actor
  )
  select jsonb_build_object(
    'accountName', (select name from vmeste_private.accounts where id = actor),
    'data', (
      select jsonb_build_object(
        'family', jsonb_build_object(
          'name', m.family_name,
          'yourName', m.name,
          'members', coalesce((
            select jsonb_agg(p.name order by p.name) from vmeste_private.people p
            where p.family_id = m.family_id and p.id <> m.id
          ), '[]'::jsonb)
        ),
        'items', coalesce((select jsonb_agg(entry order by id desc) from visible where kind = 'items'), '[]'::jsonb),
        'tasks', coalesce((select jsonb_agg(entry order by id desc) from visible where kind = 'tasks'), '[]'::jsonb),
        'appointments', coalesce((select jsonb_agg(entry order by id desc) from visible where kind = 'appointments'), '[]'::jsonb),
        'series', coalesce((select jsonb_agg(entry order by id desc) from visible where kind = 'series'), '[]'::jsonb)
      ) from membership m
    ),
    'isFamilyOwner', coalesce((select is_owner from membership), false),
    'reminderMembers', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name) order by p.name)
      from vmeste_private.people p join membership m on p.family_id = m.family_id
      where p.account_id is not null
    ), '[]'::jsonb),
    'managedMembers', coalesce((
      select jsonb_agg(p.name order by p.name) from vmeste_private.people p join membership m on p.family_id = m.family_id
      where m.is_owner and p.account_id is null
    ), '[]'::jsonb)
  );
$$;

create or replace function public.vmeste_series(p_session text, p_action text, p_args jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid;
  actor_family uuid;
  series_id integer := (p_args ->> 'id')::integer;
  series_title text := btrim(p_args ->> 'title');
begin
  select account_id into actor from vmeste_private.sessions
  where token_hash = p_session and expires_at > now();
  if not found then raise sqlstate 'PT401' using message = 'invalid_session'; end if;

  select family_id into actor_family from vmeste_private.people where account_id = actor;
  if not found then raise sqlstate 'PT403' using message = 'family_required'; end if;

  if p_action = 'saveSeries' and length(series_title) between 1 and 120 then
    if series_id is null then
      insert into vmeste_private.records (family_id, created_by, kind, visibility, details)
      values (actor_family, actor, 'series', 'family', jsonb_build_object('title', series_title, 'watched', false));
    else
      update vmeste_private.records set details = jsonb_set(details, '{title}', to_jsonb(series_title))
      where family_id = actor_family and kind = 'series' and id = series_id;
    end if;
  elsif p_action = 'setSeriesWatched' and series_id is not null and jsonb_typeof(p_args -> 'watched') = 'boolean' then
    update vmeste_private.records set details = jsonb_set(details, '{watched}', p_args -> 'watched')
    where family_id = actor_family and kind = 'series' and id = series_id;
  elsif p_action = 'remove' and series_id is not null and p_args ->> 'list' = 'series' then
    delete from vmeste_private.records where family_id = actor_family and kind = 'series' and id = series_id;
  else
    raise sqlstate 'PT400' using message = 'invalid_command';
  end if;

  if not found then raise sqlstate 'PT403' using message = 'forbidden'; end if;
  return vmeste_private.snapshot(actor);
end;
$$;

revoke all on function public.vmeste_series(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.vmeste_series(text, text, jsonb) to service_role;

notify pgrst, 'reload schema';

commit;

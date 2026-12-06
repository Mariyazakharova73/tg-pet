begin;

create or replace function public.vmeste_execute(p_session text, p_action text, p_args jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid;
  member vmeste_private.people%rowtype;
  family_owner uuid;
  destination uuid;
  profile_id uuid;
  invite vmeste_private.invites%rowtype;
  item vmeste_private.records%rowtype;
  item_id integer := (p_args ->> 'id')::integer;
  record_details jsonb := p_args -> 'details';
  record_kind text;
  record_visibility text;
  selected_member text;
  proposed_name text;
  new_names text[];
begin
  select account_id into actor from vmeste_private.sessions where token_hash = p_session and expires_at > now();
  if not found then raise sqlstate 'PT401' using message = 'invalid_session'; end if;
  if p_action = 'read' then return vmeste_private.snapshot(actor); end if;

  -- Serialize state changes across sessions for this account.
  perform 1 from vmeste_private.accounts where id = actor for update;
  select * into member from vmeste_private.people where account_id = actor;

  if p_action in ('createFamily', 'joinFamily') then
    if member.id is not null then raise sqlstate 'PT409' using message = 'already_member'; end if;
    proposed_name := p_args ->> 'memberName';
    if p_action = 'joinFamily' then
      select * into invite from vmeste_private.invites
      where code_hash = p_args ->> 'codeHash' and expires_at > now() and accepted_by is null for update;
      if not found then raise sqlstate 'PT409' using message = 'invalid_invite'; end if;
      destination := invite.family_id;
    else
      insert into vmeste_private.families (name, created_by)
      values (p_args ->> 'name', actor) returning id into destination;
    end if;

    insert into vmeste_private.people (family_id, account_id, name) values (destination, actor, proposed_name);
    if p_action = 'joinFamily' then
      update vmeste_private.invites set accepted_by = actor where code_hash = invite.code_hash;
    end if;
    return vmeste_private.snapshot(actor);
  end if;

  if member.id is null then raise sqlstate 'PT403' using message = 'family_required'; end if;
  select created_by into family_owner from vmeste_private.families where id = member.family_id for update;

  if p_action = 'createInvite' then
    if family_owner <> actor then raise sqlstate 'PT403' using message = 'forbidden'; end if;
    delete from vmeste_private.invites where family_id = member.family_id and expires_at <= now();
    insert into vmeste_private.invites (code_hash, family_id) values (p_args ->> 'codeHash', member.family_id);
    return vmeste_private.snapshot(actor);
  end if;

  if p_action = 'saveFamily' then
    update vmeste_private.people set name = p_args #>> '{family,yourName}' where id = member.id;
    if family_owner = actor then
      update vmeste_private.families set name = p_args #>> '{family,name}' where id = member.family_id;
      new_names := array(select jsonb_array_elements_text(p_args #> '{family,members}'));
      delete from vmeste_private.people
      where family_id = member.family_id and account_id is null and not (name = any(new_names));
      insert into vmeste_private.people (family_id, name)
        select member.family_id, requested.name from unnest(new_names) as requested(name)
        where not exists (
          select 1 from vmeste_private.people
          where family_id = member.family_id and account_id is null and name = requested.name
        );
    end if;
    return vmeste_private.snapshot(actor);
  end if;

  record_kind := case p_action
    when 'saveItem' then 'items' when 'toggleItem' then 'items'
    when 'saveTask' then 'tasks' when 'toggleTask' then 'tasks'
    when 'saveAppointment' then 'appointments' when 'remove' then p_args ->> 'list'
  end;
  if record_kind is null then raise sqlstate 'PT400' using message = 'invalid_command'; end if;

  if item_id is not null then
    select * into item from vmeste_private.records
    where id = item_id and family_id = member.family_id and kind = record_kind
      and (visibility = 'family' or created_by = actor)
    for update;
    if not found then raise sqlstate 'PT403' using message = 'forbidden'; end if;
    if p_action not in ('toggleItem', 'toggleTask') and item.kind <> 'items' and item.created_by <> actor then
      raise sqlstate 'PT403' using message = 'forbidden';
    end if;
  end if;

  if p_action in ('toggleItem', 'toggleTask') then
    update vmeste_private.records set details = jsonb_set(item.details, '{done}', to_jsonb(not (item.details ->> 'done')::boolean))
    where id = item.id;
  elsif p_action = 'remove' then
    delete from vmeste_private.records where id = item.id;
  else
    record_visibility := case when record_kind = 'items' then 'family' else record_details ->> 'visibility' end;
    if record_kind = 'tasks' then
      selected_member := record_details ->> 'owner';
      if record_visibility = 'personal' or selected_member = 'Вы' then
        profile_id := member.id;
      else
        select id into profile_id from vmeste_private.people where family_id = member.family_id and name = selected_member;
        if not found then raise sqlstate 'PT409' using message = 'unavailable_assignee'; end if;
      end if;
    end if;

    record_details := record_details - 'owner' - 'visibility';
    record_details := case record_kind
      when 'items' then record_details || jsonb_build_object('done', coalesce(item.details -> 'done', 'false'::jsonb))
      when 'tasks' then record_details || jsonb_build_object(
        'done', coalesce(item.details -> 'done', 'false'::jsonb), 'tone', coalesce(item.details ->> 'tone', 'mint')
      )
      else record_details || jsonb_build_object('color', coalesce(item.details ->> 'color', 'blue'))
    end;

    if item_id is null then
      insert into vmeste_private.records (family_id, created_by, kind, visibility, assignee_id, details)
      values (member.family_id, actor, record_kind, record_visibility, profile_id, record_details);
    else
      update vmeste_private.records set visibility = record_visibility, assignee_id = profile_id, details = record_details where id = item.id;
    end if;
  end if;

  return vmeste_private.snapshot(actor);
exception
  when unique_violation or check_violation then raise sqlstate 'PT409' using message = 'duplicate_name';
  when foreign_key_violation then raise sqlstate 'PT409' using message = 'member_in_use';
end;
$$;

commit;

begin;

create schema vmeste_private;
revoke all on schema vmeste_private from public, anon, authenticated, service_role;

create table vmeste_private.accounts (
  id uuid primary key default gen_random_uuid(),
  telegram_id bigint not null unique check (telegram_id > 0),
  name text not null
);

create table vmeste_private.families (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid not null references vmeste_private.accounts
);

create table vmeste_private.people (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references vmeste_private.families,
  account_id uuid unique references vmeste_private.accounts,
  name text not null check (char_length(name) between 1 and 50 and lower(name) <> lower('Вы')),
  unique (family_id, id)
);

create unique index vmeste_unique_member_name on vmeste_private.people (family_id, lower(name));

create table vmeste_private.sessions (
  token_hash text primary key,
  account_id uuid not null references vmeste_private.accounts,
  expires_at timestamptz not null default (now() + interval '7 days')
);

create index vmeste_session_expiry on vmeste_private.sessions (expires_at);

create table vmeste_private.login_proofs (
  hash text primary key,
  expires_at timestamptz not null default (now() + interval '6 minutes')
);

create table vmeste_private.invites (
  code_hash text primary key,
  family_id uuid not null references vmeste_private.families,
  expires_at timestamptz not null default (now() + interval '24 hours'),
  accepted_by uuid references vmeste_private.accounts
);

create table vmeste_private.records (
  id integer generated always as identity primary key,
  family_id uuid not null references vmeste_private.families,
  created_by uuid not null references vmeste_private.accounts,
  kind text not null check (kind in ('items', 'tasks', 'appointments')),
  visibility text not null check (visibility in ('personal', 'family')),
  assignee_id uuid,
  details jsonb not null check (jsonb_typeof(details) = 'object'),
  foreign key (family_id, assignee_id) references vmeste_private.people (family_id, id),
  check ((kind = 'tasks') = (assignee_id is not null)),
  check (kind <> 'items' or visibility = 'family')
);

create index vmeste_records_by_family on vmeste_private.records (family_id, kind, id desc);
create index vmeste_records_by_assignee on vmeste_private.records (family_id, assignee_id) where assignee_id is not null;

alter table vmeste_private.accounts enable row level security;
alter table vmeste_private.families enable row level security;
alter table vmeste_private.people enable row level security;
alter table vmeste_private.sessions enable row level security;
alter table vmeste_private.login_proofs enable row level security;
alter table vmeste_private.invites enable row level security;
alter table vmeste_private.records enable row level security;

create function vmeste_private.snapshot(actor uuid)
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
      jsonb_build_object('id', r.id, 'visibility', r.visibility, 'canEdit', r.kind = 'items' or r.created_by = actor) ||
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
        'appointments', coalesce((select jsonb_agg(entry order by id desc) from visible where kind = 'appointments'), '[]'::jsonb)
      ) from membership m
    ),
    'isFamilyOwner', coalesce((select is_owner from membership), false),
    'managedMembers', coalesce((
      select jsonb_agg(p.name order by p.name)
      from vmeste_private.people p join membership m on p.family_id = m.family_id
      where m.is_owner and p.account_id is null
    ), '[]'::jsonb)
  );
$$;

create function public.vmeste_sign_in(
  p_telegram_id bigint, p_name text, p_login_hash text, p_session_hash text, p_previous_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid;
begin
  insert into vmeste_private.accounts (telegram_id, name) values (p_telegram_id, p_name)
    on conflict (telegram_id) do update set name = excluded.name
    returning id into actor;

  delete from vmeste_private.login_proofs where expires_at <= now();
  delete from vmeste_private.sessions where expires_at <= now();

  insert into vmeste_private.login_proofs (hash) values (p_login_hash) on conflict do nothing;
  if not found then
    if exists (
      select 1 from vmeste_private.sessions
      where token_hash = p_previous_hash and account_id = actor and expires_at > now()
    ) then
      return vmeste_private.snapshot(actor) || jsonb_build_object('newSession', false);
    end if;
    raise sqlstate 'PT401' using message = 'replayed_login';
  end if;

  delete from vmeste_private.sessions where token_hash = p_previous_hash;
  insert into vmeste_private.sessions (token_hash, account_id) values (p_session_hash, actor);
  return vmeste_private.snapshot(actor) || jsonb_build_object('newSession', true);
end;
$$;

create function public.vmeste_execute(p_session text, p_action text, p_args jsonb)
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
  details jsonb := p_args -> 'details';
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
    record_visibility := case when record_kind = 'items' then 'family' else details ->> 'visibility' end;
    if record_kind = 'tasks' then
      selected_member := details ->> 'owner';
      if record_visibility = 'personal' or selected_member = 'Вы' then
        profile_id := member.id;
      else
        select id into profile_id from vmeste_private.people where family_id = member.family_id and name = selected_member;
        if not found then raise sqlstate 'PT409' using message = 'unavailable_assignee'; end if;
      end if;
    end if;

    details := details - 'owner' - 'visibility';
    details := case record_kind
      when 'items' then details || jsonb_build_object('done', coalesce(item.details -> 'done', 'false'::jsonb))
      when 'tasks' then details || jsonb_build_object(
        'done', coalesce(item.details -> 'done', 'false'::jsonb), 'tone', coalesce(item.details ->> 'tone', 'mint')
      )
      else details || jsonb_build_object('color', coalesce(item.details ->> 'color', 'blue'))
    end;

    if item_id is null then
      insert into vmeste_private.records (family_id, created_by, kind, visibility, assignee_id, details)
      values (member.family_id, actor, record_kind, record_visibility, profile_id, details);
    else
      update vmeste_private.records set visibility = record_visibility, assignee_id = profile_id, details = vmeste_execute.details where id = item.id;
    end if;
  end if;

  return vmeste_private.snapshot(actor);
exception
  when unique_violation or check_violation then raise sqlstate 'PT409' using message = 'duplicate_name';
  when foreign_key_violation then raise sqlstate 'PT409' using message = 'member_in_use';
end;
$$;

revoke all on function vmeste_private.snapshot(uuid) from public, anon, authenticated, service_role;
revoke all on function public.vmeste_sign_in(bigint, text, text, text, text) from public, anon, authenticated;
revoke all on function public.vmeste_execute(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.vmeste_sign_in(bigint, text, text, text, text) to service_role;
grant execute on function public.vmeste_execute(text, text, jsonb) to service_role;

commit;

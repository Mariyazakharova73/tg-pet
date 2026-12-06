begin;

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
    'reminderMembers', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name) order by p.name)
      from vmeste_private.people p join membership m on p.family_id = m.family_id
      where p.account_id is not null
    ), '[]'::jsonb),
    'managedMembers', coalesce((
      select jsonb_agg(p.name order by p.name)
      from vmeste_private.people p join membership m on p.family_id = m.family_id
      where m.is_owner and p.account_id is null
    ), '[]'::jsonb)
  );
$$;

create function vmeste_private.set_appointment_companion()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  companion_name text;
begin
  if new.kind <> 'appointments' or new.details ->> 'companionMemberId' is null then
    return new;
  end if;
  select p.name into companion_name
  from vmeste_private.people p
  where p.family_id = new.family_id and p.account_id is not null
    and p.id::text = new.details ->> 'companionMemberId';
  if not found then
    raise sqlstate 'PT409' using message = 'unavailable_companion';
  end if;
  new.details := jsonb_set(new.details, '{companion}', to_jsonb(companion_name));
  return new;
end;
$$;

create trigger vmeste_appointment_companion
before insert or update of details on vmeste_private.records
for each row execute function vmeste_private.set_appointment_companion();

create table vmeste_private.appointment_reminders (
  record_id integer not null references vmeste_private.records on delete cascade,
  appointment_date date not null,
  primary key (record_id, appointment_date)
);

alter table vmeste_private.appointment_reminders enable row level security;

create function public.vmeste_claim_appointment_reminders()
returns table (chat_id text, appointment_time text)
language sql
security definer
set search_path = ''
as $$
  with local_clock as (
    select now() at time zone 'Europe/Ulyanovsk' as local_now
  ), candidates as (
    select r.id, c.local_now::date as appointment_date, a.telegram_id, r.details ->> 'time' as visit_time
    from vmeste_private.records r
    join vmeste_private.people p on p.family_id = r.family_id and p.id::text = r.details ->> 'companionMemberId'
    join vmeste_private.accounts a on a.id = p.account_id
    cross join local_clock c
    where r.kind = 'appointments' and r.details ->> 'status' = 'planned'
      and r.details ->> 'date' = to_char(c.local_now, 'YYYY-MM-DD')
      and c.local_now::time >= time '08:00' and c.local_now::time < time '08:20'
      and not exists (
        select 1 from vmeste_private.appointment_reminders sent
        where sent.record_id = r.id and sent.appointment_date = c.local_now::date
      )
    order by r.id
    limit 20
    for update of r skip locked
  ), claimed as (
    insert into vmeste_private.appointment_reminders (record_id, appointment_date)
    select id, appointment_date from candidates
    on conflict do nothing
    returning record_id
  )
  select c.telegram_id::text, c.visit_time
  from candidates c join claimed on claimed.record_id = c.id;
$$;

revoke all on function vmeste_private.set_appointment_companion() from public, anon, authenticated, service_role;
revoke all on function public.vmeste_claim_appointment_reminders() from public, anon, authenticated;
grant execute on function public.vmeste_claim_appointment_reminders() to service_role;

commit;

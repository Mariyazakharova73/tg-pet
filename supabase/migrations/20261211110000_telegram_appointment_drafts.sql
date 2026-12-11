begin;

create table if not exists vmeste_private.telegram_appointment_drafts (
  actor_id uuid not null references vmeste_private.accounts on delete cascade,
  message_id bigint not null check (message_id > 0),
  family_id uuid not null references vmeste_private.families,
  patient text not null check (char_length(btrim(patient)) between 1 and 80),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  visit_time time not null,
  visit_date date,
  companion_id uuid,
  companion_chosen boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'cancelled')),
  expires_at timestamptz not null default (now() + interval '30 minutes'),
  primary key (actor_id, message_id)
);

alter table vmeste_private.telegram_appointment_drafts enable row level security;

create or replace function public.vmeste_telegram_appointment(
  p_telegram_id bigint, p_message_id bigint, p_action text, p_value text default null,
  p_patient text default null, p_title text default null, p_time time default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid;
  actor_family uuid;
  draft vmeste_private.telegram_appointment_drafts%rowtype;
  companion vmeste_private.people%rowtype;
  local_now timestamp := now() at time zone 'Europe/Astrakhan';
  members jsonb;
begin
  select id into actor from vmeste_private.accounts where telegram_id = p_telegram_id for update;
  select family_id into actor_family from vmeste_private.people where account_id = actor;
  if actor_family is null then return jsonb_build_object('status', 'family_required'); end if;

  if p_action = 'prepare' then
    delete from vmeste_private.telegram_appointment_drafts
    where actor_id = actor and expires_at < now() - interval '2 days';
    insert into vmeste_private.telegram_appointment_drafts
      (actor_id, message_id, family_id, patient, title, visit_time)
    values (actor, p_message_id, actor_family, p_patient, p_title, p_time)
    on conflict do nothing;
  end if;

  select * into draft from vmeste_private.telegram_appointment_drafts
  where actor_id = actor and message_id = p_message_id and family_id = actor_family;
  if not found or draft.expires_at <= now() then return jsonb_build_object('status', 'expired'); end if;

  if p_action in ('companion', 'confirm') then
    perform 1 from vmeste_private.families where id = actor_family for update;
  end if;

  if draft.status = 'pending' then
    if p_action = 'cancel' then
      draft.status := 'cancelled';
    elsif p_action = 'date' and draft.visit_date is null then
      if p_value::date + draft.visit_time > local_now then
        draft.visit_date := p_value::date;
      end if;
    elsif p_action = 'companion' and draft.visit_date is not null and not draft.companion_chosen then
      select * into companion from vmeste_private.people where family_id = actor_family and id::text = p_value;
      if found or p_value = 'none' then
        draft.companion_chosen := true;
        draft.companion_id := companion.id;
      end if;
    end if;
  end if;

  if draft.companion_id is not null then
    select * into companion from vmeste_private.people
    where family_id = actor_family and id = draft.companion_id for share;
    if not found and draft.status = 'pending' then
      draft.companion_chosen := false;
      draft.companion_id := null;
    end if;
  end if;

  if p_action = 'confirm' and draft.status = 'pending' and draft.companion_chosen then
    if draft.visit_date + draft.visit_time <= local_now then
      draft.status := 'cancelled';
    else
      insert into vmeste_private.records (family_id, created_by, kind, visibility, details)
      values (actor_family, actor, 'appointments', 'family', jsonb_strip_nulls(jsonb_build_object(
        'person', draft.patient, 'title', draft.title, 'time', left(draft.visit_time::text, 5),
        'date', to_char(draft.visit_date, 'YYYY-MM-DD'), 'color', 'blue', 'status', 'planned', 'place', '',
        'companion', coalesce(companion.name, ''),
        'companionMemberId', case when companion.account_id is not null then companion.id end
      )));
      draft.status := 'confirmed';
    end if;
  end if;

  update vmeste_private.telegram_appointment_drafts
  set visit_date = draft.visit_date, companion_id = draft.companion_id,
      companion_chosen = draft.companion_chosen, status = draft.status
  where actor_id = actor and message_id = p_message_id and status = 'pending';

  if draft.status = 'pending' and draft.visit_date is not null and not draft.companion_chosen then
    select jsonb_agg(jsonb_build_object('id', id, 'name', name) order by name) into members
    from vmeste_private.people where family_id = actor_family;
  end if;

  return jsonb_build_object(
    'status', draft.status, 'person', draft.patient, 'title', draft.title, 'time', left(draft.visit_time::text, 5),
    'date', to_char(draft.visit_date, 'YYYY-MM-DD'), 'companionChosen', draft.companion_chosen,
    'companion', companion.name, 'members', coalesce(members, '[]'::jsonb)
  );
end;
$$;

revoke all on function public.vmeste_telegram_appointment(bigint, bigint, text, text, text, text, time)
from public, anon, authenticated;
grant execute on function public.vmeste_telegram_appointment(bigint, bigint, text, text, text, text, time)
to service_role;
notify pgrst, 'reload schema';

commit;

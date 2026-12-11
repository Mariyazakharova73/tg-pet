begin;

alter table vmeste_private.records add column if not exists task_reminded_at timestamptz;

create or replace function public.vmeste_task_notification(p_session text, p_action text, p_args jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid;
  task_id integer := (p_args ->> 'id')::integer;
  previous_assignee uuid;
  task vmeste_private.records%rowtype;
  snapshot jsonb;
  recipient text;
  notification jsonb;
begin
  if p_action is null or p_action not in ('saveTask', 'remindTask') then
    raise sqlstate 'PT400' using message = 'invalid_command';
  end if;

  select account_id into actor from vmeste_private.sessions
  where token_hash = p_session and expires_at > now();
  if not found then raise sqlstate 'PT401' using message = 'invalid_session'; end if;

  -- Match vmeste_execute's lock order. Only the creator can change the assignee.
  perform 1 from vmeste_private.accounts where id = actor for update;
  if p_action = 'saveTask' then
    select assignee_id into previous_assignee from vmeste_private.records
    where id = task_id and kind = 'tasks' and created_by = actor;

    snapshot := public.vmeste_execute(p_session, p_action, p_args);
    if task_id is null then
      task_id := currval(pg_get_serial_sequence('vmeste_private.records', 'id'));
    end if;
  end if;

  select r.* into task from vmeste_private.records r
  join vmeste_private.people author on author.family_id = r.family_id and author.account_id = actor
  where r.id = task_id and r.kind = 'tasks' and r.created_by = actor and r.visibility = 'family'
    and r.assignee_id <> author.id
  for update of r;

  if p_action = 'remindTask' then
    if not found or task.details ->> 'done' is distinct from 'false' then
      raise sqlstate 'PT403' using message = 'task_reminder_unavailable';
    end if;
    if task.task_reminded_at > clock_timestamp() - interval '30 seconds' then
      raise sqlstate 'PT429' using message = 'task_reminder_recent';
    end if;
    snapshot := vmeste_private.snapshot(actor);
  elsif not found or task.assignee_id is not distinct from previous_assignee then
    return snapshot;
  end if;

  select a.telegram_id::text into recipient from vmeste_private.people p
  join vmeste_private.accounts a on a.id = p.account_id
  where p.family_id = task.family_id and p.id = task.assignee_id;
  if recipient is null then
    return snapshot || jsonb_build_object('notification', jsonb_build_object('unlinked', true));
  end if;

  if p_action = 'remindTask' then
    update vmeste_private.records set task_reminded_at = clock_timestamp() where id = task.id;
  elsif task.task_reminded_at is not null then
    update vmeste_private.records set task_reminded_at = null where id = task.id;
  end if;

  notification := jsonb_build_object(
    'chatId', recipient, 'title', task.details ->> 'title', 'date', task.details ->> 'date'
  );
  return snapshot || jsonb_build_object('notification', notification);
end;
$$;

revoke all on function public.vmeste_task_notification(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.vmeste_task_notification(text, text, jsonb) to service_role;

notify pgrst, 'reload schema';

commit;

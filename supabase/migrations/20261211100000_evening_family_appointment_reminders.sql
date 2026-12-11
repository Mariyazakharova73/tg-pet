begin;

drop function if exists public.vmeste_claim_appointment_reminders();

create function public.vmeste_claim_appointment_reminders()
returns table (chat_id text, appointment_time text, appointment_person text)
language sql
security definer
set search_path = ''
as $$
  with local_clock as (
    select now() at time zone 'Europe/Ulyanovsk' as local_now
  ), candidates as (
    select r.id, r.family_id, (c.local_now + interval '1 day')::date as appointment_date,
      r.details ->> 'time' as visit_time, r.details ->> 'person' as patient
    from vmeste_private.records r
    cross join local_clock c
    where r.kind = 'appointments' and r.details ->> 'status' = 'planned'
      and r.details ->> 'date' = to_char(c.local_now + interval '1 day', 'YYYY-MM-DD')
      and c.local_now::time >= time '21:00' and c.local_now::time < time '21:20'
      and not exists (
        select 1 from vmeste_private.appointment_reminders sent
        where sent.record_id = r.id and sent.appointment_date = (c.local_now + interval '1 day')::date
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
  select a.telegram_id::text, c.visit_time, c.patient
  from candidates c
  join claimed on claimed.record_id = c.id
  join vmeste_private.people p on p.family_id = c.family_id and p.account_id is not null
  join vmeste_private.accounts a on a.id = p.account_id
  where a.telegram_id is not null;
$$;

revoke all on function public.vmeste_claim_appointment_reminders() from public, anon, authenticated;
grant execute on function public.vmeste_claim_appointment_reminders() to service_role;

commit;

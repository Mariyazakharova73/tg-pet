create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('vmeste-appointment-reminders');

select cron.schedule(
  'vmeste-appointment-reminders',
  '* * * * *',
  $job$
    select net.http_post(
      url := rtrim(project.decrypted_secret, '/') || '/api/telegram/reminders',
      headers := jsonb_build_object('Authorization', 'Bearer ' || secret.decrypted_secret),
      timeout_milliseconds := 20000
    )
    from vault.decrypted_secrets project
    cross join vault.decrypted_secrets secret
    where project.name = 'vmeste_app_url'
      and secret.name = 'vmeste_cron_secret'
      and (now() at time zone 'Europe/Ulyanovsk')::time >= time '21:00'
      and (now() at time zone 'Europe/Ulyanovsk')::time < time '21:20';
  $job$
);

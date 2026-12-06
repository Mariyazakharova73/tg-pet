begin;

alter table vmeste_private.telegram_purchase_drafts
  drop constraint telegram_purchase_drafts_title_check,
  alter column title type text[] using array[title];
alter table vmeste_private.telegram_purchase_drafts rename column title to titles;
alter table vmeste_private.telegram_purchase_drafts
  add constraint telegram_purchase_drafts_size check (cardinality(titles) between 1 and 20);

create function public.vmeste_telegram_purchase_batch(
  p_telegram_id bigint, p_message_id bigint, p_action text, p_titles text[] default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid;
  actor_family uuid;
  draft vmeste_private.telegram_purchase_drafts%rowtype;
begin
  select id into actor from vmeste_private.accounts where telegram_id = p_telegram_id for update;
  select family_id into actor_family from vmeste_private.people where account_id = actor;
  if actor_family is null then return jsonb_build_object('status', 'family_required'); end if;

  if p_action = 'prepare' then
    if array_ndims(p_titles) is distinct from 1 or cardinality(p_titles) not between 1 and 20
      or exists (select from unnest(p_titles) as entries(title)
        where title is null or char_length(btrim(title)) not between 1 and 120) then
      raise sqlstate 'PT400' using message = 'invalid_command';
    end if;

    delete from vmeste_private.telegram_purchase_drafts
    where actor_id = actor and expires_at < now() - interval '2 days';
    insert into vmeste_private.telegram_purchase_drafts (actor_id, message_id, family_id, titles)
    values (actor, p_message_id, actor_family, p_titles)
    on conflict do nothing;
  end if;

  select * into draft from vmeste_private.telegram_purchase_drafts
  where actor_id = actor and message_id = p_message_id and family_id = actor_family;
  if not found or draft.expires_at <= now() then
    return jsonb_build_object('status', 'expired');
  end if;

  if draft.status = 'pending' and p_action = 'confirm' then
    insert into vmeste_private.records (family_id, created_by, kind, visibility, details)
    select actor_family, actor, 'items', 'family', jsonb_build_object('title', entry.title, 'meta', '', 'done', false)
    from unnest(draft.titles) with ordinality as entry(title, position)
    order by entry.position desc;
    draft.status := 'confirmed';
  elsif draft.status = 'pending' and p_action = 'cancel' then
    draft.status := 'cancelled';
  end if;

  if p_action in ('confirm', 'cancel') then
    update vmeste_private.telegram_purchase_drafts set status = draft.status
    where actor_id = actor and message_id = p_message_id and status = 'pending';
  end if;
  return jsonb_build_object('status', draft.status, 'titles', draft.titles);
end;
$$;

-- Keep the previous webhook compatible while the new deployment rolls out.
create or replace function public.vmeste_telegram_purchase_draft(
  p_telegram_id bigint, p_message_id bigint, p_action text, p_title text default null
)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select result || jsonb_build_object('title', result -> 'titles' -> 0)
  from public.vmeste_telegram_purchase_batch(p_telegram_id, p_message_id, p_action, array[p_title]) as batch(result);
$$;

revoke all on function public.vmeste_telegram_purchase_batch(bigint, bigint, text, text[]) from public, anon, authenticated;
grant execute on function public.vmeste_telegram_purchase_batch(bigint, bigint, text, text[]) to service_role;

commit;

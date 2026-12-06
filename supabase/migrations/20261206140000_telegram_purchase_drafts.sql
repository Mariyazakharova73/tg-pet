begin;

create table vmeste_private.telegram_purchase_drafts (
  actor_id uuid not null references vmeste_private.accounts on delete cascade,
  message_id bigint not null check (message_id > 0),
  family_id uuid not null references vmeste_private.families,
  title text not null check (char_length(title) between 1 and 120),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'cancelled')),
  expires_at timestamptz not null default (now() + interval '30 minutes'),
  primary key (actor_id, message_id)
);

alter table vmeste_private.telegram_purchase_drafts enable row level security;

create function public.vmeste_telegram_purchase_draft(
  p_telegram_id bigint, p_message_id bigint, p_action text, p_title text default null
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
    delete from vmeste_private.telegram_purchase_drafts
    where actor_id = actor and expires_at < now() - interval '2 days';
    insert into vmeste_private.telegram_purchase_drafts (actor_id, message_id, family_id, title)
    values (actor, p_message_id, actor_family, p_title)
    on conflict do nothing;
  end if;

  select * into draft from vmeste_private.telegram_purchase_drafts
  where actor_id = actor and message_id = p_message_id and family_id = actor_family;
  if not found or draft.expires_at <= now() then
    return jsonb_build_object('status', 'expired');
  end if;

  if draft.status = 'pending' and p_action = 'confirm' then
    insert into vmeste_private.records (family_id, created_by, kind, visibility, details)
    values (actor_family, actor, 'items', 'family', jsonb_build_object('title', draft.title, 'meta', '', 'done', false));
    draft.status := 'confirmed';
  elsif draft.status = 'pending' and p_action = 'cancel' then
    draft.status := 'cancelled';
  end if;

  if p_action in ('confirm', 'cancel') then
    update vmeste_private.telegram_purchase_drafts set status = draft.status
    where actor_id = actor and message_id = p_message_id and status = 'pending';
  end if;
  return jsonb_build_object('status', draft.status, 'title', draft.title);
end;
$$;

revoke all on function public.vmeste_telegram_purchase_draft(bigint, bigint, text, text) from public, anon, authenticated;
grant execute on function public.vmeste_telegram_purchase_draft(bigint, bigint, text, text) to service_role;

commit;

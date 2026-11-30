-- SEI-47: native push. One row per phone that receives Reminders through the
-- Expo Push Service. reminders-daily reads them with the service role; the
-- app registers its token after sign-in and deletes it on sign-out.
-- Architecture: ARCHITECTURE.md → Push.

create table public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- One phone, one row: a token that moves to another account moves its row
  -- (register_push_token below).
  token text not null unique
    check (token ~ '^Expo(nent)?PushToken\[[^]]+\]$'),
  platform text not null check (platform in ('ios', 'android')),
  -- The phone's name as the person set it (expo-device), for support only.
  device_name text check (char_length(device_name) <= 120),
  -- The Expo push ticket of the last send, until reminders-daily reads its
  -- receipt (DeviceNotRegistered deletes the row).
  receipt_id text,
  created_at timestamptz not null default now(),
  -- Bumped on every registration (each launch while signed in with push on).
  updated_at timestamptz not null default now()
);

create index push_tokens_user_idx on public.push_tokens (user_id);
create index push_tokens_receipt_idx on public.push_tokens (receipt_id) where receipt_id is not null;

create trigger push_tokens_set_updated_at
  before update on public.push_tokens
  for each row execute function public.set_updated_at();

alter table public.push_tokens enable row level security;

revoke all on table public.push_tokens from anon, authenticated;
grant select, delete on table public.push_tokens to authenticated;
grant insert (token, platform, device_name) on table public.push_tokens to authenticated;
grant update (platform, device_name) on table public.push_tokens to authenticated;

-- The owner sees, registers, edits and deletes their own phones only.
create policy push_tokens_select_own on public.push_tokens
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy push_tokens_insert_own on public.push_tokens
  for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy push_tokens_update_own on public.push_tokens
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy push_tokens_delete_own on public.push_tokens
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Registers this phone's token for the caller. A phone signed into another
-- account before (signed out without reaching the server) keeps one token,
-- so the row moves to the caller instead of failing on RLS: whoever holds a
-- phone's token is the one signed in on it now.
create or replace function public.register_push_token(
  p_token text,
  p_platform text,
  p_device_name text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  insert into public.push_tokens (user_id, token, platform, device_name)
  values (uid, p_token, p_platform, left(p_device_name, 120))
  on conflict (token) do update
    set user_id = excluded.user_id,
        platform = excluded.platform,
        device_name = excluded.device_name,
        receipt_id = null,
        updated_at = now();
end;
$$;

revoke execute on function public.register_push_token(text, text, text) from public, anon;
grant execute on function public.register_push_token(text, text, text) to authenticated;

-- Expo keeps a send's receipt for a day and has it ready within minutes, so
-- reminders-daily reads the receipts of the 14:00 send half an hour later
-- (body {"receipts": true}). Same Vault secrets as invoke_reminders_daily.
create or replace function public.invoke_push_receipts()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  project_url text;
  cron_secret text;
begin
  select decrypted_secret into project_url
  from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into cron_secret
  from vault.decrypted_secrets where name = 'cron_secret';
  if project_url is null or cron_secret is null then
    return;
  end if;
  perform net.http_post(
    url := project_url || '/functions/v1/reminders-daily',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', cron_secret
    ),
    body := '{"receipts": true}'::jsonb,
    timeout_milliseconds := 60000
  );
end;
$$;

revoke execute on function public.invoke_push_receipts() from public, anon, authenticated;

select cron.schedule(
  'push-receipts',
  '30 14 * * *',
  $$select public.invoke_push_receipts()$$
);

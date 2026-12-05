-- Web push notifications. Each device a poet turns notifications on for is a
-- subscription. When a notification row is created, the database asks the app
-- (POST /api/push) to deliver it; the app holds the VAPID keys.

create extension if not exists pg_net;

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
create policy "own push subscriptions" on public.push_subscriptions for select using (user_id = auth.uid());
create policy "add push subscription" on public.push_subscriptions for insert with check (user_id = auth.uid());
create policy "remove push subscription" on public.push_subscriptions for delete using (user_id = auth.uid());

-- Where to send push requests, and the shared secret. Kept out of the API.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table private.settings (key text primary key, value text not null);

-- Only the service role (the setup script) may change it.
create or replace function public.set_push_config(p_url text, p_secret text)
returns void language plpgsql security definer set search_path = public, private as $$
begin
  insert into private.settings (key, value) values ('push_url', p_url), ('push_secret', p_secret)
  on conflict (key) do update set value = excluded.value;
end $$;
revoke execute on function public.set_push_config(text, text) from public, anon, authenticated;
grant execute on function public.set_push_config(text, text) to service_role;

create or replace function public.push_notification()
returns trigger language plpgsql security definer set search_path = public, private as $$
declare
  v_url text := (select value from private.settings where key = 'push_url');
  v_secret text := (select value from private.settings where key = 'push_secret');
begin
  if v_url is null or v_secret is null then return new; end if;
  -- Only bother if the person has a device subscribed.
  if not exists (select 1 from public.push_subscriptions where user_id = new.user_id) then return new; end if;
  perform net.http_post(
    url := v_url,
    body := jsonb_build_object('notification_id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
    timeout_milliseconds := 5000
  );
  return new;
end $$;

create trigger notifications_push after insert on public.notifications
  for each row execute function public.push_notification();

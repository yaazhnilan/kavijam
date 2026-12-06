-- Scale groundwork: stored counts instead of counting on every view, an
-- unread counter per person, and a queue that sends push notifications in
-- batches instead of one web request per notification.

-- ---------------------------------------------------------------------------
-- Like and comment counts on each poem
-- ---------------------------------------------------------------------------
alter table public.jams
  add column like_count int not null default 0,
  add column comment_count int not null default 0;

update public.jams j set
  like_count = (select count(*) from public.likes l where l.jam_id = j.id),
  comment_count = (select count(*) from public.comments c where c.jam_id = j.id);

create or replace function public.count_likes()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.jams set like_count = like_count + 1 where id = new.jam_id;
  else
    update public.jams set like_count = greatest(0, like_count - 1) where id = old.jam_id;
  end if;
  return null;
end $$;

create trigger likes_count after insert or delete on public.likes
  for each row execute function public.count_likes();

create or replace function public.count_comments()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.jams set comment_count = comment_count + 1 where id = new.jam_id;
  else
    update public.jams set comment_count = greatest(0, comment_count - 1) where id = old.jam_id;
  end if;
  return null;
end $$;

create trigger comments_count after insert or delete on public.comments
  for each row execute function public.count_comments();

-- People have no update rights on jams, so only these triggers change the counts.

-- ---------------------------------------------------------------------------
-- Unread notifications per person (chat messages are counted separately)
-- ---------------------------------------------------------------------------
alter table public.profiles add column unread_notifications int not null default 0;

update public.profiles p set unread_notifications = (
  select count(*) from public.notifications n
  where n.user_id = p.id and n.read_at is null and n.type <> 'message'
);

create or replace function public.count_unread()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  was_unread boolean := tg_op <> 'INSERT' and old.read_at is null and old.type <> 'message';
  is_unread boolean := tg_op <> 'DELETE' and new.read_at is null and new.type <> 'message';
  delta int := (case when is_unread then 1 else 0 end) - (case when was_unread then 1 else 0 end);
begin
  if delta <> 0 then
    update public.profiles set unread_notifications = greatest(0, unread_notifications + delta)
    where id = coalesce(new.user_id, old.user_id);
  end if;
  return null;
end $$;

create trigger notifications_unread after insert or update of read_at or delete on public.notifications
  for each row execute function public.count_unread();

-- Only the trigger above may change the counter.
create or replace function public.protect_profile_columns()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  new.created_at := old.created_at;
  new.is_bot := old.is_bot;
  new.unread_notifications := old.unread_notifications;
  if not public.is_admin() then
    new.is_admin := old.is_admin;
    new.suspended_at := old.suspended_at;
  end if;
  if old.onboarded_at is not null then
    new.onboarded_at := old.onboarded_at;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Feed: the newest finished poem, for the cheap "anything new?" check
-- ---------------------------------------------------------------------------
create index if not exists jams_finished_idx on public.jams (finished_at desc) where status = 'finished';

create or replace function public.latest_finished_at()
returns timestamptz language sql stable as $$
  select max(finished_at) from public.jams where status = 'finished';
$$;

-- ---------------------------------------------------------------------------
-- Push queue: notifications wait here and go out in batches every few seconds
-- ---------------------------------------------------------------------------
create extension if not exists pg_cron;

create table private.push_queue (
  notification_id uuid primary key references public.notifications (id) on delete cascade,
  queued_at timestamptz not null default now()
);

create or replace function public.push_notification()
returns trigger language plpgsql security definer set search_path = public, private as $$
begin
  -- Only queue it if the person has a device subscribed.
  if exists (select 1 from public.push_subscriptions where user_id = new.user_id) then
    insert into private.push_queue (notification_id) values (new.id) on conflict do nothing;
  end if;
  return new;
end $$;

-- Hand out the next batch to the sender. Rows are removed as they are claimed,
-- and SKIP LOCKED lets several senders work side by side without overlap.
create or replace function public.claim_push_batch(p_limit int default 500)
returns setof uuid language sql security definer set search_path = public, private as $$
  delete from private.push_queue
  where notification_id in (
    select notification_id from private.push_queue
    order by queued_at
    limit greatest(1, least(p_limit, 1000))
    for update skip locked
  )
  returning notification_id;
$$;
revoke execute on function public.claim_push_batch(int) from public, anon, authenticated;
grant execute on function public.claim_push_batch(int) to service_role;

-- Wake the sender once if anything is waiting.
create or replace function private.flush_push_queue()
returns void language plpgsql security definer set search_path = public, private as $$
declare
  v_url text := (select value from private.settings where key = 'push_url');
  v_secret text := (select value from private.settings where key = 'push_secret');
begin
  if v_url is null or v_secret is null then return; end if;
  if not exists (select 1 from private.push_queue) then return; end if;
  perform net.http_post(
    url := v_url,
    body := jsonb_build_object('batch', true),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
    timeout_milliseconds := 20000
  );
end $$;

select cron.schedule('kavijam-push-queue', '5 seconds', 'select private.flush_push_queue()');

-- ---------------------------------------------------------------------------
-- Live updates by broadcast. Instead of every open screen watching database
-- changes (which the server checks one listener at a time), the database
-- sends a small signal to the one topic that cares. Signals carry only ids;
-- screens then read the row through the normal access rules.
-- ---------------------------------------------------------------------------
create or replace function public.signal_notification()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform realtime.send('{}'::jsonb, 'notify', 'user:' || new.user_id, false);
  return null;
end $$;
create trigger notifications_signal after insert on public.notifications
  for each row execute function public.signal_notification();

create or replace function public.signal_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  m record;
begin
  perform realtime.send(jsonb_build_object('id', new.id), 'message', 'chat:' || new.conversation_id, false);
  for m in select user_id from public.conversation_members where conversation_id = new.conversation_id and user_id <> new.sender_id loop
    perform realtime.send('{}'::jsonb, 'message', 'user:' || m.user_id, false);
  end loop;
  return null;
end $$;
create trigger messages_signal after insert on public.messages
  for each row execute function public.signal_message();

create or replace function public.signal_line()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform realtime.send(jsonb_build_object('position', new.position), 'line', 'lines:' || new.jam_id, false);
  return null;
end $$;
create trigger lines_signal after insert on public.lines
  for each row execute function public.signal_line();

create or replace function public.signal_comment()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform realtime.send(jsonb_build_object('id', new.id), 'insert', 'comments:' || new.jam_id, false);
  else
    perform realtime.send(jsonb_build_object('id', old.id), 'delete', 'comments:' || old.jam_id, false);
  end if;
  return null;
end $$;
create trigger comments_signal after insert or delete on public.comments
  for each row execute function public.signal_comment();

-- Nothing listens to database changes any more.
alter publication supabase_realtime drop table public.jams, public.messages, public.notifications, public.lines, public.comments;

-- Kavijam v1 schema: profiles, jams, lines, follows, blocks, direct messages,
-- notifications, reports. All writes that need rules go through security
-- definer functions; tables are protected by row-level security.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  pen_name text not null,
  display_name text check (char_length(display_name) <= 50),
  avatar_url text,
  cover_url text,
  bio text check (char_length(bio) <= 160),
  languages text[] not null default '{}',
  favourite_forms text[] not null default '{}',
  city text check (char_length(city) <= 60),
  link_url text check (link_url is null or link_url ~* '^https?://'),
  pinned_jam_ids uuid[] not null default '{}' check (cardinality(pinned_jam_ids) <= 3),
  is_private boolean not null default false,
  dm_policy text not null default 'everyone' check (dm_policy in ('everyone', 'following', 'nobody')),
  is_guest boolean not null default true,
  is_admin boolean not null default false,
  onboarded_at timestamptz,
  suspended_at timestamptz,
  created_at timestamptz not null default now(),
  constraint pen_name_format check (pen_name ~ '^[a-z0-9_]{3,20}$')
);
create unique index profiles_pen_name_key on public.profiles (pen_name);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, pen_name, display_name, avatar_url, is_guest)
  values (
    new.id,
    'kavi_' || substr(replace(new.id::text, '-', ''), 1, 8),
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'avatar_url', ''),
    coalesce(new.is_anonymous, false)
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- When a guest links Google, auth.users.is_anonymous turns false.
create or replace function public.handle_user_updated()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.is_anonymous, false) is distinct from coalesce(old.is_anonymous, false) then
    update public.profiles set is_guest = coalesce(new.is_anonymous, false) where id = new.id;
  end if;
  return new;
end $$;

create trigger on_auth_user_updated
  after update on auth.users
  for each row execute function public.handle_user_updated();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.is_active_user()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and suspended_at is null and onboarded_at is not null
  );
$$;

-- Users may edit their own profile, but not the protected columns.
-- Runs as the caller (not security definer) so current_user tells us who is editing.
create or replace function public.protect_profile_columns()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  new.is_guest := old.is_guest;
  new.created_at := old.created_at;
  if not public.is_admin() then
    new.is_admin := old.is_admin;
    new.suspended_at := old.suspended_at;
  end if;
  if old.onboarded_at is not null then
    new.onboarded_at := old.onboarded_at;
  end if;
  return new;
end $$;

create trigger protect_profile_columns
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- ---------------------------------------------------------------------------
-- Blocks
-- ---------------------------------------------------------------------------
create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create or replace function public.is_blocked_between(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;

-- ---------------------------------------------------------------------------
-- Follows
-- ---------------------------------------------------------------------------
create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'accepted' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index follows_followee_idx on public.follows (followee_id, status);

create or replace function public.is_following(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.follows
    where follower_id = a and followee_id = b and status = 'accepted'
  );
$$;

-- Can the current user see the private parts (poems, lists) of a profile?
create or replace function public.can_view_profile(target uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select
    target = auth.uid()
    or public.is_admin()
    or (
      not public.is_blocked_between(auth.uid(), target)
      and (
        not coalesce((select is_private from public.profiles where id = target), false)
        or public.is_following(auth.uid(), target)
      )
    );
$$;

-- ---------------------------------------------------------------------------
-- Jams and lines
-- ---------------------------------------------------------------------------
create table public.jams (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references public.profiles (id) on delete set null,
  form text not null check (form in ('haiku', 'tanka', 'kural', 'free')),
  language text not null default 'en' check (language in ('en', 'ta', 'mixed')),
  title text check (char_length(title) <= 80),
  prompt text check (char_length(prompt) <= 140),
  line_count int not null check (line_count between 2 and 12),
  status text not null default 'open' check (status in ('open', 'finished')),
  invite_code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 6)),
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index jams_feed_idx on public.jams (status, finished_at desc);
create index jams_open_idx on public.jams (status, created_at desc);

create table public.jam_members (
  jam_id uuid not null references public.jams (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (jam_id, user_id)
);
create index jam_members_user_idx on public.jam_members (user_id);

create table public.lines (
  id uuid primary key default gen_random_uuid(),
  jam_id uuid not null references public.jams (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  position int not null check (position >= 1),
  body text not null check (char_length(btrim(body)) between 1 and 200),
  created_at timestamptz not null default now(),
  unique (jam_id, position)
);

create table public.likes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  jam_id uuid not null references public.jams (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, jam_id)
);
create index likes_jam_idx on public.likes (jam_id);

create table public.saves (
  user_id uuid not null references public.profiles (id) on delete cascade,
  jam_id uuid not null references public.jams (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, jam_id)
);

create or replace function public.form_line_count(p_form text, p_requested int)
returns int language sql immutable as $$
  select case p_form
    when 'haiku' then 3
    when 'tanka' then 5
    when 'kural' then 2
    else greatest(2, least(12, coalesce(p_requested, 4)))
  end;
$$;

create or replace function public.create_jam(
  p_form text, p_language text, p_title text, p_prompt text, p_line_count int, p_first_line text
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_jam uuid;
begin
  if not public.is_active_user() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.jams (created_by, form, language, title, prompt, line_count)
  values (auth.uid(), p_form, p_language, nullif(btrim(p_title), ''), nullif(btrim(p_prompt), ''),
          public.form_line_count(p_form, p_line_count))
  returning id into v_jam;
  insert into public.jam_members (jam_id, user_id) values (v_jam, auth.uid());
  if nullif(btrim(p_first_line), '') is not null then
    insert into public.lines (jam_id, author_id, position, body) values (v_jam, auth.uid(), 1, btrim(p_first_line));
  end if;
  return v_jam;
end $$;

create or replace function public.join_jam(p_jam uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_jam public.jams;
  v_members int;
begin
  if not public.is_active_user() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_jam from public.jams where id = p_jam for update;
  if not found then raise exception 'jam not found'; end if;
  if v_jam.status <> 'open' then raise exception 'this jam is already finished'; end if;
  if exists (select 1 from public.jam_members where jam_id = p_jam and user_id = auth.uid()) then
    return;
  end if;
  if v_jam.created_by is not null and public.is_blocked_between(auth.uid(), v_jam.created_by) then
    raise exception 'you cannot join this jam';
  end if;
  select count(*) into v_members from public.jam_members where jam_id = p_jam;
  if v_members >= v_jam.line_count then raise exception 'this jam is full'; end if;
  insert into public.jam_members (jam_id, user_id) values (p_jam, auth.uid());
end $$;

create or replace function public.join_jam_by_code(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  select id into v_id from public.jams where invite_code = upper(btrim(p_code));
  if v_id is null then raise exception 'no jam with that code'; end if;
  perform public.join_jam(v_id);
  return v_id;
end $$;

-- Add the next line. A poet cannot write two lines in a row.
create or replace function public.add_line(p_jam uuid, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_jam public.jams;
  v_count int;
  v_last uuid;
begin
  if not public.is_active_user() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_jam from public.jams where id = p_jam for update;
  if not found then raise exception 'jam not found'; end if;
  if v_jam.status <> 'open' then raise exception 'this jam is already finished'; end if;
  if not exists (select 1 from public.jam_members where jam_id = p_jam and user_id = auth.uid()) then
    raise exception 'join the jam before writing';
  end if;
  select count(*) into v_count from public.lines where jam_id = p_jam;
  select author_id into v_last from public.lines where jam_id = p_jam order by position desc limit 1;
  if v_last = auth.uid() then
    raise exception 'wait for someone else to add the next line';
  end if;
  insert into public.lines (jam_id, author_id, position, body)
  values (p_jam, auth.uid(), v_count + 1, btrim(p_body));
  if v_count + 1 >= v_jam.line_count then
    update public.jams set status = 'finished', finished_at = now() where id = p_jam;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Direct messages
-- ---------------------------------------------------------------------------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'accepted' check (status in ('accepted', 'request')),
  muted boolean not null default false,
  last_read_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index conversation_members_user_idx on public.conversation_members (user_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid references public.profiles (id) on delete set null,
  body text not null default '' check (char_length(body) <= 2000),
  shared_jam_id uuid references public.jams (id) on delete set null,
  created_at timestamptz not null default now(),
  check (char_length(btrim(body)) > 0 or shared_jam_id is not null)
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);

create or replace function public.is_conversation_member(p_conversation uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.conversation_members
    where conversation_id = p_conversation and user_id = auth.uid()
  );
$$;

create or replace function public.conversation_other_member(p_conversation uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select user_id from public.conversation_members
  where conversation_id = p_conversation and user_id <> auth.uid()
  limit 1;
$$;

-- Open (or reuse) a one-to-one chat. Respects blocks and the other person's DM setting.
create or replace function public.start_conversation(p_target uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
  v_policy text;
  v_conv uuid;
begin
  if not public.is_active_user() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if coalesce((select is_guest from public.profiles where id = v_me), true) then
    raise exception 'sign in with Google to send messages';
  end if;
  if p_target = v_me then raise exception 'you cannot message yourself'; end if;
  if public.is_blocked_between(v_me, p_target) then raise exception 'you cannot message this person'; end if;

  select c.conversation_id into v_conv
  from public.conversation_members c
  join public.conversation_members o on o.conversation_id = c.conversation_id and o.user_id = p_target
  where c.user_id = v_me
  limit 1;
  if v_conv is not null then return v_conv; end if;

  select dm_policy into v_policy from public.profiles where id = p_target;
  if v_policy is null then raise exception 'user not found'; end if;
  if v_policy = 'nobody' then raise exception 'this person does not accept messages'; end if;
  if v_policy = 'following' and not public.is_following(p_target, v_me) then
    raise exception 'this person only accepts messages from people they follow';
  end if;

  insert into public.conversations default values returning id into v_conv;
  insert into public.conversation_members (conversation_id, user_id, status) values
    (v_conv, v_me, 'accepted'),
    (v_conv, p_target, case when public.is_following(p_target, v_me) then 'accepted' else 'request' end);
  return v_conv;
end $$;

create or replace function public.can_send_message(p_conversation uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_active_user()
    and exists (
      select 1 from public.conversation_members
      where conversation_id = p_conversation and user_id = auth.uid() and status = 'accepted'
    )
    and not exists (
      select 1 from public.conversation_members o
      where o.conversation_id = p_conversation and o.user_id <> auth.uid()
        and public.is_blocked_between(auth.uid(), o.user_id)
    );
$$;

create or replace function public.decline_conversation(p_conversation uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1 from public.conversation_members
    where conversation_id = p_conversation and user_id = auth.uid() and status = 'request'
  ) then
    raise exception 'nothing to decline';
  end if;
  delete from public.conversations where id = p_conversation;
end $$;

create or replace function public.touch_conversation()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  update public.conversation_members set last_read_at = new.created_at
  where conversation_id = new.conversation_id and user_id = new.sender_id;
  return new;
end $$;

create trigger touch_conversation
  after insert on public.messages
  for each row execute function public.touch_conversation();

-- ---------------------------------------------------------------------------
-- Follow helpers
-- ---------------------------------------------------------------------------
create or replace function public.follow_user(p_target uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_status text;
begin
  if not public.is_active_user() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if coalesce((select is_guest from public.profiles where id = auth.uid()), true) then
    raise exception 'sign in with Google to follow poets';
  end if;
  if p_target = auth.uid() then raise exception 'you cannot follow yourself'; end if;
  if public.is_blocked_between(auth.uid(), p_target) then raise exception 'you cannot follow this person'; end if;
  select case when is_private then 'pending' else 'accepted' end into v_status
  from public.profiles where id = p_target;
  if v_status is null then raise exception 'user not found'; end if;
  insert into public.follows (follower_id, followee_id, status) values (auth.uid(), p_target, v_status)
  on conflict (follower_id, followee_id) do nothing;
  return (select status from public.follows where follower_id = auth.uid() and followee_id = p_target);
end $$;

-- When someone is blocked, remove follows in both directions.
create or replace function public.handle_block()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.follows
  where (follower_id = new.blocker_id and followee_id = new.blocked_id)
     or (follower_id = new.blocked_id and followee_id = new.blocker_id);
  return new;
end $$;

create trigger handle_block
  after insert on public.blocks
  for each row execute function public.handle_block();

-- Making an account public accepts any pending follow requests.
create or replace function public.handle_privacy_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.is_private and not new.is_private then
    update public.follows set status = 'accepted' where followee_id = new.id and status = 'pending';
  end if;
  return new;
end $$;

create trigger handle_privacy_change
  after update of is_private on public.profiles
  for each row execute function public.handle_privacy_change();

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete cascade,
  type text not null check (type in (
    'follow', 'follow_request', 'follow_accepted', 'message', 'jam_invite', 'jam_finished', 'jam_line'
  )),
  jam_id uuid references public.jams (id) on delete cascade,
  conversation_id uuid references public.conversations (id) on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create or replace function public.notify_follow()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, actor_id, type)
    values (new.followee_id, new.follower_id, case when new.status = 'pending' then 'follow_request' else 'follow' end);
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status = 'accepted' then
    delete from public.notifications
    where user_id = new.followee_id and actor_id = new.follower_id and type = 'follow_request';
    insert into public.notifications (user_id, actor_id, type) values (new.follower_id, new.followee_id, 'follow_accepted');
  end if;
  return new;
end $$;

create trigger notify_follow
  after insert or update on public.follows
  for each row execute function public.notify_follow();

-- One unread "message" notification per conversation, refreshed on each message.
create or replace function public.notify_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  r record;
begin
  for r in
    select user_id from public.conversation_members
    where conversation_id = new.conversation_id and user_id <> new.sender_id and not muted
  loop
    delete from public.notifications
    where user_id = r.user_id and conversation_id = new.conversation_id and type = 'message' and read_at is null;
    insert into public.notifications (user_id, actor_id, type, conversation_id)
    values (r.user_id, new.sender_id, 'message', new.conversation_id);
  end loop;
  return new;
end $$;

create trigger notify_message
  after insert on public.messages
  for each row execute function public.notify_message();

create or replace function public.notify_jam_line()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, actor_id, type, jam_id)
  select m.user_id, new.author_id, 'jam_line', new.jam_id
  from public.jam_members m
  where m.jam_id = new.jam_id and m.user_id is distinct from new.author_id
    and not exists (select 1 from public.jams j where j.id = new.jam_id and j.line_count <= new.position);
  return new;
end $$;

create trigger notify_jam_line
  after insert on public.lines
  for each row execute function public.notify_jam_line();

create or replace function public.notify_jam_finished()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.status = 'open' and new.status = 'finished' then
    insert into public.notifications (user_id, type, jam_id)
    select user_id, 'jam_finished', new.id from public.jam_members where jam_id = new.id;
  end if;
  return new;
end $$;

create trigger notify_jam_finished
  after update of status on public.jams
  for each row execute function public.notify_jam_finished();

create or replace function public.invite_to_jam(p_jam uuid, p_target uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.jam_members where jam_id = p_jam and user_id = auth.uid()) then
    raise exception 'join the jam before inviting';
  end if;
  if not public.is_following(auth.uid(), p_target) and not public.is_following(p_target, auth.uid()) then
    raise exception 'you can invite people you follow or who follow you';
  end if;
  if public.is_blocked_between(auth.uid(), p_target) then raise exception 'you cannot invite this person'; end if;
  insert into public.notifications (user_id, actor_id, type, jam_id) values (p_target, auth.uid(), 'jam_invite', p_jam);
end $$;

-- ---------------------------------------------------------------------------
-- Reports and admin
-- ---------------------------------------------------------------------------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles (id) on delete set null,
  target_type text not null check (target_type in ('user', 'jam', 'line', 'message')),
  target_id uuid not null,
  reason text not null check (char_length(reason) between 1 and 500),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index reports_status_idx on public.reports (status, created_at desc);

create or replace function public.admin_remove_line(p_line uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.lines set body = '[removed by moderator]' where id = p_line;
end $$;

create or replace function public.admin_remove_message(p_message uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.messages set body = '[removed by moderator]', shared_jam_id = null where id = p_message;
end $$;

-- ---------------------------------------------------------------------------
-- Stats, feeds, account
-- ---------------------------------------------------------------------------
create or replace function public.profile_stats(p_user uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'poems', (select count(*) from public.jam_members m join public.jams j on j.id = m.jam_id
              where m.user_id = p_user and j.status = 'finished'),
    'jams', (select count(*) from public.jam_members where user_id = p_user),
    'followers', (select count(*) from public.follows where followee_id = p_user and status = 'accepted'),
    'following', (select count(*) from public.follows where follower_id = p_user and status = 'accepted')
  );
$$;

create or replace function public.following_feed()
returns setof public.jams language sql stable security definer set search_path = public as $$
  select j.* from public.jams j
  where j.status = 'finished'
    and exists (
      select 1 from public.jam_members m
      join public.follows f on f.followee_id = m.user_id and f.follower_id = auth.uid() and f.status = 'accepted'
      where m.jam_id = j.id
    )
  order by j.finished_at desc;
$$;

create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.blocks enable row level security;
alter table public.follows enable row level security;
alter table public.jams enable row level security;
alter table public.jam_members enable row level security;
alter table public.lines enable row level security;
alter table public.likes enable row level security;
alter table public.saves enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.reports enable row level security;

create policy "profiles are public" on public.profiles for select using (true);
create policy "edit own profile" on public.profiles for update
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

create policy "see own blocks" on public.blocks for select using (blocker_id = auth.uid());
create policy "block others" on public.blocks for insert with check (blocker_id = auth.uid());
create policy "unblock" on public.blocks for delete using (blocker_id = auth.uid());

create policy "see accepted follows or own" on public.follows for select
  using (status = 'accepted' or follower_id = auth.uid() or followee_id = auth.uid());
create policy "accept requests" on public.follows for update
  using (followee_id = auth.uid()) with check (followee_id = auth.uid() and status = 'accepted');
create policy "unfollow or remove follower" on public.follows for delete
  using (follower_id = auth.uid() or followee_id = auth.uid());

create policy "jams are public" on public.jams for select using (true);
create policy "jam members are public" on public.jam_members for select using (true);
create policy "leave open jam" on public.jam_members for delete using (
  user_id = auth.uid()
  and exists (select 1 from public.jams j where j.id = jam_id and j.status = 'open')
  and not exists (select 1 from public.lines l where l.jam_id = jam_members.jam_id and l.author_id = auth.uid())
);
create policy "lines are public" on public.lines for select using (true);

create policy "likes are public" on public.likes for select using (true);
create policy "like" on public.likes for insert with check (user_id = auth.uid() and public.is_active_user());
create policy "unlike" on public.likes for delete using (user_id = auth.uid());

create policy "see own saves" on public.saves for select using (user_id = auth.uid());
create policy "save" on public.saves for insert with check (user_id = auth.uid());
create policy "unsave" on public.saves for delete using (user_id = auth.uid());

create policy "members see conversation" on public.conversations for select
  using (public.is_conversation_member(id));
create policy "members see members" on public.conversation_members for select
  using (public.is_conversation_member(conversation_id));
create policy "update own membership" on public.conversation_members for update
  using (user_id = auth.uid()) with check (user_id = auth.uid() and status = 'accepted');
create policy "members read messages" on public.messages for select
  using (public.is_conversation_member(conversation_id) or public.is_admin());
create policy "members send messages" on public.messages for insert
  with check (sender_id = auth.uid() and public.can_send_message(conversation_id));

create policy "own notifications" on public.notifications for select using (user_id = auth.uid());
create policy "mark notifications read" on public.notifications for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "clear notifications" on public.notifications for delete using (user_id = auth.uid());

create policy "file reports" on public.reports for insert
  with check (reporter_id = auth.uid() and public.is_active_user());
create policy "see own reports or admin" on public.reports for select
  using (reporter_id = auth.uid() or public.is_admin());
create policy "admin handles reports" on public.reports for update
  using (public.is_admin()) with check (public.is_admin());

-- Functions that only the signed-in app should call.
revoke execute on function public.delete_my_account() from anon;
revoke execute on function public.admin_remove_line(uuid) from anon;
revoke execute on function public.admin_remove_message(uuid) from anon;

-- ---------------------------------------------------------------------------
-- Realtime for chats and notifications
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.notifications;
alter publication supabase_realtime add table public.lines;

-- ---------------------------------------------------------------------------
-- Storage for avatars and cover images
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-media', 'profile-media', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "profile media is public" on storage.objects for select
  using (bucket_id = 'profile-media');
create policy "upload own profile media" on storage.objects for insert
  with check (bucket_id = 'profile-media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "replace own profile media" on storage.objects for update
  using (bucket_id = 'profile-media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own profile media" on storage.objects for delete
  using (bucket_id = 'profile-media' and (storage.foldername(name))[1] = auth.uid()::text);

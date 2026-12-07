-- Phase 4, rewards: karma, writing streaks, badges, weekly challenges,
-- moods, and circles (private groups with their own jams and chat).
--
-- Busy actions (likes, lines, comments) only add a row to a ledger. A
-- background job adds the points up every 30 seconds and hands out badges,
-- so a tap never waits on a profile update.

-- ---------------------------------------------------------------------------
-- New kinds of notification, with a short detail (such as a badge's id)
-- ---------------------------------------------------------------------------
alter table public.notifications add column detail text check (char_length(detail) <= 60);
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'follow', 'follow_request', 'follow_accepted', 'message', 'jam_invite', 'jam_finished', 'jam_line',
  'comment', 'mention', 'pick', 'badge', 'circle_jam'
));

-- ---------------------------------------------------------------------------
-- Profile counters, kept by the database only
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column karma int not null default 0,
  add column streak_days int not null default 0,
  add column best_streak int not null default 0,
  add column last_write_day date,
  add column time_zone text not null default 'UTC' check (char_length(time_zone) <= 64);

create or replace function public.protect_profile_columns()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  new.created_at := old.created_at;
  new.is_bot := old.is_bot;
  new.unread_notifications := old.unread_notifications;
  new.karma := old.karma;
  new.streak_days := old.streak_days;
  new.best_streak := old.best_streak;
  new.last_write_day := old.last_write_day;
  if not public.is_admin() then
    new.is_admin := old.is_admin;
    new.suspended_at := old.suspended_at;
  end if;
  if old.onboarded_at is not null then
    new.onboarded_at := old.onboarded_at;
  end if;
  if old.pledged_at is not null then
    new.pledged_at := old.pledged_at;
  end if;
  -- An unknown time zone falls back to UTC instead of breaking streaks.
  if new.time_zone is distinct from old.time_zone
     and not exists (select 1 from pg_timezone_names where name = new.time_zone) then
    new.time_zone := 'UTC';
  end if;
  return new;
end $$;

-- Today's date where the poet lives.
create or replace function public.local_day(p_tz text)
returns date language plpgsql stable as $$
begin
  return (now() at time zone coalesce(p_tz, 'UTC'))::date;
exception when others then
  return (now() at time zone 'UTC')::date;
end $$;

-- ---------------------------------------------------------------------------
-- Karma ledger. Each kind act counts once (the unique key stops like/unlike
-- farming); the job below adds unapplied rows to profiles.karma.
-- ---------------------------------------------------------------------------
create table private.karma_ledger (
  id bigserial primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  ref uuid not null,
  points int not null,
  applied boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, kind, ref)
);
create index karma_ledger_pending_idx on private.karma_ledger (id) where not applied;

create or replace function private.give_karma(p_user uuid, p_kind text, p_ref uuid, p_points int)
returns void language sql security definer set search_path = public, private as $$
  insert into private.karma_ledger (user_id, kind, ref, points)
  select p_user, p_kind, p_ref, p_points
  where p_user is not null and not coalesce((select is_bot from public.profiles where id = p_user), true)
  on conflict do nothing;
$$;

-- A line: one point, and the writing streak moves on.
create or replace function public.reward_line()
returns trigger language plpgsql security definer set search_path = public, private as $$
declare
  v_today date;
begin
  if new.author_id is null then return null; end if;
  perform private.give_karma(new.author_id, 'line', new.id, 1);
  select public.local_day(time_zone) into v_today from public.profiles where id = new.author_id;
  update public.profiles set
    streak_days = case
      when last_write_day = v_today then streak_days
      when last_write_day = v_today - 1 then streak_days + 1
      else 1 end,
    best_streak = greatest(best_streak, case
      when last_write_day = v_today then streak_days
      when last_write_day = v_today - 1 then streak_days + 1
      else 1 end),
    last_write_day = v_today
  where id = new.author_id and last_write_day is distinct from v_today;
  return null;
end $$;
create trigger lines_reward after insert on public.lines
  for each row execute function public.reward_line();

-- A finished poem: five points to each poet who wrote in it.
create or replace function public.reward_poem()
returns trigger language plpgsql security definer set search_path = public, private as $$
begin
  if old.status = 'open' and new.status = 'finished' then
    perform private.give_karma(a.author_id, 'poem', new.id, 5)
    from (select distinct author_id from public.lines where jam_id = new.id) a;
  end if;
  return null;
end $$;
create trigger jams_reward after update of status on public.jams
  for each row execute function public.reward_poem();

-- A love: a point for giving it to someone else's poem, and a point to each of its poets.
create or replace function public.reward_like()
returns trigger language plpgsql security definer set search_path = public, private as $$
begin
  if not exists (select 1 from public.jam_members where jam_id = new.jam_id and user_id = new.user_id) then
    perform private.give_karma(new.user_id, 'love_given', new.jam_id, 1);
    perform private.give_karma(a.author_id, 'love_received', md5(new.user_id::text || new.jam_id::text)::uuid, 1)
    from (select distinct author_id from public.lines where jam_id = new.jam_id) a;
  end if;
  return null;
end $$;
create trigger likes_reward after insert on public.likes
  for each row execute function public.reward_like();

-- A comment on someone else's poem: two points, once per poem.
create or replace function public.reward_comment()
returns trigger language plpgsql security definer set search_path = public, private as $$
begin
  if not exists (select 1 from public.jam_members where jam_id = new.jam_id and user_id = new.author_id) then
    perform private.give_karma(new.author_id, 'comment', new.jam_id, 2);
  end if;
  return null;
end $$;
create trigger comments_reward after insert on public.comments
  for each row execute function public.reward_comment();

-- An editors' pick: ten points to each poet.
create or replace function public.reward_pick()
returns trigger language plpgsql security definer set search_path = public, private as $$
begin
  perform private.give_karma(a.author_id, 'picked', new.jam_id, 10)
  from (select distinct author_id from public.lines where jam_id = new.jam_id) a;
  return null;
end $$;
create trigger picks_reward after insert on public.picks
  for each row execute function public.reward_pick();

-- ---------------------------------------------------------------------------
-- Badges
-- ---------------------------------------------------------------------------
create table public.badges (
  user_id uuid not null references public.profiles (id) on delete cascade,
  badge text not null check (badge in (
    'first_line', 'first_poem', 'ten_poems', 'fifty_poems', 'streak_7', 'streak_30',
    'karma_100', 'karma_1000', 'many_tongues', 'challenger', 'challenge_winner', 'picked'
  )),
  earned_at timestamptz not null default now(),
  primary key (user_id, badge)
);
alter table public.badges enable row level security;
create policy "badges are public" on public.badges for select using (true);

-- Gives every badge the poet has now earned, and tells them about new ones.
create or replace function private.check_badges(p_user uuid)
returns void language plpgsql security definer set search_path = public, private as $$
declare
  p public.profiles;
  v_poems int;
  v_langs int;
begin
  select * into p from public.profiles where id = p_user;
  if not found or p.is_bot then return; end if;
  select count(distinct j.id), count(distinct j.language) filter (where j.language <> 'mixed')
    into v_poems, v_langs
  from public.lines l join public.jams j on j.id = l.jam_id
  where l.author_id = p_user and j.status = 'finished';

  with earned(badge) as (
    select b from (values
      ('first_line', exists (select 1 from public.lines where author_id = p_user)),
      ('first_poem', v_poems >= 1),
      ('ten_poems', v_poems >= 10),
      ('fifty_poems', v_poems >= 50),
      ('streak_7', p.best_streak >= 7),
      ('streak_30', p.best_streak >= 30),
      ('karma_100', p.karma >= 100),
      ('karma_1000', p.karma >= 1000),
      ('many_tongues', v_langs >= 3),
      ('challenger', exists (
        select 1 from public.lines l join public.jams j on j.id = l.jam_id
        where l.author_id = p_user and j.status = 'finished' and j.challenge_id is not null)),
      ('challenge_winner', exists (
        select 1 from private.karma_ledger where user_id = p_user and kind = 'challenge_win')),
      ('picked', exists (
        select 1 from private.karma_ledger where user_id = p_user and kind = 'picked'))
    ) as t(b, ok) where ok
  ), added as (
    insert into public.badges (user_id, badge) select p_user, badge from earned
    on conflict do nothing
    returning badge
  )
  insert into public.notifications (user_id, type, detail) select p_user, 'badge', badge from added;
end $$;

-- The background job: add up pending karma in batches, then check badges
-- for those poets. Runs for at most 20 seconds per call.
create or replace function private.process_rewards()
returns int language plpgsql security definer set search_path = public, private as $$
declare
  v_users uuid[];
  v_all uuid[] := '{}';
  v_user uuid;
  v_started timestamptz := clock_timestamp();
begin
  loop
    with picked as (
      select id from private.karma_ledger where not applied order by id limit 20000 for update skip locked
    ), done as (
      update private.karma_ledger k set applied = true from picked where k.id = picked.id
      returning k.user_id, k.points
    ), totals as (
      select user_id, sum(points)::int as pts from done group by user_id
    ), bumped as (
      update public.profiles p set karma = p.karma + t.pts from totals t where p.id = t.user_id
      returning p.id
    )
    select coalesce(array_agg(id), '{}') into v_users from bumped;
    exit when cardinality(v_users) = 0;
    v_all := v_all || v_users;
    exit when clock_timestamp() - v_started > interval '20 seconds';
  end loop;
  foreach v_user in array (select coalesce(array_agg(distinct u), '{}') from unnest(v_all) u) loop
    perform private.check_badges(v_user);
  end loop;
  return cardinality(v_all);
end $$;

select cron.schedule('kavijam-rewards', '30 seconds', 'select private.process_rewards()');

-- ---------------------------------------------------------------------------
-- Weekly challenges: one shared prompt a week (Monday to Sunday, UTC).
-- The poem with the most loves when the week ends wins.
-- ---------------------------------------------------------------------------
create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  week_start date not null unique check (extract(isodow from week_start) = 1),
  title text not null check (char_length(title) between 2 and 60),
  prompt text not null check (char_length(prompt) between 2 and 140),
  winner_jam_id uuid references public.jams (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.challenges enable row level security;
create policy "challenges are public" on public.challenges for select using (true);
create policy "admins set challenges" on public.challenges for insert with check (public.is_admin() and created_by = auth.uid());
create policy "admins edit challenges" on public.challenges for update using (public.is_admin() and winner_jam_id is null);

alter table public.jams add column challenge_id uuid references public.challenges (id) on delete set null;
create index jams_challenge_idx on public.jams (challenge_id, like_count desc) where challenge_id is not null;

create or replace function public.this_week()
returns date language sql stable as $$
  select date_trunc('week', now() at time zone 'UTC')::date;
$$;

-- Makes sure this week has a challenge (from a built-in list if no admin set
-- one), and crowns last week's winner. Safe to run any number of times.
create or replace function private.roll_challenges()
returns void language plpgsql security definer set search_path = public, private as $$
declare
  seeds text[][] := array[
    ['Small hours', 'Something you only notice after midnight'],
    ['Leaving', 'A goodbye that wasn''t said out loud'],
    ['Kitchen', 'A smell from a kitchen you grew up near'],
    ['Weather report', 'Describe a feeling as if it were the weather'],
    ['Strangers', 'Someone you saw once and still think about'],
    ['Hands', 'What your hands remember'],
    ['First light', 'The first five minutes of a morning'],
    ['Lost and found', 'Something you lost that found you again'],
    ['Crossing', 'A bridge, a border or a street'],
    ['Letters', 'A message you never sent'],
    ['Small animals', 'A creature smaller than your palm'],
    ['Home', 'Where home is when you are far from it']
  ];
  v_week date := public.this_week();
  v_n int := (extract(week from v_week)::int % 12) + 1;
  c public.challenges;
  v_winner uuid;
begin
  insert into public.challenges (week_start, title, prompt)
  values (v_week, seeds[v_n][1], seeds[v_n][2])
  on conflict (week_start) do nothing;

  for c in select * from public.challenges where week_start < v_week and winner_jam_id is null loop
    select j.id into v_winner from public.jams j
    where j.challenge_id = c.id and j.status = 'finished' and j.circle_id is null
    order by j.like_count desc, j.finished_at
    limit 1;
    if v_winner is not null then
      update public.challenges set winner_jam_id = v_winner where id = c.id;
      perform private.give_karma(a.author_id, 'challenge_win', c.id, 25)
      from (select distinct author_id from public.lines where jam_id = v_winner) a;
    end if;
  end loop;
end $$;

select cron.schedule('kavijam-challenges', '*/10 * * * *', 'select private.roll_challenges()');

-- The poem's starter enters it in this week's challenge while it is open.
create or replace function public.enter_challenge(p_jam uuid)
returns void language plpgsql security definer set search_path = public, private as $$
declare
  v_jam public.jams;
  v_challenge public.challenges;
begin
  perform private.roll_challenges();
  select * into v_jam from public.jams where id = p_jam;
  if not found or v_jam.created_by is distinct from auth.uid() then
    raise exception 'only the poet who started this jam can enter it';
  end if;
  if v_jam.status <> 'open' then raise exception 'only open jams can enter the challenge'; end if;
  select * into v_challenge from public.challenges where week_start = public.this_week();
  update public.jams set challenge_id = v_challenge.id, prompt = coalesce(prompt, v_challenge.prompt) where id = p_jam;
end $$;

-- ---------------------------------------------------------------------------
-- Moods: readers say how a finished poem felt. The poem's mood is the
-- leading answer, kept on the poem so feeds never count votes.
-- ---------------------------------------------------------------------------
create or replace function public.moods()
returns text[] language sql immutable as $$
  select array['joy', 'calm', 'love', 'longing', 'sorrow', 'wonder'];
$$;

alter table public.jams
  add column mood_counts jsonb not null default '{}',
  add column mood text check (mood is null or mood = any(public.moods()));

create table public.mood_votes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  jam_id uuid not null references public.jams (id) on delete cascade,
  mood text not null check (mood = any(public.moods())),
  created_at timestamptz not null default now(),
  primary key (user_id, jam_id)
);
create index mood_votes_jam_idx on public.mood_votes (jam_id);
alter table public.mood_votes enable row level security;
create policy "see own mood votes" on public.mood_votes for select using (user_id = auth.uid());
create policy "vote a mood" on public.mood_votes for insert with check (
  user_id = auth.uid() and public.is_active_user()
  and exists (select 1 from public.jams j where j.id = jam_id and j.status = 'finished')
);
create policy "change own mood vote" on public.mood_votes for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "remove own mood vote" on public.mood_votes for delete using (user_id = auth.uid());

create or replace function public.count_moods()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_jam uuid := coalesce(new.jam_id, old.jam_id);
  v_counts jsonb;
begin
  select mood_counts into v_counts from public.jams where id = v_jam for update;
  if tg_op in ('UPDATE', 'DELETE') then
    v_counts := jsonb_set(v_counts, array[old.mood], to_jsonb(greatest(0, coalesce((v_counts ->> old.mood)::int, 0) - 1)));
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    v_counts := jsonb_set(v_counts, array[new.mood], to_jsonb(coalesce((v_counts ->> new.mood)::int, 0) + 1));
  end if;
  update public.jams set
    mood_counts = v_counts,
    mood = (
      select m from unnest(public.moods()) with ordinality as t(m, n)
      where coalesce((v_counts ->> m)::int, 0) > 0
      order by (v_counts ->> m)::int desc, n
      limit 1
    )
  where id = v_jam;
  return null;
end $$;
create trigger mood_votes_count after insert or update or delete on public.mood_votes
  for each row execute function public.count_moods();

-- ---------------------------------------------------------------------------
-- Circles: private groups (up to 50 poets) with their own jams and chat.
-- Each circle's chat has its own broadcast topic, so a message only wakes
-- that circle's open screens.
-- ---------------------------------------------------------------------------
create table public.circles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 40),
  about text check (char_length(about) <= 160),
  owner_id uuid references public.profiles (id) on delete set null,
  invite_code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  member_count int not null default 0,
  last_message_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.circle_members (
  circle_id uuid not null references public.circles (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  last_read_at timestamptz not null default now(),
  joined_at timestamptz not null default now(),
  primary key (circle_id, user_id)
);
create index circle_members_user_idx on public.circle_members (user_id);

create table public.circle_messages (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles (id) on delete cascade,
  sender_id uuid references public.profiles (id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index circle_messages_idx on public.circle_messages (circle_id, created_at desc);

create or replace function public.is_circle_member(p_circle uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.circle_members where circle_id = p_circle and user_id = auth.uid());
$$;

alter table public.circles enable row level security;
alter table public.circle_members enable row level security;
alter table public.circle_messages enable row level security;

create policy "members see circle" on public.circles for select using (public.is_circle_member(id));
create policy "owner edits circle" on public.circles for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "members see members" on public.circle_members for select using (public.is_circle_member(circle_id));
create policy "mark circle read" on public.circle_members for update using (user_id = auth.uid()) with check (user_id = auth.uid());
-- Leave a circle, or (owner) remove someone. The owner can't leave their own circle.
create policy "leave or remove" on public.circle_members for delete using (
  (user_id = auth.uid() and role <> 'owner')
  or exists (select 1 from public.circles c where c.id = circle_id and c.owner_id = auth.uid() and user_id <> auth.uid())
);
create policy "members read circle chat" on public.circle_messages for select using (public.is_circle_member(circle_id));
create policy "members write circle chat" on public.circle_messages for insert with check (
  sender_id = auth.uid() and public.is_active_user() and public.is_circle_member(circle_id)
);
create policy "remove own circle message" on public.circle_messages for delete using (
  sender_id = auth.uid() or exists (select 1 from public.circles c where c.id = circle_id and c.owner_id = auth.uid())
);

create trigger circle_messages_rate before insert on public.circle_messages for each row execute function
  public.rate_limit('sender_id', '20', '1 minute', 'You''re sending messages very fast. Wait a minute and try again.');
create trigger circles_rate before insert on public.circles for each row execute function
  public.rate_limit('owner_id', '5', '1 day', 'You''ve started 5 circles today. Try again tomorrow.');

create or replace function public.count_circle_members()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.circles set member_count = member_count + case when tg_op = 'INSERT' then 1 else -1 end
  where id = coalesce(new.circle_id, old.circle_id);
  return null;
end $$;
create trigger circle_members_count after insert or delete on public.circle_members
  for each row execute function public.count_circle_members();

create or replace function public.signal_circle_message()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.circles set last_message_at = new.created_at where id = new.circle_id;
  perform realtime.send(jsonb_build_object('id', new.id), 'message', 'circle:' || new.circle_id, false);
  return null;
end $$;
create trigger circle_messages_signal after insert on public.circle_messages
  for each row execute function public.signal_circle_message();

create or replace function public.create_circle(p_name text, p_about text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  if not public.is_active_user() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.circles (name, about, owner_id) values (btrim(p_name), nullif(btrim(p_about), ''), auth.uid())
  returning id into v_id;
  insert into public.circle_members (circle_id, user_id, role) values (v_id, auth.uid(), 'owner');
  return v_id;
end $$;

create or replace function public.join_circle(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_circle public.circles;
begin
  if not public.is_active_user() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_circle from public.circles where invite_code = upper(btrim(p_code)) for update;
  if not found then raise exception 'no circle with that code'; end if;
  if exists (select 1 from public.circle_members where circle_id = v_circle.id and user_id = auth.uid()) then
    return v_circle.id;
  end if;
  if v_circle.owner_id is not null and public.is_blocked_between(auth.uid(), v_circle.owner_id) then
    raise exception 'you cannot join this circle';
  end if;
  if v_circle.member_count >= 50 then raise exception 'this circle is full (50 poets)'; end if;
  insert into public.circle_members (circle_id, user_id) values (v_circle.id, auth.uid());
  return v_circle.id;
end $$;

-- Circle jams: only the circle's poets can see, join or read them.
alter table public.jams add column circle_id uuid references public.circles (id) on delete cascade;
create index jams_circle_idx on public.jams (circle_id, created_at desc) where circle_id is not null;

create or replace function public.can_see_jam(p_jam uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select circle_id is null or public.is_circle_member(circle_id) from public.jams where id = p_jam), false);
$$;

drop policy "jams are public" on public.jams;
create policy "jams are public unless in a circle" on public.jams for select
  using (circle_id is null or public.is_circle_member(circle_id));
drop policy "lines are public" on public.lines;
create policy "lines follow their poem" on public.lines for select using (public.can_see_jam(jam_id));
drop policy "read comments" on public.comments;
create policy "read comments" on public.comments for select using (
  public.can_see_jam(jam_id) and (auth.uid() is null or not public.is_blocked_between(auth.uid(), author_id))
);

create or replace function public.create_circle_jam(
  p_circle uuid, p_form text, p_language text, p_title text, p_prompt text, p_line_count int, p_first_line text
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_jam uuid;
begin
  if not public.is_circle_member(p_circle) then
    raise exception 'join the circle first';
  end if;
  v_jam := public.create_jam(p_form, p_language, p_title, p_prompt, p_line_count, p_first_line);
  update public.jams set circle_id = p_circle where id = v_jam;
  insert into public.notifications (user_id, actor_id, type, jam_id)
  select user_id, auth.uid(), 'circle_jam', v_jam from public.circle_members
  where circle_id = p_circle and user_id <> auth.uid();
  return v_jam;
end $$;

-- Joining a circle jam needs circle membership.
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
  if v_jam.circle_id is not null and not public.is_circle_member(v_jam.circle_id) then
    raise exception 'jam not found';
  end if;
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

-- Quick match, the public feeds, search, picks and mentions leave circle jams out.
create or replace function public.quick_match(p_form text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
  v_langs text[];
  v_skip uuid[] := '{}';
  v_jam public.jams;
  v_pass int := 1;
  v_try int := 0;
begin
  if not public.is_active_user() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select languages into v_langs from public.profiles where id = v_me;
  if coalesce(cardinality(v_langs), 0) = 0 then v_pass := 2; end if;

  while v_pass <= 2 and v_try < 20 loop
    v_try := v_try + 1;
    select j.* into v_jam
    from public.jams j
    where j.status = 'open'
      and j.circle_id is null
      and j.created_at > now() - interval '30 days'
      and j.id <> all(v_skip)
      and (p_form is null or j.form = p_form)
      and (v_pass = 2 or j.language = any(v_langs || array['mixed']))
      and not exists (select 1 from public.jam_members m where m.jam_id = j.id and m.user_id = v_me)
      and (select count(*) from public.jam_members m where m.jam_id = j.id) < j.line_count
      and (j.created_by is null or not public.is_blocked_between(v_me, j.created_by))
    order by j.created_at
    limit 1
    for update of j skip locked;

    if v_jam.id is null then
      v_pass := v_pass + 1;
      continue;
    end if;
    if v_jam.status = 'open'
       and (select count(*) from public.jam_members m where m.jam_id = v_jam.id) < v_jam.line_count then
      insert into public.jam_members (jam_id, user_id) values (v_jam.id, v_me) on conflict do nothing;
      return v_jam.id;
    end if;
    v_skip := v_skip || v_jam.id;
    v_jam := null;
  end loop;
  return null;
end $$;

create or replace function public.following_feed()
returns setof public.jams language sql stable security definer set search_path = public as $$
  select j.* from public.jams j
  where j.status = 'finished'
    and (j.circle_id is null or public.is_circle_member(j.circle_id))
    and exists (
      select 1 from public.jam_members m
      join public.follows f on f.followee_id = m.user_id and f.follower_id = auth.uid() and f.status = 'accepted'
      where m.jam_id = j.id
    )
  order by j.finished_at desc;
$$;

create or replace function public.search_poems(p_q text, p_language text default null)
returns setof public.jams language sql stable security definer set search_path = public as $$
  select j.* from public.jams j
  where char_length(btrim(coalesce(p_q, ''))) >= 2
    and j.status = 'finished'
    and j.circle_id is null
    and (p_language is null or j.language = p_language)
    and (
      j.title ilike public.like_pattern(p_q)
      or exists (select 1 from public.lines l where l.jam_id = j.id and l.body ilike public.like_pattern(p_q))
    )
  order by j.finished_at desc
  limit 30;
$$;

drop policy "admins pick" on public.picks;
create policy "admins pick" on public.picks for insert with check (
  public.is_admin() and picked_by = auth.uid()
  and exists (select 1 from public.jams j where j.id = jam_id and j.status = 'finished' and j.circle_id is null)
);

create or replace function public.notify_mentions()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_author uuid := new.author_id;
  v_circle uuid := (select circle_id from public.jams where id = new.jam_id);
begin
  if position('@' in new.body) = 0 or v_author is null then
    return null;
  end if;
  insert into public.notifications (user_id, actor_id, type, jam_id)
  select p.id, v_author, 'mention', new.jam_id
  from public.profiles p
  where p.pen_name = any(public.mentioned_pen_names(new.body))
    and p.id <> v_author
    and not public.is_blocked_between(p.id, v_author)
    and (v_circle is null or exists (select 1 from public.circle_members cm where cm.circle_id = v_circle and cm.user_id = p.id));
  return null;
end $$;

-- A poet's moods across their finished poems.
create or replace function public.poet_moods(p_user uuid)
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_object_agg(mood, n), '{}') from (
    select j.mood, count(*) as n
    from public.jams j
    where j.status = 'finished' and j.mood is not null and j.circle_id is null
      and exists (select 1 from public.lines l where l.jam_id = j.id and l.author_id = p_user)
    group by j.mood
  ) s;
$$;

-- This week's challenge exists from the start.
select private.roll_challenges();

create policy "owner deletes circle" on public.circles for delete using (owner_id = auth.uid());

-- Lets the server (and tests) run the rewards job at once. Not for the public.
create or replace function public.run_rewards_now()
returns int language sql security definer set search_path = public, private as $$
  select private.process_rewards();
$$;
revoke execute on function public.run_rewards_now() from public, anon, authenticated;
grant execute on function public.run_rewards_now() to service_role;

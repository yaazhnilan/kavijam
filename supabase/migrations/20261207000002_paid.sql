-- Phase 5, paid extras: Kavijam Plus, prints, the yearly book and tips.
-- Writing and reading stay free. Money moves through Stripe; these tables
-- record what Stripe tells the app (through its signed webhook), and only the
-- server's service role can write them.

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'follow', 'follow_request', 'follow_accepted', 'message', 'jam_invite', 'jam_finished', 'jam_line',
  'comment', 'mention', 'pick', 'badge', 'circle_jam', 'tip', 'order'
));

-- ---------------------------------------------------------------------------
-- Plus
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column plus_until timestamptz,
  add column theme text not null default 'classic' check (theme in ('classic', 'dusk', 'forest', 'rose')),
  add column poem_font text not null default 'classic' check (poem_font in ('classic', 'book', 'plain')),
  add column allow_prints boolean not null default true;

create or replace function public.is_plus(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select plus_until > now() from public.profiles where id = p_user), false);
$$;

create table public.subscriptions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  stripe_customer_id text not null,
  stripe_subscription_id text not null unique,
  status text not null,
  plan text not null check (plan in ('month', 'year')),
  current_period_end timestamptz not null,
  cancel_at_period_end boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.subscriptions enable row level security;
create policy "see own subscription" on public.subscriptions for select using (user_id = auth.uid());

-- Plus lasts while the subscription is active (or in its grace period).
create or replace function public.sync_plus()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set plus_until = case
    when new.status in ('active', 'trialing', 'past_due') then new.current_period_end + interval '3 days'
    else least(coalesce(plus_until, now()), now()) end
  where id = new.user_id;
  return null;
end $$;
create trigger subscriptions_sync after insert or update on public.subscriptions
  for each row execute function public.sync_plus();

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
  new.plus_until := old.plus_until;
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
  if new.time_zone is distinct from old.time_zone
     and not exists (select 1 from pg_timezone_names where name = new.time_zone) then
    new.time_zone := 'UTC';
  end if;
  -- Themes and poem fonts are Plus extras.
  if not coalesce(old.plus_until > now(), false) then
    if new.theme <> old.theme and new.theme <> 'classic' then new.theme := old.theme; end if;
    if new.poem_font <> old.poem_font and new.poem_font <> 'classic' then new.poem_font := old.poem_font; end if;
  end if;
  return new;
end $$;

-- Free poets can start two circles; Plus poets can start as many as they like.
create or replace function public.create_circle(p_name text, p_about text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  if not public.is_active_user() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not public.is_plus(auth.uid())
     and (select count(*) from public.circles where owner_id = auth.uid()) >= 2 then
    raise exception 'You can start 2 circles for free. Kavijam Plus lets you start as many as you like.' using hint = 'plus';
  end if;
  insert into public.circles (name, about, owner_id) values (btrim(p_name), nullif(btrim(p_about), ''), auth.uid())
  returning id into v_id;
  insert into public.circle_members (circle_id, user_id, role) values (v_id, auth.uid(), 'owner');
  return v_id;
end $$;

-- Mood history (a Plus extra): how readers felt about a poet's poems, month by month.
create or replace function public.my_mood_history()
returns table (month date, mood text, n int) language sql stable security definer set search_path = public as $$
  select date_trunc('month', j.finished_at)::date, j.mood, count(*)::int
  from public.jams j
  where j.status = 'finished' and j.mood is not null
    and public.is_plus(auth.uid())
    and exists (select 1 from public.lines l where l.jam_id = j.id and l.author_id = auth.uid())
    and j.finished_at > now() - interval '12 months'
  group by 1, 2
  order by 1, 2;
$$;

-- ---------------------------------------------------------------------------
-- Prints and books
-- ---------------------------------------------------------------------------
-- A poem can be printed only if every poet who wrote in it allows prints.
create or replace function public.can_print(p_jam uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.jams where id = p_jam and status = 'finished' and circle_id is null)
    and not exists (
      select 1 from public.lines l join public.profiles p on p.id = l.author_id
      where l.jam_id = p_jam and not p.allow_prints
    );
$$;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  kind text not null check (kind in ('print', 'book_pdf', 'book_print')),
  product text not null,
  jam_id uuid references public.jams (id) on delete set null,
  book_year int check (book_year between 2020 and 2100),
  amount_cents int not null check (amount_cents > 0),
  currency text not null default 'usd',
  status text not null default 'pending' check (status in ('pending', 'paid', 'in_production', 'shipped', 'cancelled', 'refunded')),
  stripe_session_id text unique,
  shipping jsonb,
  tracking text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status, paid_at) where status in ('paid', 'in_production');
alter table public.orders enable row level security;
create policy "see own orders or admin" on public.orders for select using (user_id = auth.uid() or public.is_admin());
create policy "admins update orders" on public.orders for update using (public.is_admin()) with check (public.is_admin());

create or replace function public.notify_order()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.user_id is not null and new.status is distinct from old.status and new.status in ('paid', 'shipped') then
    insert into public.notifications (user_id, type, jam_id, detail) values (new.user_id, 'order', new.jam_id, new.status);
  end if;
  return null;
end $$;
create trigger orders_notify after update of status on public.orders
  for each row execute function public.notify_order();

-- The yearly book is free with Plus, or bought once per year.
create or replace function public.can_read_book(p_year int)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_plus(auth.uid()) or exists (
    select 1 from public.orders
    where user_id = auth.uid() and kind in ('book_pdf', 'book_print') and book_year = p_year
      and status in ('paid', 'in_production', 'shipped')
  );
$$;

-- ---------------------------------------------------------------------------
-- Tips: readers tip poets through Stripe Connect. Kavijam keeps 10%.
-- ---------------------------------------------------------------------------
create table public.payout_accounts (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  stripe_account_id text not null unique,
  charges_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.payout_accounts enable row level security;
create policy "see own payout account" on public.payout_accounts for select using (user_id = auth.uid());

-- Anyone can ask whether a poet can take tips, without seeing their account.
create or replace function public.accepts_tips(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select charges_enabled from public.payout_accounts where user_id = p_user), false)
    and not coalesce((select is_bot from public.profiles where id = p_user), true);
$$;

create table public.tips (
  id uuid primary key default gen_random_uuid(),
  from_user uuid references public.profiles (id) on delete set null,
  to_user uuid references public.profiles (id) on delete set null,
  jam_id uuid references public.jams (id) on delete set null,
  amount_cents int not null check (amount_cents > 0),
  currency text not null default 'usd',
  note text check (char_length(note) <= 140),
  stripe_session_id text not null unique,
  created_at timestamptz not null default now()
);
create index tips_to_idx on public.tips (to_user, created_at desc);
alter table public.tips enable row level security;
create policy "see tips you sent or got" on public.tips for select using (from_user = auth.uid() or to_user = auth.uid());

create or replace function public.notify_tip()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.to_user is not null then
    insert into public.notifications (user_id, actor_id, type, jam_id, detail)
    values (new.to_user, new.from_user, 'tip', new.jam_id, to_char(new.amount_cents / 100.0, 'FM999990.00') || ' ' || upper(new.currency));
  end if;
  return null;
end $$;
create trigger tips_notify after insert on public.tips
  for each row execute function public.notify_tip();

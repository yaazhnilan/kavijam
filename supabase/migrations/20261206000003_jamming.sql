-- Phase 3, jamming: quick match, photo cards, the community pledge,
-- editors' picks and @mentions.

-- ---------------------------------------------------------------------------
-- New kinds of notification
-- ---------------------------------------------------------------------------
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'follow', 'follow_request', 'follow_accepted', 'message', 'jam_invite', 'jam_finished', 'jam_line',
  'comment', 'mention', 'pick'
));

-- ---------------------------------------------------------------------------
-- Quick match: put someone in an open jam that has a free seat.
-- Each candidate row is locked while it is checked, and SKIP LOCKED makes a
-- second person who taps at the same moment move on to the next jam, so a
-- seat is never handed out twice and nobody waits on anybody else.
-- ---------------------------------------------------------------------------
create index if not exists jams_open_created_idx on public.jams (created_at) where status = 'open';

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
  -- With no languages chosen, go straight to looking anywhere.
  if coalesce(cardinality(v_langs), 0) = 0 then v_pass := 2; end if;

  while v_pass <= 2 and v_try < 20 loop
    v_try := v_try + 1;
    -- First look in the poet's own languages, then anywhere.
    select j.* into v_jam
    from public.jams j
    where j.status = 'open'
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

    -- The row is ours now. Someone may have taken the last seat just before
    -- we locked it, so count again with fresh eyes before sitting down.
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

-- ---------------------------------------------------------------------------
-- Photo cards: one picture behind a poem, chosen by whoever started the jam.
-- Pictures are resized in the browser before upload and served from storage.
-- ---------------------------------------------------------------------------
alter table public.jams add column photo_path text
  check (photo_path is null or photo_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9_-]{1,60}\.(webp|jpg|png)$');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('jam-photos', 'jam-photos', true, 3145728, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "jam photos are public" on storage.objects for select
  using (bucket_id = 'jam-photos');
create policy "upload own jam photos" on storage.objects for insert
  with check (bucket_id = 'jam-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own jam photos" on storage.objects for delete
  using (bucket_id = 'jam-photos' and (storage.foldername(name))[1] = auth.uid()::text);

create or replace function public.set_jam_photo(p_jam uuid, p_path text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_jam public.jams;
begin
  if not public.is_active_user() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_jam from public.jams where id = p_jam;
  if not found then raise exception 'jam not found'; end if;
  if v_jam.created_by is distinct from auth.uid() then
    raise exception 'only the poet who started this jam can change its photo';
  end if;
  if v_jam.status <> 'open' then
    raise exception 'the photo can''t change after the poem is finished';
  end if;
  if p_path is not null and split_part(p_path, '/', 1) <> auth.uid()::text then
    raise exception 'use a photo you uploaded';
  end if;
  update public.jams set photo_path = nullif(btrim(p_path), '') where id = p_jam;
end $$;

-- ---------------------------------------------------------------------------
-- Community pledge, taken once during onboarding
-- ---------------------------------------------------------------------------
alter table public.profiles add column pledged_at timestamptz;
-- People who joined before the pledge agreed to the same rules in the terms.
update public.profiles set pledged_at = onboarded_at where onboarded_at is not null;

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
  if old.pledged_at is not null then
    new.pledged_at := old.pledged_at;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Editors' picks: finished poems the team puts at the top of the feed
-- ---------------------------------------------------------------------------
create table public.picks (
  jam_id uuid primary key references public.jams (id) on delete cascade,
  picked_by uuid references public.profiles (id) on delete set null,
  picked_at timestamptz not null default now()
);
create index picks_recent_idx on public.picks (picked_at desc);
alter table public.picks enable row level security;

create policy "picks are public" on public.picks for select using (true);
create policy "admins pick" on public.picks for insert with check (
  public.is_admin() and picked_by = auth.uid()
  and exists (select 1 from public.jams j where j.id = jam_id and j.status = 'finished')
);
create policy "admins unpick" on public.picks for delete using (public.is_admin());

create or replace function public.notify_pick()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, type, jam_id)
  select user_id, 'pick', new.jam_id from public.jam_members where jam_id = new.jam_id;
  return null;
end $$;
create trigger picks_notify after insert on public.picks
  for each row execute function public.notify_pick();

-- ---------------------------------------------------------------------------
-- @mentions in lines and comments. Up to five people per line or comment are
-- told, unless either side has blocked the other. The notifications go out
-- through the same push queue as everything else.
-- ---------------------------------------------------------------------------
create or replace function public.mentioned_pen_names(p_body text)
returns text[] language sql immutable as $$
  select coalesce(array_agg(distinct lower(m[1])), '{}')
  from (
    select m from regexp_matches(coalesce(p_body, ''), '(?:^|[^A-Za-z0-9_@])@([A-Za-z0-9_]{3,20})', 'g') as m
    limit 5
  ) s;
$$;

create or replace function public.notify_mentions()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_author uuid := new.author_id;
begin
  if position('@' in new.body) = 0 or v_author is null then
    return null;
  end if;
  insert into public.notifications (user_id, actor_id, type, jam_id)
  select p.id, v_author, 'mention', new.jam_id
  from public.profiles p
  where p.pen_name = any(public.mentioned_pen_names(new.body))
    and p.id <> v_author
    and not public.is_blocked_between(p.id, v_author);
  return null;
end $$;

create trigger lines_mentions after insert on public.lines
  for each row execute function public.notify_mentions();
create trigger comments_mentions after insert on public.comments
  for each row execute function public.notify_mentions();

-- Comments on finished poems, search for poets and poems, and rate limits.

create extension if not exists pg_trgm;

-- ---------------------------------------------------------------------------
-- Comments
-- ---------------------------------------------------------------------------
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  jam_id uuid not null references public.jams (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index comments_jam_idx on public.comments (jam_id, created_at);
create index comments_author_idx on public.comments (author_id, created_at desc);

create or replace function public.is_jam_member(p_jam uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.jam_members where jam_id = p_jam and user_id = auth.uid());
$$;

alter table public.comments enable row level security;
-- Everyone sees comments, except from people they've blocked or who blocked them.
create policy "read comments" on public.comments for select
  using (auth.uid() is null or not public.is_blocked_between(auth.uid(), author_id));
-- Active poets comment on finished poems, unless blocked by the poem's starter.
create policy "write comments" on public.comments for insert with check (
  author_id = auth.uid()
  and public.is_active_user()
  and exists (
    select 1 from public.jams j
    where j.id = jam_id and j.status = 'finished'
      and (j.created_by is null or not public.is_blocked_between(auth.uid(), j.created_by))
  )
);
-- The writer, any poet of the poem, or an admin can delete a comment.
create policy "delete comments" on public.comments for delete
  using (author_id = auth.uid() or public.is_jam_member(jam_id) or public.is_admin());

alter publication supabase_realtime add table public.comments;

-- Notify the poem's poets.
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'follow', 'follow_request', 'follow_accepted', 'message', 'jam_invite', 'jam_finished', 'jam_line', 'comment'
));

create or replace function public.notify_comment()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, actor_id, type, jam_id)
  select m.user_id, new.author_id, 'comment', new.jam_id
  from public.jam_members m
  where m.jam_id = new.jam_id
    and m.user_id <> new.author_id
    and not public.is_blocked_between(m.user_id, new.author_id);
  return new;
end $$;
create trigger comments_notify after insert on public.comments
  for each row execute function public.notify_comment();

-- Comments can be reported.
alter table public.reports drop constraint if exists reports_target_type_check;
alter table public.reports add constraint reports_target_type_check
  check (target_type in ('user', 'jam', 'line', 'message', 'comment'));

-- ---------------------------------------------------------------------------
-- Search
-- ---------------------------------------------------------------------------
create index profiles_pen_trgm on public.profiles using gin (pen_name gin_trgm_ops);
create index profiles_display_trgm on public.profiles using gin (display_name gin_trgm_ops);
create index jams_title_trgm on public.jams using gin (title gin_trgm_ops);
create index lines_body_trgm on public.lines using gin (body gin_trgm_ops);

-- Treat the search text literally (no % or _ wildcards from the user).
create or replace function public.like_pattern(p_q text)
returns text language sql immutable as $$
  select '%' || replace(replace(replace(btrim(coalesce(p_q, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%';
$$;

create or replace function public.search_people(p_q text)
returns setof public.profiles language sql stable security definer set search_path = public as $$
  select p.* from public.profiles p
  where char_length(btrim(coalesce(p_q, ''))) >= 2
    and p.onboarded_at is not null
    and p.suspended_at is null
    and p.id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000')
    and not public.is_blocked_between(auth.uid(), p.id)
    and (p.pen_name ilike public.like_pattern(p_q) or p.display_name ilike public.like_pattern(p_q))
  order by (lower(p.pen_name) = lower(btrim(p_q))) desc, (p.pen_name ilike btrim(p_q) || '%') desc, p.pen_name
  limit 30;
$$;

create or replace function public.search_poems(p_q text, p_language text default null)
returns setof public.jams language sql stable security definer set search_path = public as $$
  select j.* from public.jams j
  where char_length(btrim(coalesce(p_q, ''))) >= 2
    and j.status = 'finished'
    and (p_language is null or j.language = p_language)
    and (
      j.title ilike public.like_pattern(p_q)
      or exists (select 1 from public.lines l where l.jam_id = j.id and l.body ilike public.like_pattern(p_q))
    )
  order by j.finished_at desc
  limit 30;
$$;

-- ---------------------------------------------------------------------------
-- Rate limits: stop floods of messages, follows, comments, jams, lines and reports.
-- Bots and the service role are exempt. Arguments: owner column, limit, window, message.
-- ---------------------------------------------------------------------------
create or replace function public.rate_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_count int;
begin
  if v_uid is null or exists (select 1 from public.profiles where id = v_uid and is_bot) then
    return new;
  end if;
  execute format('select count(*) from %I.%I where %I = $1 and created_at > now() - $2::interval',
                 tg_table_schema, tg_table_name, tg_argv[0])
    into v_count using v_uid, tg_argv[2];
  if v_count >= tg_argv[1]::int then
    raise exception '%', tg_argv[3] using errcode = 'P0001', hint = 'rate_limited';
  end if;
  return new;
end $$;

create trigger messages_rate before insert on public.messages for each row execute function
  public.rate_limit('sender_id', '20', '1 minute', 'You''re sending messages very fast. Wait a minute and try again.');
create trigger messages_rate_day before insert on public.messages for each row execute function
  public.rate_limit('sender_id', '1000', '1 day', 'You''ve reached today''s message limit. Try again tomorrow.');
create trigger follows_rate before insert on public.follows for each row execute function
  public.rate_limit('follower_id', '60', '1 hour', 'You''ve followed a lot of people in the last hour. Try again later.');
create trigger comments_rate before insert on public.comments for each row execute function
  public.rate_limit('author_id', '8', '1 minute', 'You''re commenting very fast. Wait a minute and try again.');
create trigger comments_rate_day before insert on public.comments for each row execute function
  public.rate_limit('author_id', '200', '1 day', 'You''ve reached today''s comment limit. Try again tomorrow.');
create trigger jams_rate before insert on public.jams for each row execute function
  public.rate_limit('created_by', '20', '1 day', 'You''ve started 20 jams today. Finish some and try again tomorrow.');
create trigger lines_rate before insert on public.lines for each row execute function
  public.rate_limit('author_id', '30', '10 minutes', 'You''re adding lines very fast. Take a breath and try again in a few minutes.');
create trigger reports_rate before insert on public.reports for each row execute function
  public.rate_limit('reporter_id', '20', '1 day', 'You''ve sent a lot of reports today. Our moderators will get to them.');

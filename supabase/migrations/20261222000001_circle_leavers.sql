-- A poet who leaves or is removed from a circle could no longer see its jams,
-- but still held a seat in them: they could add lines, invite people and get
-- notifications about them. Leaving a circle now also gives up those seats.

create or replace function public.leave_circle_jams()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.jam_members m using public.jams j
  where j.id = m.jam_id and j.circle_id = old.circle_id and j.status = 'open' and m.user_id = old.user_id;
  return null;
end $$;
revoke execute on function public.leave_circle_jams() from public, anon, authenticated;
create trigger circle_members_leave_jams after delete on public.circle_members
  for each row execute function public.leave_circle_jams();

-- People who left before this change. Lines they wrote stay.
delete from public.jam_members m using public.jams j
where j.id = m.jam_id and j.circle_id is not null and j.status = 'open'
  and not exists (select 1 from public.circle_members c where c.circle_id = j.circle_id and c.user_id = m.user_id);

-- Finished circle poems keep their poets, so check the circle before telling them about comments.
create or replace function public.notify_comment()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_circle uuid := (select circle_id from public.jams where id = new.jam_id);
begin
  insert into public.notifications (user_id, actor_id, type, jam_id)
  select m.user_id, new.author_id, 'comment', new.jam_id
  from public.jam_members m
  where m.jam_id = new.jam_id
    and m.user_id <> new.author_id
    and not public.is_blocked_between(m.user_id, new.author_id)
    and (v_circle is null or exists (select 1 from public.circle_members c where c.circle_id = v_circle and c.user_id = m.user_id));
  return new;
end $$;

-- The poet who started a circle jam could still change its photo after leaving.
create or replace function public.set_jam_photo(p_jam uuid, p_path text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_jam public.jams;
begin
  if not public.is_active_user() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_jam from public.jams where id = p_jam;
  if not found or not public.can_see_jam(p_jam) then raise exception 'jam not found'; end if;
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

-- A seat alone is not enough to write in a circle jam, in case someone joins it at the moment they leave.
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
  if not found or not public.can_see_jam(p_jam) then raise exception 'jam not found'; end if;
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

-- Finished circle poems keep their poets, so inviting checks the circle for both people.
create or replace function public.invite_to_jam(p_jam uuid, p_target uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_circle uuid := (select circle_id from public.jams where id = p_jam);
begin
  if not public.can_see_jam(p_jam) then raise exception 'jam not found'; end if;
  if not exists (select 1 from public.jam_members where jam_id = p_jam and user_id = auth.uid()) then
    raise exception 'join the jam before inviting';
  end if;
  if not public.is_following(auth.uid(), p_target) and not public.is_following(p_target, auth.uid()) then
    raise exception 'you can invite people you follow or who follow you';
  end if;
  if public.is_blocked_between(auth.uid(), p_target) then raise exception 'you cannot invite this person'; end if;
  if v_circle is not null and not exists (select 1 from public.circle_members c where c.circle_id = v_circle and c.user_id = p_target) then
    raise exception 'this person is not in the circle';
  end if;
  insert into public.notifications (user_id, actor_id, type, jam_id) values (p_target, auth.uid(), 'jam_invite', p_jam);
end $$;

-- The poet who started a circle jam could still enter it in a challenge after leaving.
create or replace function public.enter_challenge(p_jam uuid)
returns void language plpgsql security definer set search_path = public, private as $$
declare
  v_jam public.jams;
  v_challenge public.challenges;
begin
  perform private.roll_challenges();
  select * into v_jam from public.jams where id = p_jam;
  if not found or not public.can_see_jam(p_jam) then raise exception 'jam not found'; end if;
  if auth.uid() is null or v_jam.created_by is distinct from auth.uid() then
    raise exception 'only the poet who started this jam can enter it';
  end if;
  if v_jam.status <> 'open' then raise exception 'only open jams can enter the challenge'; end if;
  select * into v_challenge from public.challenges where week_start = public.this_week();
  update public.jams set challenge_id = v_challenge.id, prompt = coalesce(prompt, v_challenge.prompt) where id = p_jam;
end $$;

-- Add the first line once the jam belongs to the circle, so an @mention in it only reaches people in the circle.
create or replace function public.create_circle_jam(p_circle uuid, p_form text, p_language text, p_title text, p_prompt text, p_line_count int, p_first_line text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_jam uuid;
begin
  if not public.is_circle_member(p_circle) then
    raise exception 'join the circle first';
  end if;
  v_jam := public.create_jam(p_form, p_language, p_title, p_prompt, p_line_count, null);
  update public.jams set circle_id = p_circle where id = v_jam;
  if nullif(btrim(p_first_line), '') is not null then
    insert into public.lines (jam_id, author_id, position, body) values (v_jam, auth.uid(), 1, btrim(p_first_line));
  end if;
  insert into public.notifications (user_id, actor_id, type, jam_id)
  select user_id, auth.uid(), 'circle_jam', v_jam from public.circle_members
  where circle_id = p_circle and user_id <> auth.uid();
  return v_jam;
end $$;

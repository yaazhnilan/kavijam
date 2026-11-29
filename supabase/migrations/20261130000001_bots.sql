-- Bot poets: accounts run by scripts/bots.ts. They are always labelled as bots
-- in the app, and only the service role (the bot script) can set the flag.
alter table public.profiles add column is_bot boolean not null default false;

create or replace function public.protect_profile_columns()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  new.created_at := old.created_at;
  new.is_bot := old.is_bot;
  if not public.is_admin() then
    new.is_admin := old.is_admin;
    new.suspended_at := old.suspended_at;
  end if;
  if old.onboarded_at is not null then
    new.onboarded_at := old.onboarded_at;
  end if;
  return new;
end $$;

-- Bots never send or receive direct messages.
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
  if p_target = v_me then raise exception 'you cannot message yourself'; end if;
  if public.is_blocked_between(v_me, p_target) then raise exception 'you cannot message this person'; end if;
  if exists (select 1 from public.profiles where id in (v_me, p_target) and is_bot) then
    raise exception 'bots don''t use messages';
  end if;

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

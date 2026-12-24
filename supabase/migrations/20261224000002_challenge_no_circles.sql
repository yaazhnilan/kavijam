-- Circle jams don't take part in the weekly challenge. The app never enters one,
-- but its poet could by calling enter_challenge directly. Now it is refused here.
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
  if v_jam.circle_id is not null then raise exception 'circle jams don''t take part in the challenge'; end if;
  if v_jam.status <> 'open' then raise exception 'only open jams can enter the challenge'; end if;
  select * into v_challenge from public.challenges where week_start = public.this_week();
  update public.jams set challenge_id = v_challenge.id, prompt = coalesce(prompt, v_challenge.prompt) where id = p_jam;
end $$;

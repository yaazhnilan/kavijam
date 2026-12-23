-- A line written without a connection is sent later. `add_line` can't tell
-- which line the poet was looking at, so a late one could land in the wrong
-- place, and a retry could add it twice. This adds a line only at its own place.
create or replace function public.add_line_at(p_jam uuid, p_body text, p_position int)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_next int;
  v_there public.lines;
begin
  if auth.uid() is null then raise exception 'not allowed' using errcode = '42501'; end if;
  -- Locked first, so nobody can add a line between this check and the insert.
  perform 1 from public.jams where id = p_jam for update;
  if not found or not public.can_see_jam(p_jam) then raise exception 'jam not found'; end if;
  select count(*) + 1 into v_next from public.lines where jam_id = p_jam;
  if p_position = v_next then
    perform public.add_line(p_jam, p_body);
    return;
  end if;
  select * into v_there from public.lines where jam_id = p_jam and position = p_position;
  if not found then raise exception 'the poem has changed, look at it again'; end if;
  if v_there.author_id is distinct from auth.uid() then raise exception 'someone else wrote this line first'; end if;
  -- The same words again: the first try arrived, only the answer was lost.
  if v_there.body is distinct from btrim(p_body) then raise exception 'you already wrote this line'; end if;
end $$;
revoke execute on function public.add_line_at(uuid, text, int) from public, anon;
grant execute on function public.add_line_at(uuid, text, int) to authenticated;

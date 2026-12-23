-- The line being typed went out on an open channel, so anyone with a jam's id
-- could read it, circle jams included, or send fake drafts. The channel
-- `typing:<jam id>` is now private: these rules decide who may join and send.

-- The jam a drafts channel belongs to, or null for any other channel.
create or replace function public.drafts_jam()
returns uuid language sql stable set search_path = '' as $$
  select case when realtime.topic() ~ '^typing:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    then substr(realtime.topic(), 8)::uuid end;
$$;
revoke execute on function public.drafts_jam() from public, anon;
grant execute on function public.drafts_jam() to authenticated;

create policy "see drafts of jams you can see" on realtime.messages for select to authenticated
  using (extension in ('broadcast', 'presence') and public.can_see_jam(public.drafts_jam()));

create policy "be seen in jams you can see" on realtime.messages for insert to authenticated
  with check (extension = 'presence' and public.is_active_user() and public.can_see_jam(public.drafts_jam()));

create policy "send drafts to open jams you are in" on realtime.messages for insert to authenticated
  with check (
    extension = 'broadcast'
    and public.is_active_user()
    and public.can_see_jam(public.drafts_jam())
    and public.is_jam_member(public.drafts_jam())
    and exists (select 1 from public.jams j where j.id = public.drafts_jam() and j.status = 'open')
  );

-- Who sits in a circle's jam gave away its id and its poets. It now follows the jam, like lines and comments.
drop policy "jam members are public" on public.jam_members;
create policy "jam members follow their jam" on public.jam_members for select using (public.can_see_jam(jam_id));

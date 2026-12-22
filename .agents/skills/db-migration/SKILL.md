---
name: db-migration
description: How to change Kavijam's database. Use for any new or changed table, column, policy, trigger, database function, storage bucket or scheduled job, and when a rule about who can do what needs enforcing.
---

# Database changes

1. **Add a file**: `supabase/migrations/<yyyymmdd>00000N_<name>.sql`, sorting after the newest one. Start with a comment saying what it does and why. Never edit one that is on the default branch.

2. **Start from the latest definition.** `create or replace` and re-added constraints replace the whole thing, and several have been redefined many times. Find the newest copy first:

   ```bash
   grep -ln "function public.protect_profile_columns" supabase/migrations/* | tail -1
   ```

   The ones that bite:
   - `protect_profile_columns()`: a new `profiles` column that people must not set themselves has to be added here, keeping every existing line.
   - `notifications_type_check`: a new notification type goes here **and** in `Notice["type"]` and `describe()` in `src/lib/notice.ts`.
   - `join_jam`, `quick_match`, `create_circle`, the feed and search functions: keep the circle and block checks.

3. **New table**: `enable row level security` in the same migration, then only the policies people need. Tables that hold payments get a select policy only; the server's service role writes them.

4. **Writes with rules** go through a function:

   ```sql
   create or replace function public.do_thing(p_jam uuid)
   returns void language plpgsql security definer set search_path = public as $$
   begin
     if not public.is_active_user() then
       raise exception 'not allowed' using errcode = '42501';
     end if;
     -- lock the row (for update) before checking a limit or a turn
   end $$;
   revoke execute on function public.do_thing(uuid) from public, anon;
   grant execute on function public.do_thing(uuid) to authenticated;
   ```

   `errorText()` in `src/lib/flash.ts` shows exception messages to people, so write them as plain sentences. Jobs and helpers people shouldn't call are revoked from `authenticated` too.

5. **Keep feeds cheap**: store counts with triggers instead of counting per view, broadcast ids only, and index what you filter or sort by.

6. **Test it** in `tests/db/` using `poet()` from `helpers.ts`. Cover the allowed case and the wrong person being refused.

   ```bash
   npx supabase start && npx supabase db reset && npm test
   ```

   `db reset` wipes local data. Check that the database tests ran and weren't skipped.

7. Update the types in `src/lib/types.ts`, then follow the `rls-review` skill, with a fresh reviewer agent if your tool has them.

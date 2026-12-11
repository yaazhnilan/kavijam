-- Tips are taken out. Plus, prints and the yearly book stay.
drop trigger if exists tips_notify on public.tips;
drop function if exists public.notify_tip();
drop table if exists public.tips;
drop function if exists public.accepts_tips(uuid);
drop table if exists public.payout_accounts;

delete from public.notifications where type = 'tip';
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'follow', 'follow_request', 'follow_accepted', 'message', 'jam_invite', 'jam_finished', 'jam_line',
  'comment', 'mention', 'pick', 'badge', 'circle_jam', 'order'
));

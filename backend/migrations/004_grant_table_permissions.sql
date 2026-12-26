-- Gives logged-in users permission to use the tables.
-- Row Level Security (in schema.sql) still decides which rows each person can see.
-- Already run once in the Supabase SQL Editor on 26 Dec 2026.

grant usage on schema public to anon, authenticated;

grant select on public.profiles to authenticated;
grant update (full_name, domain) on public.profiles to authenticated;
grant select, insert, delete on public.uploads to authenticated;
grant select, insert, update, delete on public.sessions to authenticated;
grant select on public.attendance to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, update, delete on public.task_assignments to authenticated;
grant select on public.leaderboard to authenticated;

grant execute on function public.is_lead() to authenticated;
grant execute on function public.mark_attendance(uuid, text) to authenticated;
grant execute on function public.adjust_stars(uuid, integer) to authenticated;

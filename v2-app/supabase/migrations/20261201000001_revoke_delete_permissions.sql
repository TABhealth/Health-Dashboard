-- Supabase default privileges can grant DELETE to authenticated users.
revoke delete on public.profiles, public.user_settings from authenticated;

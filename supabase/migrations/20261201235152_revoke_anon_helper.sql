-- Supabase default privileges grant EXECUTE on new functions to anon, which
-- revoking from PUBLIC does not remove. The helper must stay off anon.
revoke all on function public.current_staff_daycare_id() from anon;

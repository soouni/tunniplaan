-- Applied in Supabase project vmfenaobchwqmzkvjbaz on 2026-12-01.
-- Keep the event trigger active but disallow API roles from executing its
-- SECURITY DEFINER function via PostgREST RPC.
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable()
  FROM PUBLIC, anon, authenticated;

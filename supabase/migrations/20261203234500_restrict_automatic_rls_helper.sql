-- Supabase-created event-trigger helpers do not need Data API callers.
-- Preserve the automatic RLS event trigger and its owner privileges.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end;
$$;

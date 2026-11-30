-- SEI-47: lock down public.rls_auto_enable(). Supabase created it in the
-- hosted projects (the event-trigger helper that turns RLS on for new
-- tables); no migration here defines it. It is SECURITY DEFINER and anon and
-- authenticated could execute it through the API. An event trigger does not
-- need EXECUTE to fire, so revoking it changes nothing for the trigger.
-- Idempotent, and a no-op where the function does not exist (a fresh
-- project). It is never dropped.

do $$
declare
  fn regprocedure;
  has_search_path boolean;
begin
  for fn, has_search_path in
    select p.oid::regprocedure,
           coalesce(bool_or(c like 'search_path=%'), false)
    from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    left join lateral unnest(p.proconfig) c on true
    where n.nspname = 'public' and p.proname = 'rls_auto_enable'
    group by p.oid
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', fn);
    -- Pinned, so a SECURITY DEFINER body never resolves names through the
    -- caller's search_path. pg_catalog, public keeps whatever the body names
    -- unqualified working. Only the owner may change it: when Supabase owns
    -- the function, the migration says so and goes on (the revoke still
    -- applies).
    if not has_search_path then
      begin
        execute format('alter function %s set search_path = pg_catalog, public', fn);
      exception when insufficient_privilege then
        raise notice 'rls_auto_enable: not its owner, search_path left as it is';
      end;
    end if;
  end loop;
end;
$$;

-- =============================================================
-- Live order updates in the admin panel (Supabase Realtime).
-- New and changed orders are pushed to the admin's browser the
-- moment they happen. RLS still applies to every event: only
-- signed-in admins receive orders, visitors receive nothing.
-- =============================================================

alter publication supabase_realtime add table public.orders;

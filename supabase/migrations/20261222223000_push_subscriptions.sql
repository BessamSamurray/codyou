CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  expiration_time timestamptz,
  p256dh_key text NOT NULL,
  auth_key text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO authenticated;
GRANT ALL ON public.push_subscriptions TO service_role;

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS push_subscriptions_owner_select ON public.push_subscriptions;
DROP POLICY IF EXISTS push_subscriptions_owner_insert ON public.push_subscriptions;
DROP POLICY IF EXISTS push_subscriptions_owner_update ON public.push_subscriptions;
DROP POLICY IF EXISTS push_subscriptions_owner_delete ON public.push_subscriptions;

CREATE POLICY push_subscriptions_owner_select ON public.push_subscriptions
  FOR SELECT TO authenticated
  USING (private.is_store_member(store_id));

CREATE POLICY push_subscriptions_owner_insert ON public.push_subscriptions
  FOR INSERT TO authenticated
  WITH CHECK (private.has_store_role(store_id, ARRAY['owner', 'manager']));

CREATE POLICY push_subscriptions_owner_update ON public.push_subscriptions
  FOR UPDATE TO authenticated
  USING (private.has_store_role(store_id, ARRAY['owner', 'manager']))
  WITH CHECK (private.has_store_role(store_id, ARRAY['owner', 'manager']));

CREATE POLICY push_subscriptions_owner_delete ON public.push_subscriptions
  FOR DELETE TO authenticated
  USING (private.has_store_role(store_id, ARRAY['owner', 'manager']));

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_store ON public.push_subscriptions (store_id);

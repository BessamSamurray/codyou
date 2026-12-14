CREATE TABLE IF NOT EXISTS public.payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  carrier text NOT NULL DEFAULT '',
  amount numeric(12,2) NOT NULL DEFAULT 0,
  paid_at date NOT NULL DEFAULT CURRENT_DATE,
  note text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.payouts TO authenticated;
GRANT ALL ON public.payouts TO service_role;

ALTER TABLE public.payouts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS payouts_member_select ON public.payouts;
DROP POLICY IF EXISTS payouts_manager_insert ON public.payouts;
DROP POLICY IF EXISTS payouts_manager_update ON public.payouts;
DROP POLICY IF EXISTS payouts_manager_delete ON public.payouts;

CREATE POLICY payouts_member_select ON public.payouts
  FOR SELECT TO authenticated
  USING (private.is_store_member(store_id));

CREATE POLICY payouts_manager_insert ON public.payouts
  FOR INSERT TO authenticated
  WITH CHECK (private.has_store_role(store_id, ARRAY['owner', 'manager']));

CREATE POLICY payouts_manager_update ON public.payouts
  FOR UPDATE TO authenticated
  USING (private.has_store_role(store_id, ARRAY['owner', 'manager']))
  WITH CHECK (private.has_store_role(store_id, ARRAY['owner', 'manager']));

CREATE POLICY payouts_manager_delete ON public.payouts
  FOR DELETE TO authenticated
  USING (private.has_store_role(store_id, ARRAY['owner', 'manager']));

CREATE INDEX IF NOT EXISTS idx_payouts_store_paid_at ON public.payouts (store_id, paid_at);

ALTER TABLE public.shipments
  ADD COLUMN IF NOT EXISTS payout_id uuid REFERENCES public.payouts(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_shipments_payout_id ON public.shipments (payout_id);
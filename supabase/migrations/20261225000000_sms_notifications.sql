CREATE TABLE IF NOT EXISTS public.sms_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  phone text NOT NULL,
  status text NOT NULL DEFAULT 'sent',
  provider text NOT NULL DEFAULT 'test',
  message text NOT NULL,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.sms_notifications TO authenticated;
GRANT ALL ON public.sms_notifications TO service_role;

ALTER TABLE public.sms_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sms_notifications_owner_select ON public.sms_notifications;
DROP POLICY IF EXISTS sms_notifications_owner_insert ON public.sms_notifications;
DROP POLICY IF EXISTS sms_notifications_owner_update ON public.sms_notifications;
DROP POLICY IF EXISTS sms_notifications_owner_delete ON public.sms_notifications;

CREATE POLICY sms_notifications_owner_select ON public.sms_notifications
  FOR SELECT TO authenticated
  USING (private.is_store_member(store_id));

CREATE POLICY sms_notifications_owner_insert ON public.sms_notifications
  FOR INSERT TO authenticated
  WITH CHECK (private.has_store_role(store_id, ARRAY['owner', 'manager']));

CREATE POLICY sms_notifications_owner_update ON public.sms_notifications
  FOR UPDATE TO authenticated
  USING (private.has_store_role(store_id, ARRAY['owner', 'manager']))
  WITH CHECK (private.has_store_role(store_id, ARRAY['owner', 'manager']));

CREATE POLICY sms_notifications_owner_delete ON public.sms_notifications
  FOR DELETE TO authenticated
  USING (private.has_store_role(store_id, ARRAY['owner', 'manager']));

CREATE INDEX IF NOT EXISTS idx_sms_notifications_store ON public.sms_notifications (store_id);
CREATE INDEX IF NOT EXISTS idx_sms_notifications_order ON public.sms_notifications (order_id);
CREATE INDEX IF NOT EXISTS idx_sms_notifications_created_at ON public.sms_notifications (created_at DESC);

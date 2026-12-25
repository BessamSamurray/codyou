-- ============================================================
-- Airtable sync badge: latest sync row for the caller's store
--
-- carrier_logs is hidden from broad client reads on purpose. This
-- security-definer helper returns only the newest airtable sync row,
-- and only for callers holding the store owner/manager role that the
-- existing carrier_logs policy already allows.
-- ============================================================

CREATE OR REPLACE FUNCTION public.latest_airtable_sync(p_store_id uuid)
RETURNS TABLE (
  status text,
  message text,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, private
AS $$
  SELECT l.status, l.message, l.created_at
  FROM public.carrier_logs l
  WHERE l.store_id = p_store_id
    AND l.carrier = 'airtable'
    AND l.action = 'sync'
    AND private.has_store_role(p_store_id, ARRAY['owner', 'manager'])
  ORDER BY l.created_at DESC
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.latest_airtable_sync(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.latest_airtable_sync(uuid) TO authenticated, service_role;

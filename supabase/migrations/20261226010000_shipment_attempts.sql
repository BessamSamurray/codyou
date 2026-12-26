-- Add delivery attempt tracking to shipments
ALTER TABLE public.shipments
  ADD COLUMN IF NOT EXISTS attempt_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_attempt_at timestamptz,
  ADD COLUMN IF NOT EXISTS failure_reason text;

CREATE INDEX IF NOT EXISTS idx_shipments_attempt_count ON public.shipments (attempt_count);
BEGIN;

ALTER TABLE public.tiktok_live_orders
  ADD COLUMN IF NOT EXISTS shipping_status text
  NOT NULL DEFAULT 'PENDING'
  CHECK (shipping_status IN ('PENDING', 'CANCELLED', 'DELIVERED'));

COMMIT;

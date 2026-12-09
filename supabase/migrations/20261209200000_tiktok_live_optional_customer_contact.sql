BEGIN;

ALTER TABLE public.tiktok_live_orders
  ADD COLUMN IF NOT EXISTS customer_document text
    NOT NULL DEFAULT ''
    CHECK (length(customer_document) <= 40),
  ADD COLUMN IF NOT EXISTS customer_email text
    NOT NULL DEFAULT ''
    CHECK (length(customer_email) <= 254);

COMMIT;

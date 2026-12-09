BEGIN;
ALTER TABLE public.tiktok_live_orders
  ADD COLUMN IF NOT EXISTS neighborhood text NOT NULL DEFAULT '' CHECK (length(neighborhood) <= 120),
  ADD COLUMN IF NOT EXISTS reference text NOT NULL DEFAULT '' CHECK (length(reference) <= 300);

LOCK TABLE public.tiktok_live_orders IN ACCESS EXCLUSIVE MODE;
DO $$
DECLARE
  next_id bigint;
  seq_next bigint;
BEGIN
  SELECT GREATEST(100, COALESCE(MAX(id), 0) + 1)
    INTO next_id FROM public.tiktok_live_orders;
  SELECT last_value + CASE WHEN is_called THEN 1 ELSE 0 END
    INTO seq_next FROM public.tiktok_live_orders_id_seq;
  EXECUTE format(
    'ALTER TABLE public.tiktok_live_orders ALTER COLUMN id RESTART WITH %s',
    GREATEST(next_id, seq_next)
  );
END $$;
COMMIT;

BEGIN;
CREATE TABLE IF NOT EXISTS public.flex_shipping_prices (
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  position integer NOT NULL CHECK (position > 0),
  zone text NOT NULL CHECK (zone IN ('CABA','ZONA 1','ZONA 2','ZONA 3')),
  locality text NOT NULL,
  amount numeric(11,2) NOT NULL CHECK (amount >= 0 AND amount <= 999999999),
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, position)
);
CREATE TABLE IF NOT EXISTS public.flex_shipping_price_editors (
  workspace_id uuid PRIMARY KEY,
  user_id uuid NOT NULL,
  FOREIGN KEY (workspace_id, user_id)
    REFERENCES public.workspace_members(workspace_id, user_id) ON DELETE CASCADE
);
ALTER TABLE public.flex_shipping_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flex_shipping_price_editors ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.flex_shipping_prices, public.flex_shipping_price_editors FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, UPDATE ON public.flex_shipping_prices TO service_role;
GRANT SELECT ON public.flex_shipping_price_editors TO service_role;

WITH groups(zone, amount, start_position, localities) AS (
  VALUES
  ('CABA', 3300, 1, ARRAY['CAPITAL FEDERAL']),
  ('ZONA 1', 4300, 2, ARRAY['LANÚS','LOMAS DE ZAMORA','AVELLANEDA','MATANZA NORTE','MORÓN','ITUZAINGÓ','HURLINGHAM','3 DE FEBRERO','SAN MARTÍN','VICENTE LÓPEZ','SAN ISIDRO','SAN FERNANDO']),
  ('ZONA 2', 5500, 14, ARRAY['QUILMES','BERAZATEGUI','FLORENCIO VARELA','ALMIRANTE BROWN','ESTEBAN ECHEVERRÍA','EZEIZA','MATANZA SUR','MERLO','MORENO','JOSÉ C. PAZ','SAN MIGUEL','MALVINAS ARGENTINAS','TIGRE']),
  ('ZONA 3', 7500, 27, ARRAY['NORDELTA','LA PLATA','SAN VICENTE','GUERNICA','ALEJANDRO KORN','CAÑUELAS','MARCOS PAZ','GENERAL RODRÍGUEZ','LUJÁN','PILAR','DERQUI','GARÍN','ESCOBAR','ZÁRATE','CAMPANA'])
)
INSERT INTO public.flex_shipping_prices (workspace_id, position, zone, locality, amount)
SELECT w.id, (g.start_position + l.n - 1)::integer, g.zone, l.locality, g.amount
FROM public.workspaces w
CROSS JOIN groups g
CROSS JOIN LATERAL unnest(g.localities) WITH ORDINALITY AS l(locality,n)
WHERE w.slug = 'sael'
ON CONFLICT (workspace_id, position) DO NOTHING;
COMMIT;

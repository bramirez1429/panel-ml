begin;
create table public.tiktok_live_orders (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  customer_name text not null check (length(trim(customer_name)) between 1 and 150),
  phone text not null default '' check (length(phone) <= 40),
  purchase_type text not null check (purchase_type in ('PRENDA','PACK','MIXTO')),
  detail text not null default '' check (length(detail) <= 2000),
  subtotal numeric(11,2) not null check (subtotal between 0 and 999999999),
  shipping_method text not null check (shipping_method in ('PENDING','CABA','GBA1','GBA2','CA_BRANCH','CA_HOME','ANDREANI_BRANCH','ANDREANI_HOME','PICKUP')),
  shipping_amount numeric(11,2) not null check (shipping_amount between 0 and 999999999),
  address text not null default '' check (length(address) <= 300),
  locality text not null default '' check (length(locality) <= 120),
  province text not null default '' check (length(province) <= 120),
  postal_code text not null default '' check (length(postal_code) <= 20),
  payment_status text not null check (payment_status in ('PENDING','PAID','CANCELLED')),
  revision integer not null default 0 check (revision >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (shipping_method not in ('PENDING','PICKUP') or shipping_amount = 0)
);
create index tiktok_live_orders_workspace_id_idx on public.tiktok_live_orders(workspace_id, id desc);
alter table public.tiktok_live_orders enable row level security;
revoke all on public.tiktok_live_orders from public, anon, authenticated;
grant select, insert, update on public.tiktok_live_orders to service_role;
grant usage, select on sequence public.tiktok_live_orders_id_seq to service_role;
commit;

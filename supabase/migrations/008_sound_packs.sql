-- Sound packs (preset/pack tiếng fuzz) sold without an account. The packs are the subfolders of one Drive
-- folder (set in /admin → Đơn pack tiếng); the admin sets each one's price and turns it on for sale.

-- Small key/value settings edited in /admin (the packs' Drive folder: key "packs_root").
create table if not exists public.app_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;

-- One row per pack folder the admin has priced; packs without a row (or without a price) aren't for sale.
create table if not exists public.sound_packs (
  folder_id text primary key,
  price int check (price is null or price > 0),
  description text not null default '',
  active boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.sound_packs enable row level security;

-- A pack order: the buyer gives a phone number (the transfer note is "PACK<id> <phone>"), the admin confirms
-- the money, checks the pack and sends it; the buyer then downloads it from /pack/don/<token>.
create table if not exists public.pack_orders (
  id bigint generated always as identity primary key,
  token text not null unique,
  pack_id text not null,
  pack_name text not null,
  phone text not null,
  user_id uuid references auth.users (id) on delete set null,
  amount int not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'sent', 'cancelled')),
  sent_pack_id text,
  sent_pack_name text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  sent_at timestamptz
);
create index if not exists pack_orders_created_idx on public.pack_orders (created_at desc);
create index if not exists pack_orders_paid_idx on public.pack_orders (paid_at desc);
create index if not exists pack_orders_user_idx on public.pack_orders (user_id);
alter table public.pack_orders enable row level security;

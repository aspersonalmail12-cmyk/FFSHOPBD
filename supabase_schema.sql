-- FF SHOP BD - Supabase Database Schema
-- Run this in Supabase SQL Editor

create table if not exists site_settings (
  id int primary key default 1,
  site_name text default 'FF SHOP BD',
  telegram_channel text default '@asmods_official',
  telegram_owner text default '@as_owner99',
  logo_url text default '',
  banner_url text default '',
  primary_color text default '#ff5e00',
  notice text default 'Welcome to FF SHOP BD! Fast Free Fire Like, Diamond Topup & Guild Glory.',
  updated_at timestamptz default now()
);

insert into site_settings (id, site_name, telegram_channel, telegram_owner)
values (1, 'FF SHOP BD', '@asmods_official', '@as_owner99')
on conflict (id) do nothing;

create table if not exists packages (
  id bigserial primary key,
  name text not null,
  description text default '',
  system_type text not null check (system_type in ('like', 'topup', 'guild')),
  price numeric not null default 0,
  quantity int default 100,
  image_url text default '',
  custom_api_url text default '',
  is_active boolean default true,
  sort_order int default 1,
  created_at timestamptz default now()
);

insert into packages (name, description, system_type, price, quantity, sort_order) values
  ('100 Free Fire Likes', 'Instant automated like delivery via Like API', 'like', 30, 100, 1),
  ('500 Free Fire Likes', 'High-speed daily like package', 'like', 120, 500, 2),
  ('115 Diamonds Topup', 'Fast BD server UID diamond topup', 'topup', 95, 115, 3),
  ('240 Diamonds Topup', 'Fast BD server UID diamond topup', 'topup', 190, 240, 4),
  ('Guild Glory Bot (Weekly)', 'Automated guild glory push package', 'guild', 250, 1000, 5);

create table if not exists api_configs (
  id int primary key default 1,
  like_api_url text default '',
  like_api_key text default '',
  namecheck_api_url text default '',
  topup_api_url text default '',
  guild_api_url text default '',
  nagorikpay_api_key text default '',
  updated_at timestamptz default now()
);

insert into api_configs (id) values (1) on conflict (id) do nothing;

create table if not exists orders (
  id bigserial primary key,
  user_id uuid,
  package_id bigint references packages(id) on delete set null,
  package_name text,
  system_type text,
  target_uid text not null,
  server text default 'BD',
  price numeric default 0,
  payment_method text default 'manual_bkash',
  trx_id text default '',
  note text default '',
  status text default 'pending',
  created_at timestamptz default now()
);

-- Enable Row Level Security (adjust policies for production admin roles)
alter table site_settings enable row level security;
alter table packages enable row level security;
alter table api_configs enable row level security;
alter table orders enable row level security;

create policy "Public read settings" on site_settings for select using (true);
create policy "Auth write settings" on site_settings for all using (auth.role() = 'authenticated');

create policy "Public read packages" on packages for select using (true);
create policy "Auth write packages" on packages for all using (auth.role() = 'authenticated');

create policy "Auth manage api_configs" on api_configs for all using (auth.role() = 'authenticated');

create policy "Public insert orders" on orders for insert with check (true);
create policy "Users read own orders or auth all" on orders for select using (auth.uid() = user_id or auth.role() = 'authenticated');
create policy "Auth update orders" on orders for update using (auth.role() = 'authenticated');

create table public.shops (
  owner_id uuid primary key,
  name text not null check (char_length(name) between 2 and 80),
  description text not null default '',
  payout_method text not null default 'bank',
  payout_account text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.shops to anon;
grant select, insert, update on public.shops to authenticated;
grant all on public.shops to service_role;
alter table public.shops enable row level security;
create policy "own shop insert" on public.shops for insert to authenticated with check (auth.uid() = owner_id);
create policy "own shop update" on public.shops for update to authenticated using (auth.uid() = owner_id);
create policy "own shop read" on public.shops for select to authenticated using (auth.uid() = owner_id);

create view public.shop_names with (security_invoker = false) as select owner_id, name from public.shops;
grant select on public.shop_names to anon, authenticated;

create table public.seller_products (
  id text primary key,
  owner_id uuid not null references public.shops(owner_id) on delete cascade,
  shop_name text not null,
  title text not null check (char_length(title) between 3 and 200),
  category text not null,
  price numeric(10,2) not null check (price > 0 and price < 100000),
  stock integer not null default 0 check (stock >= 0),
  regions text[] not null default '{}',
  image text not null default '',
  created_at timestamptz not null default now()
);
grant select on public.seller_products to anon;
grant select, insert, update, delete on public.seller_products to authenticated;
grant all on public.seller_products to service_role;
alter table public.seller_products enable row level security;
create policy "public read listings" on public.seller_products for select to anon, authenticated using (true);
create policy "own listings insert" on public.seller_products for insert to authenticated with check (auth.uid() = owner_id);
create policy "own listings update" on public.seller_products for update to authenticated using (auth.uid() = owner_id);
create policy "own listings delete" on public.seller_products for delete to authenticated using (auth.uid() = owner_id);

create or replace function public.seller_sales()
returns table (product_id text, units bigint, gross numeric)
language sql stable security definer set search_path = public as $$
  select i->>'productId', sum((i->>'qty')::int)::bigint, sum((i->>'qty')::int * (i->>'price')::numeric)
  from public.orders o, jsonb_array_elements(o.data->'items') i
  where i->>'productId' in (select id from public.seller_products where owner_id = auth.uid())
  group by 1
$$;
revoke execute on function public.seller_sales() from anon, public;
grant execute on function public.seller_sales() to authenticated;

create policy "public read product images" on storage.objects for select using (bucket_id = 'product-images');
create policy "own product image upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (storage.foldername(name))[1] = auth.uid()::text);
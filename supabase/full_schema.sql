-- =============================================================================
-- Marketly (bazaar-builder-friend) — Full Consolidated Supabase Schema
-- Run this script in your Supabase SQL Editor to initialize a new project.
-- =============================================================================

-- 1. Core Roles, Profiles, Cart, Orders, Category Scores & Auth Trigger
create type public.app_role as enum ('shopper','seller','admin');

create table public.profiles (
  id uuid primary key,
  display_name text,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "own profile read" on public.profiles for select to authenticated using (auth.uid() = id);
create policy "own profile update" on public.profiles for update to authenticated using (auth.uid() = id);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "own roles read" on public.user_roles for select to authenticated using (auth.uid() = user_id);

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;

create table public.cart_items (
  user_id uuid not null,
  product_id text not null,
  qty int not null default 1,
  updated_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
grant select, insert, update, delete on public.cart_items to authenticated;
grant all on public.cart_items to service_role;
alter table public.cart_items enable row level security;
create policy "own cart" on public.cart_items for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table public.orders (
  id text primary key,
  user_id uuid not null,
  data jsonb not null,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.orders to authenticated;
grant all on public.orders to service_role;
alter table public.orders enable row level security;
create policy "own orders read" on public.orders for select to authenticated using (auth.uid() = user_id);
create policy "own orders insert" on public.orders for insert to authenticated with check (auth.uid() = user_id);
create policy "own orders update" on public.orders for update to authenticated using (auth.uid() = user_id);

create table public.category_scores (
  user_id uuid not null,
  category text not null,
  score int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, category)
);
grant select, insert, update on public.category_scores to authenticated;
grant all on public.category_scores to service_role;
alter table public.category_scores enable row level security;
create policy "own scores read" on public.category_scores for select to authenticated using (auth.uid() = user_id);
create policy "own scores insert" on public.category_scores for insert to authenticated with check (auth.uid() = user_id);
create policy "own scores update" on public.category_scores for update to authenticated using (auth.uid() = user_id);

create or replace function public.track_interaction(_category text, _points int)
returns void language plpgsql security invoker set search_path = public
as $$
begin
  if auth.uid() is null or _points not in (1,3,5) then return; end if;
  insert into public.category_scores (user_id, category, score)
  values (auth.uid(), _category, _points)
  on conflict (user_id, category) do update set score = category_scores.score + excluded.score, updated_at = now();
end $$;
grant execute on function public.track_interaction(text,int) to authenticated;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare r text := coalesce(new.raw_user_meta_data->>'role', 'shopper');
begin
  insert into public.profiles (id, display_name) values (new.id, new.raw_user_meta_data->>'display_name');
  if r not in ('shopper','seller') then r := 'shopper'; end if;
  insert into public.user_roles (user_id, role) values (new.id, r::public.app_role);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;

-- 2. Shops, Seller Products, Sales RPC & Storage Bucket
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

insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

create policy "public read product images" on storage.objects for select using (bucket_id = 'product-images');
create policy "own product image upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (storage.foldername(name))[1] = auth.uid()::text);

-- 3. Admin Console, Fee Settings, Disputes & Live Shop Approval Policies
ALTER TABLE public.shops ADD COLUMN status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','suspended'));
UPDATE public.shops SET status = 'approved';
ALTER TABLE public.seller_products ADD COLUMN sponsored boolean NOT NULL DEFAULT false;

CREATE TABLE public.fee_settings (category text PRIMARY KEY, percent numeric(5,2) NOT NULL CHECK (percent >= 0 AND percent <= 50), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.fee_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.fee_settings TO authenticated;
GRANT ALL ON public.fee_settings TO service_role;
ALTER TABLE public.fee_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "fees public read" ON public.fee_settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "fees admin write" ON public.fee_settings FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
INSERT INTO public.fee_settings (category, percent) VALUES ('default', 15);

CREATE TABLE public.disputes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id text NOT NULL, user_id uuid NOT NULL, reason text NOT NULL CHECK (char_length(reason) BETWEEN 3 AND 1000), status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','resolved')), created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE ON public.disputes TO authenticated;
GRANT ALL ON public.disputes TO service_role;
ALTER TABLE public.disputes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own disputes insert" ON public.disputes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own or admin disputes read" ON public.disputes FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "admin disputes update" ON public.disputes FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE POLICY "admin read shops" ON public.shops FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "admin update shops" ON public.shops FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "admin read orders" ON public.orders FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "admin update listings" ON public.seller_products FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "admin delete listings" ON public.seller_products FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.claim_first_admin() RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
begin
  if auth.uid() is null then return false; end if;
  if exists (select 1 from public.user_roles where role = 'admin') then return false; end if;
  insert into public.user_roles (user_id, role) values (auth.uid(), 'admin');
  return true;
end $$;
REVOKE EXECUTE ON FUNCTION public.claim_first_admin() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.claim_first_admin() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_exists() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ select exists (select 1 from public.user_roles where role = 'admin') $$;
GRANT EXECUTE ON FUNCTION public.admin_exists() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.shop_is_live(_owner uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ select exists (select 1 from public.shops where owner_id = _owner and status = 'approved') $$;
GRANT EXECUTE ON FUNCTION public.shop_is_live(uuid) TO anon, authenticated;
CREATE POLICY "public read live listings" ON public.seller_products FOR SELECT TO anon, authenticated USING (public.shop_is_live(owner_id) OR auth.uid() = owner_id OR public.has_role(auth.uid(),'admin'));

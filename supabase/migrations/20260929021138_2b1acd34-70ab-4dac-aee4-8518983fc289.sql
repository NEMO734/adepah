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
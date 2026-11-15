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

-- First signed-in user to claim becomes admin; afterwards nobody can.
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

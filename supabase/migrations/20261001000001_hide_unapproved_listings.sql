CREATE OR REPLACE FUNCTION public.shop_is_live(_owner uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ select exists (select 1 from public.shops where owner_id = _owner and status = 'approved') $$;
GRANT EXECUTE ON FUNCTION public.shop_is_live(uuid) TO anon, authenticated;
DROP POLICY "public read listings" ON public.seller_products;
CREATE POLICY "public read live listings" ON public.seller_products FOR SELECT TO anon, authenticated USING (public.shop_is_live(owner_id) OR auth.uid() = owner_id OR public.has_role(auth.uid(),'admin'));

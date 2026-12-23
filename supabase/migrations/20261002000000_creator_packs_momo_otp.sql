-- =============================================================================
-- Migration: Patreon-Style Creator Tiers, Digital Editing Packs, Mobile Money
-- Payments (Paystack + Direct MoMo) & Dual Email + SMS Seller Verification
-- =============================================================================

-- 1. Seller Phone SMS OTP Verification
CREATE TABLE IF NOT EXISTS public.seller_verifications (
  user_id uuid PRIMARY KEY,
  phone text NOT NULL,
  otp_hash text NOT NULL DEFAULT '',
  expires_at timestamptz,
  verified_at timestamptz,
  attempts int NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.seller_verifications TO authenticated;
GRANT ALL ON public.seller_verifications TO service_role;
ALTER TABLE public.seller_verifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own seller verification read" ON public.seller_verifications;
CREATE POLICY "own seller verification read"
  ON public.seller_verifications FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- 2. Upgrade shops with Patreon-style creator branding, MoMo payout & verification flag
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS tagline text NOT NULL DEFAULT '';
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS banner_url text NOT NULL DEFAULT '';
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS avatar_url text NOT NULL DEFAULT '';
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS phone_verified boolean NOT NULL DEFAULT false;
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS verified_phone text NOT NULL DEFAULT '';
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS momo_network text NOT NULL DEFAULT 'MTN';

DROP POLICY IF EXISTS "public read approved shops" ON public.shops;
CREATE POLICY "public read approved shops"
  ON public.shops FOR SELECT TO anon, authenticated
  USING (status = 'approved');

-- 3. Patreon-Style Creator Membership Tiers & Memberships
CREATE TABLE IF NOT EXISTS public.creator_tiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.shops(owner_id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
  price numeric(10,2) NOT NULL CHECK (price > 0 AND price < 100000),
  description text NOT NULL DEFAULT '',
  perks text[] NOT NULL DEFAULT '{}',
  badge text NOT NULL DEFAULT 'VIP',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.creator_tiers TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.creator_tiers TO authenticated;
GRANT ALL ON public.creator_tiers TO service_role;
ALTER TABLE public.creator_tiers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public read tiers" ON public.creator_tiers;
CREATE POLICY "public read tiers" ON public.creator_tiers FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "own tiers write" ON public.creator_tiers;
CREATE POLICY "own tiers write" ON public.creator_tiers FOR ALL TO authenticated
  USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

CREATE TABLE IF NOT EXISTS public.creator_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tier_id uuid NOT NULL REFERENCES public.creator_tiers(id) ON DELETE CASCADE,
  creator_id uuid NOT NULL REFERENCES public.shops(owner_id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','cancelled')),
  payment_ref text NOT NULL DEFAULT '',
  started_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz
);
GRANT SELECT ON public.creator_memberships TO authenticated;
GRANT ALL ON public.creator_memberships TO service_role;
ALTER TABLE public.creator_memberships ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own or creator read memberships" ON public.creator_memberships;
CREATE POLICY "own or creator read memberships"
  ON public.creator_memberships FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR auth.uid() = creator_id);

-- 4. Digital Editing Packs Metadata & Private Locked Asset Storage
ALTER TABLE public.seller_products ADD COLUMN IF NOT EXISTS is_digital boolean NOT NULL DEFAULT false;
ALTER TABLE public.seller_products ADD COLUMN IF NOT EXISTS file_format text NOT NULL DEFAULT '';
ALTER TABLE public.seller_products ADD COLUMN IF NOT EXISTS file_size_label text NOT NULL DEFAULT '';
ALTER TABLE public.seller_products ADD COLUMN IF NOT EXISTS tier_id uuid REFERENCES public.creator_tiers(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS public.digital_assets (
  product_id text PRIMARY KEY REFERENCES public.seller_products(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL,
  storage_path text NOT NULL DEFAULT '',
  external_url text NOT NULL DEFAULT '',
  file_name text NOT NULL DEFAULT '',
  file_size_bytes bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- SECURITY: Buyers NEVER get SELECT access to digital_assets directly.
-- Downloads are minted exclusively by server endpoints after verifying payment!
GRANT SELECT, INSERT, UPDATE, DELETE ON public.digital_assets TO authenticated;
GRANT ALL ON public.digital_assets TO service_role;
ALTER TABLE public.digital_assets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "owner only digital assets" ON public.digital_assets;
CREATE POLICY "owner only digital assets"
  ON public.digital_assets FOR ALL TO authenticated
  USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

INSERT INTO storage.buckets (id, name, public)
VALUES ('digital-packs', 'digital-packs', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "own digital pack upload" ON storage.objects;
CREATE POLICY "own digital pack upload" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'digital-packs' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "own digital pack read" ON storage.objects;
CREATE POLICY "own digital pack read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'digital-packs' AND (storage.foldername(name))[1] = auth.uid()::text);

-- 5. Mobile Money & Paystack Payment Transactions Audit Table
CREATE TABLE IF NOT EXISTS public.payment_transactions (
  reference text PRIMARY KEY,
  order_id text NOT NULL,
  user_id uuid,
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  network text NOT NULL DEFAULT 'MTN',
  provider text NOT NULL DEFAULT 'paystack_momo' CHECK (provider IN ('paystack_momo','paystack_test','direct_momo')),
  amount_usd numeric(10,2) NOT NULL DEFAULT 0,
  amount_ghs numeric(10,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','pending_verification','paid','failed')),
  momo_tx_id text NOT NULL DEFAULT '',
  paid_at timestamptz,
  raw_payload jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.payment_transactions TO authenticated;
GRANT ALL ON public.payment_transactions TO service_role;
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own payment tx read" ON public.payment_transactions;
CREATE POLICY "own payment tx read"
  ON public.payment_transactions FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

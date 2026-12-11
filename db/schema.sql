CREATE TABLE issuers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE passport_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  handle text NOT NULL UNIQUE,
  score integer NOT NULL CHECK (score >= 0 AND score <= 100),
  github_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE passport_badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES passport_profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (profile_id, name)
);

CREATE TABLE wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  mode text NOT NULL CHECK (mode IN ('passkey', 'demo')),
  contract_id text NOT NULL UNIQUE,
  credential_id text,
  creation_tx text,
  network text,
  usdc_balance numeric(12,2) NOT NULL DEFAULT 0 CHECK (usdc_balance >= 0),
  profile_id uuid REFERENCES passport_profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (mode <> 'passkey' OR (creation_tx IS NOT NULL AND network IS NOT NULL))
);

CREATE TABLE campaigns (
  id text PRIMARY KEY,
  issuer_id uuid NOT NULL REFERENCES issuers(id),
  name text NOT NULL,
  summary text NOT NULL,
  min_score integer NOT NULL CHECK (min_score >= 0 AND min_score <= 100),
  requires_github boolean NOT NULL DEFAULT false,
  requires_badge text,
  voucher_value numeric(12,2) NOT NULL CHECK (voucher_value > 0),
  supply integer NOT NULL CHECK (supply > 0 AND supply <= 500),
  asset text NOT NULL DEFAULT 'USDC',
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE escrows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id text NOT NULL UNIQUE REFERENCES campaigns(id),
  contract_id text NOT NULL UNIQUE,
  asset text NOT NULL DEFAULT 'USDC',
  deposited numeric(14,2) NOT NULL CHECK (deposited >= 0),
  released numeric(14,2) NOT NULL DEFAULT 0 CHECK (released >= 0),
  refunded numeric(14,2) NOT NULL DEFAULT 0 CHECK (refunded >= 0),
  status text NOT NULL DEFAULT 'funded' CHECK (status IN ('funded', 'releasing', 'closed', 'refunded')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (released + refunded <= deposited)
);

CREATE TABLE vouchers (
  id text PRIMARY KEY,
  campaign_id text NOT NULL REFERENCES campaigns(id),
  wallet_id uuid NOT NULL REFERENCES wallets(id),
  status text NOT NULL CHECK (status IN ('claimed', 'redeemed')),
  claimed_at timestamptz NOT NULL DEFAULT now(),
  redeemed_at timestamptz,
  UNIQUE (campaign_id, wallet_id),
  CHECK ((status = 'claimed' AND redeemed_at IS NULL) OR (status = 'redeemed' AND redeemed_at IS NOT NULL))
);

CREATE TABLE disbursements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  voucher_id text NOT NULL UNIQUE REFERENCES vouchers(id),
  escrow_id uuid NOT NULL REFERENCES escrows(id),
  wallet_id uuid NOT NULL REFERENCES wallets(id),
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  asset text NOT NULL DEFAULT 'USDC',
  milestone text NOT NULL DEFAULT 'redeem',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX vouchers_campaign_idx ON vouchers (campaign_id);
CREATE INDEX vouchers_wallet_idx ON vouchers (wallet_id);
CREATE INDEX disbursements_escrow_idx ON disbursements (escrow_id);

CREATE OR REPLACE FUNCTION claim_voucher(p_contract text, p_campaign text, p_handle text)
RETURNS TABLE (voucher_id text, claimed_at timestamptz)
LANGUAGE plpgsql
AS $$
DECLARE
  v_wallet wallets%ROWTYPE;
  v_campaign campaigns%ROWTYPE;
  v_profile passport_profiles%ROWTYPE;
  v_claimed int;
  v_id text;
  v_has_badge boolean;
BEGIN
  SELECT * INTO v_wallet FROM wallets WHERE contract_id = p_contract FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'wallet_missing';
  END IF;

  SELECT * INTO v_campaign FROM campaigns WHERE id = p_campaign FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'campaign_missing';
  END IF;
  IF v_campaign.status <> 'open' THEN
    RAISE EXCEPTION 'campaign_closed';
  END IF;

  SELECT * INTO v_profile FROM passport_profiles WHERE handle = p_handle;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'passport_missing';
  END IF;
  IF v_profile.score < v_campaign.min_score THEN
    RAISE EXCEPTION 'score_too_low';
  END IF;
  IF v_campaign.requires_github AND NOT v_profile.github_verified THEN
    RAISE EXCEPTION 'github_required';
  END IF;
  IF v_campaign.requires_badge IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM passport_badges b
      WHERE b.profile_id = v_profile.id AND b.name = v_campaign.requires_badge
    ) INTO v_has_badge;
    IF NOT v_has_badge THEN
      RAISE EXCEPTION 'badge_missing';
    END IF;
  END IF;

  IF EXISTS (
    SELECT 1 FROM vouchers WHERE campaign_id = p_campaign AND wallet_id = v_wallet.id
  ) THEN
    RAISE EXCEPTION 'already_claimed';
  END IF;

  SELECT count(*) INTO v_claimed FROM vouchers WHERE campaign_id = p_campaign;
  IF v_claimed >= v_campaign.supply THEN
    RAISE EXCEPTION 'sold_out';
  END IF;

  v_id := 'v-' || substr(md5(random()::text || clock_timestamp()::text), 1, 12);
  INSERT INTO vouchers (id, campaign_id, wallet_id, status)
  VALUES (v_id, p_campaign, v_wallet.id, 'claimed');

  UPDATE wallets SET profile_id = COALESCE(profile_id, v_profile.id) WHERE id = v_wallet.id;

  RETURN QUERY SELECT v.id, v.claimed_at FROM vouchers v WHERE v.id = v_id;
END;
$$;

CREATE OR REPLACE FUNCTION redeem_voucher(p_contract text, p_voucher text)
RETURNS numeric
LANGUAGE plpgsql
AS $$
DECLARE
  v_wallet wallets%ROWTYPE;
  v_voucher vouchers%ROWTYPE;
  v_campaign campaigns%ROWTYPE;
  v_escrow escrows%ROWTYPE;
BEGIN
  SELECT * INTO v_wallet FROM wallets WHERE contract_id = p_contract FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'wallet_missing';
  END IF;

  SELECT * INTO v_voucher FROM vouchers WHERE id = p_voucher FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'voucher_missing';
  END IF;
  IF v_voucher.wallet_id <> v_wallet.id THEN
    RAISE EXCEPTION 'voucher_missing';
  END IF;
  IF v_voucher.status = 'redeemed' THEN
    RAISE EXCEPTION 'already_redeemed';
  END IF;

  SELECT * INTO v_campaign FROM campaigns WHERE id = v_voucher.campaign_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'campaign_missing';
  END IF;

  SELECT * INTO v_escrow FROM escrows WHERE campaign_id = v_campaign.id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'escrow_missing';
  END IF;
  IF v_escrow.released + v_campaign.voucher_value > v_escrow.deposited - v_escrow.refunded THEN
    RAISE EXCEPTION 'escrow_short';
  END IF;

  UPDATE vouchers
  SET status = 'redeemed', redeemed_at = now()
  WHERE id = v_voucher.id;

  UPDATE escrows
  SET released = released + v_campaign.voucher_value,
      status = 'releasing'
  WHERE id = v_escrow.id;

  UPDATE wallets
  SET usdc_balance = usdc_balance + v_campaign.voucher_value
  WHERE id = v_wallet.id;

  INSERT INTO disbursements (voucher_id, escrow_id, wallet_id, amount, asset, milestone)
  VALUES (v_voucher.id, v_escrow.id, v_wallet.id, v_campaign.voucher_value, v_campaign.asset, 'redeem');

  RETURN v_campaign.voucher_value;
END;
$$;

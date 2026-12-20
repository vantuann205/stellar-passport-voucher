CREATE TABLE issuers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  mode text NOT NULL CHECK (mode IN ('passkey', 'stellar')),
  contract_id text NOT NULL UNIQUE,
  credential_id text,
  creation_tx text,
  network text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (mode <> 'passkey' OR (creation_tx IS NOT NULL AND network IS NOT NULL))
);

CREATE TABLE campaigns (
  id text PRIMARY KEY,
  issuer_id uuid NOT NULL REFERENCES issuers(id),
  name text NOT NULL,
  summary text NOT NULL,
  min_score integer NOT NULL CHECK (min_score >= 0 AND min_score <= 100),
  voucher_value numeric(20,7) NOT NULL CHECK (voucher_value > 0),
  supply integer NOT NULL CHECK (supply > 0),
  asset_code text NOT NULL DEFAULT 'USDC',
  asset_issuer text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  funder_contract_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE escrows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id text NOT NULL UNIQUE REFERENCES campaigns(id),
  account_id text NOT NULL UNIQUE,
  fund_tx text NOT NULL UNIQUE,
  deposited numeric(20,7) NOT NULL CHECK (deposited > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE escrow_roles (
  escrow_id uuid PRIMARY KEY REFERENCES escrows(id) ON DELETE CASCADE,
  receiver text NOT NULL,
  resolver text NOT NULL
);

CREATE TABLE passport_scores (
  wallet_id uuid PRIMARY KEY REFERENCES wallets(id) ON DELETE CASCADE,
  score integer NOT NULL CHECK (score >= 0 AND score <= 100),
  payments integer NOT NULL CHECK (payments >= 0),
  age_days numeric(8,1) NOT NULL CHECK (age_days >= 0),
  has_trustline boolean NOT NULL,
  observed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE vouchers (
  id text PRIMARY KEY,
  campaign_id text NOT NULL REFERENCES campaigns(id),
  wallet_id uuid NOT NULL REFERENCES wallets(id),
  status text NOT NULL CHECK (status IN ('claimed', 'releasing', 'redeemed')),
  release_tx text UNIQUE,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  redeemed_at timestamptz,
  UNIQUE (campaign_id, wallet_id),
  CHECK (
    (status = 'claimed' AND release_tx IS NULL AND redeemed_at IS NULL)
    OR (status = 'releasing' AND release_tx IS NULL AND redeemed_at IS NULL)
    OR (status = 'redeemed' AND release_tx IS NOT NULL AND redeemed_at IS NOT NULL)
  )
);

CREATE TABLE disbursements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  voucher_id text NOT NULL UNIQUE REFERENCES vouchers(id),
  escrow_id uuid NOT NULL REFERENCES escrows(id),
  wallet_id uuid NOT NULL REFERENCES wallets(id),
  amount numeric(20,7) NOT NULL CHECK (amount > 0),
  tx_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX vouchers_campaign_idx ON vouchers (campaign_id);
CREATE INDEX vouchers_wallet_idx ON vouchers (wallet_id);
CREATE INDEX disbursements_escrow_idx ON disbursements (escrow_id);

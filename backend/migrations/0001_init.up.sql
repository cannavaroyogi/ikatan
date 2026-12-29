CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL DEFAULT '',
  auth_provider TEXT NOT NULL CHECK (auth_provider IN ('email','google')),
  is_admin      BOOLEAN NOT NULL DEFAULT FALSE,
  accepted_terms_at TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE packages (
  code           TEXT PRIMARY KEY,
  name           TEXT NOT NULL,
  price_idr      INTEGER NOT NULL CHECK (price_idr >= 0),
  revision_limit INTEGER NULL CHECK (revision_limit IS NULL OR revision_limit >= 0)
);

INSERT INTO packages (code, name, price_idr, revision_limit) VALUES
  ('basic',   'Basic Package',   25000, 3),
  ('premium', 'Premium Package', 75000, NULL);

CREATE TABLE templates (
  id        SMALLINT PRIMARY KEY,
  slug      TEXT NOT NULL UNIQUE,
  name      TEXT NOT NULL,
  tier      TEXT NOT NULL CHECK (tier IN ('classic','premium')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

INSERT INTO templates (id, slug, name, tier) VALUES
  (1,  'sage',       'Sage Botanical',     'classic'),
  (2,  'jawa',       'Jawa Klasik',        'classic'),
  (3,  'monokrom',   'Minimalis Monokrom', 'classic'),
  (4,  'blush',      'Floral Blush',       'classic'),
  (5,  'royal',      'Royal Navy & Gold',  'classic'),
  (6,  'rustic',     'Rustic Kraft',       'classic'),
  (7,  'bali',       'Tropis Bali',        'classic'),
  (8,  'islami',     'Islami Elegan',      'classic'),
  (9,  'terracotta', 'Boho Terracotta',    'classic'),
  (10, 'celestial',  'Midnight Celestial', 'classic'),
  (11, 'dimensi',    'Dimensi 3D',         'premium'),
  (12, 'pixel',      'Pixel Animasi',      'premium'),
  (13, 'kubus',      'Kubus 3D',           'premium'),
  (14, 'arcade',     'Pixel Arcade',       'premium'),
  (15, 'journey',    'Journey Map 3D',     'premium');

CREATE TABLE invitations (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slug              TEXT NOT NULL UNIQUE,
  template_id       SMALLINT NOT NULL REFERENCES templates(id),
  package_code      TEXT NOT NULL DEFAULT 'basic' REFERENCES packages(code),
  status            TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','expired')),
  is_private        BOOLEAN NOT NULL DEFAULT FALSE,
  paid_at           TIMESTAMPTZ,
  revisions_used    INTEGER NOT NULL DEFAULT 0,
  published_version INTEGER NOT NULL DEFAULT 0,
  published_at      TIMESTAMPTZ,
  event_date        DATE,
  expires_at        TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX invitations_owner_idx ON invitations (owner_id, created_at DESC);
CREATE INDEX invitations_expiry_idx ON invitations (status, expires_at);

CREATE TABLE invitation_drafts (
  invitation_id UUID PRIMARY KEY REFERENCES invitations(id) ON DELETE CASCADE,
  content       JSONB NOT NULL,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE invitation_versions (
  invitation_id UUID NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
  version       INTEGER NOT NULL,
  template_id   SMALLINT NOT NULL REFERENCES templates(id),
  content       JSONB NOT NULL,
  published_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (invitation_id, version)
);

CREATE TABLE guests (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id UUID NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  phone         TEXT,
  token_hash    BYTEA NOT NULL UNIQUE,
  sent_at       TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX guests_invitation_idx ON guests (invitation_id, created_at);

CREATE TABLE rsvps (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id UUID NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
  guest_id      UUID REFERENCES guests(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  attending     BOOLEAN NOT NULL,
  pax           INTEGER NOT NULL CHECK (pax BETWEEN 0 AND 10),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX rsvps_one_per_guest ON rsvps (invitation_id, guest_id) WHERE guest_id IS NOT NULL;
CREATE INDEX rsvps_invitation_idx ON rsvps (invitation_id, created_at DESC);

CREATE TABLE wishes (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id  UUID NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
  guest_id       UUID REFERENCES guests(id) ON DELETE SET NULL,
  name           TEXT NOT NULL,
  message        TEXT NOT NULL,
  is_hidden      BOOLEAN NOT NULL DEFAULT FALSE,
  reported_count INTEGER NOT NULL DEFAULT 0,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX wishes_invitation_idx ON wishes (invitation_id, created_at DESC);

CREATE TABLE orders (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id UUID NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
  type          TEXT NOT NULL CHECK (type IN ('new','upgrade')),
  package_code  TEXT NOT NULL REFERENCES packages(code),
  amount_idr    INTEGER NOT NULL CHECK (amount_idr >= 0),
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','cancelled','refunded')),
  gateway       TEXT NOT NULL,
  gateway_ref   TEXT NOT NULL UNIQUE,
  paid_at       TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX orders_invitation_idx ON orders (invitation_id, created_at DESC);

CREATE TABLE media (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id UUID NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
  kind          TEXT NOT NULL CHECK (kind IN ('photo','music')),
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','ready','rejected')),
  content_type  TEXT NOT NULL,
  size_bytes    INTEGER NOT NULL,
  raw_key       TEXT NOT NULL,
  public_path   TEXT,
  thumb_path    TEXT,
  reject_reason TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX media_invitation_idx ON media (invitation_id, created_at);

CREATE TABLE audit_logs (
  id         BIGSERIAL PRIMARY KEY,
  actor_id   UUID,
  action     TEXT NOT NULL,
  target     TEXT NOT NULL DEFAULT '',
  ip         TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  meta       JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_created_idx ON audit_logs (created_at DESC);

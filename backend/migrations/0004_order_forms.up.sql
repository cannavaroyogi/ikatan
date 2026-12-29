-- Shopee order forms: an admin generates a form for a chosen theme + package, shares its link and
-- activation code with the buyer over Shopee chat; submitting it creates a paid draft invitation.
CREATE TABLE order_forms (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token            TEXT NOT NULL UNIQUE,            -- unguessable id in the form link /formulir/{token}
  activation_code  TEXT NOT NULL,                   -- given to the buyer by an admin after payment
  template_id      SMALLINT NOT NULL REFERENCES templates(id),
  package_code     TEXT NOT NULL REFERENCES packages(code),
  channel          TEXT NOT NULL DEFAULT 'shopee',
  channel_ref      TEXT NOT NULL DEFAULT '',        -- e.g. Shopee order number
  note             TEXT NOT NULL DEFAULT '',
  status           TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','submitted','cancelled')),
  failed_attempts  INTEGER NOT NULL DEFAULT 0,
  created_by       UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  submitted_at     TIMESTAMPTZ,
  submission       JSONB,
  customer_email   TEXT,
  invitation_id    UUID REFERENCES invitations(id) ON DELETE SET NULL
);
CREATE INDEX order_forms_created_idx ON order_forms (created_at DESC);
CREATE UNIQUE INDEX order_forms_invitation_idx ON order_forms (invitation_id) WHERE invitation_id IS NOT NULL;

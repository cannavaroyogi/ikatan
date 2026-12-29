-- Payment environment chosen by an admin (mock = dev simulation, sandbox / production = doit.id QRIS).
CREATE TABLE payment_settings (
  id         BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
  mode       TEXT NOT NULL DEFAULT 'mock' CHECK (mode IN ('mock', 'sandbox', 'production')),
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO payment_settings DEFAULT VALUES;

-- What the gateway returned when the charge was created (hosted page, expiry) so the buyer can reopen it.
ALTER TABLE orders ADD COLUMN instructions JSONB;
ALTER TABLE orders ADD COLUMN expires_at TIMESTAMPTZ;

-- Every webhook delivery, verified or not (admin can see why a test failed). event_id dedups verified events.
CREATE TABLE payment_webhook_events (
  id           BIGSERIAL PRIMARY KEY,
  gateway      TEXT NOT NULL,
  event_id     TEXT NOT NULL DEFAULT '',
  type         TEXT NOT NULL DEFAULT '',
  environment  TEXT NOT NULL DEFAULT '',
  signature_ok BOOLEAN NOT NULL,
  payment_ref  TEXT NOT NULL DEFAULT '',
  result       TEXT NOT NULL DEFAULT '',
  received_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX payment_webhook_events_received ON payment_webhook_events (received_at DESC);
CREATE UNIQUE INDEX payment_webhook_events_dedup ON payment_webhook_events (gateway, event_id) WHERE signature_ok AND event_id <> '';

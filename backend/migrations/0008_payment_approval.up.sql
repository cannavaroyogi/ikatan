-- Who may use the test modes (mock / sandbox), which pay without real money:
--   admins   = only admins (others see "pembayaran sedang dalam uji coba")
--   approval = everyone; a non-admin's test payment waits for an admin to approve it
--   open     = everyone, applied at once
ALTER TABLE payment_settings ADD COLUMN test_access TEXT NOT NULL DEFAULT 'admins'
  CHECK (test_access IN ('admins', 'approval', 'open'));
UPDATE payment_settings SET test_access = CASE WHEN test_admin_only THEN 'admins' ELSE 'open' END;
ALTER TABLE payment_settings DROP COLUMN test_admin_only;

-- review   = paid at the gateway, waiting for admin approval (invitation not yet activated)
-- rejected = admin refused it; never revived by a late or repeated webhook
ALTER TABLE orders DROP CONSTRAINT orders_status_check;
ALTER TABLE orders ADD CONSTRAINT orders_status_check
  CHECK (status IN ('pending', 'review', 'paid', 'cancelled', 'refunded', 'rejected'));
ALTER TABLE orders ADD COLUMN needs_approval BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE orders ADD COLUMN reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE orders ADD COLUMN reviewed_at TIMESTAMPTZ;
CREATE INDEX orders_review_idx ON orders (created_at) WHERE status = 'review';

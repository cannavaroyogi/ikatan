-- Test modes (mock = simulated, sandbox = doit.id test money) give a real paid invitation without real
-- money. On the live site they are limited to admins unless an admin turns this off.
ALTER TABLE payment_settings ADD COLUMN test_admin_only BOOLEAN NOT NULL DEFAULT TRUE;

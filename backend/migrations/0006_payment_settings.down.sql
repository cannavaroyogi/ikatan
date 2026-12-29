DROP TABLE payment_webhook_events;
ALTER TABLE orders DROP COLUMN expires_at;
ALTER TABLE orders DROP COLUMN instructions;
DROP TABLE payment_settings;

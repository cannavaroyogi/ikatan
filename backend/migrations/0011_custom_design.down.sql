UPDATE invitations SET template_id = 1 WHERE template_id IN (34, 35);
UPDATE invitation_versions SET template_id = 1 WHERE template_id IN (34, 35);
UPDATE order_forms SET template_id = 1 WHERE template_id IN (34, 35);
DELETE FROM templates WHERE id IN (34, 35);
UPDATE invitations SET package_code = 'basic' WHERE package_code = 'custom';
UPDATE orders SET package_code = 'basic' WHERE package_code = 'custom';
DELETE FROM packages WHERE code = 'custom';
DELETE FROM media WHERE kind IN ('video', 'site');
DROP INDEX IF EXISTS media_review_idx;
DROP INDEX IF EXISTS media_transcode_idx;
ALTER TABLE media DROP COLUMN processing_started_at, DROP COLUMN site_files, DROP COLUMN review, DROP COLUMN review_note,
  DROP COLUMN reviewed_at, DROP COLUMN reviewed_by;
ALTER TABLE media DROP CONSTRAINT media_status_check;
ALTER TABLE media ADD CONSTRAINT media_status_check CHECK (status IN ('pending', 'processing', 'ready', 'rejected'));
ALTER TABLE media DROP CONSTRAINT media_kind_check;
ALTER TABLE media ADD CONSTRAINT media_kind_check CHECK (kind IN ('photo', 'music'));
ALTER TABLE templates DROP CONSTRAINT templates_collection_check;
ALTER TABLE templates ADD CONSTRAINT templates_collection_check
  CHECK (collection IN ('klasik', 'animasi', 'foto', 'ilustrasi', 'cerita'));
ALTER TABLE templates DROP CONSTRAINT templates_tier_check;
ALTER TABLE templates ADD CONSTRAINT templates_tier_check CHECK (tier IN ('classic', 'premium'));

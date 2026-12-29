-- Move anything on the story themes back to theme 1 (sage) before removing them.
UPDATE invitations SET template_id = 1 WHERE template_id IN (31, 32, 33);
UPDATE invitation_versions SET template_id = 1 WHERE template_id IN (31, 32, 33);
UPDATE order_forms SET template_id = 1 WHERE template_id IN (31, 32, 33);
DELETE FROM templates WHERE id IN (31, 32, 33);
UPDATE templates SET collection = 'ilustrasi' WHERE collection = 'cerita';
ALTER TABLE templates DROP CONSTRAINT templates_collection_check;
ALTER TABLE templates ADD CONSTRAINT templates_collection_check
  CHECK (collection IN ('klasik', 'animasi', 'foto', 'ilustrasi'));

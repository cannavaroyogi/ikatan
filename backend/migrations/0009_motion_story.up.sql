-- "Cerita Bergerak" (Motion Story): three scene-based animated themes after the business team's motion
-- reference video. Premium tier; new catalogue collection 'cerita'.
ALTER TABLE templates DROP CONSTRAINT templates_collection_check;
ALTER TABLE templates ADD CONSTRAINT templates_collection_check
  CHECK (collection IN ('klasik', 'animasi', 'foto', 'ilustrasi', 'cerita'));
INSERT INTO templates (id, slug, name, tier, collection) VALUES
  (31, 'merpati', 'Merpati Cinta',    'premium', 'cerita'),
  (32, 'senja',   'Senja Taman',      'premium', 'cerita'),
  (33, 'malam',   'Malam Berbintang', 'premium', 'cerita')
ON CONFLICT (id) DO NOTHING;

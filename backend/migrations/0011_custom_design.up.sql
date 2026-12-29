-- "Desain Sendiri": the customer brings their own invitation design (a video, or an HTML page/ZIP) and we put it
-- online with our guest links, RSVP and wishes around it. Own package (Rp15.000, 3 revisions), two templates in a
-- new 'sendiri' collection with tier 'custom', and two new media kinds:
--   video: transcoded to 720p MP4 by the renderer (status 'transcoding' while that runs)
--   site:  an HTML page or ZIP, unpacked to storage; goes live only after an admin approves it (review column).
INSERT INTO packages (code, name, price_idr, revision_limit) VALUES ('custom', 'Desain Sendiri', 15000, 3)
ON CONFLICT (code) DO NOTHING;

ALTER TABLE templates DROP CONSTRAINT templates_tier_check;
ALTER TABLE templates ADD CONSTRAINT templates_tier_check CHECK (tier IN ('classic', 'premium', 'custom'));
ALTER TABLE templates DROP CONSTRAINT templates_collection_check;
ALTER TABLE templates ADD CONSTRAINT templates_collection_check
  CHECK (collection IN ('klasik', 'animasi', 'foto', 'ilustrasi', 'cerita', 'sendiri'));
INSERT INTO templates (id, slug, name, tier, collection) VALUES
  (34, 'desain-video', 'Desain Sendiri · Video', 'custom', 'sendiri'),
  (35, 'desain-html',  'Desain Sendiri · HTML',  'custom', 'sendiri')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE media DROP CONSTRAINT media_kind_check;
ALTER TABLE media ADD CONSTRAINT media_kind_check CHECK (kind IN ('photo', 'music', 'video', 'site'));
ALTER TABLE media DROP CONSTRAINT media_status_check;
ALTER TABLE media ADD CONSTRAINT media_status_check CHECK (status IN ('pending', 'processing', 'transcoding', 'ready', 'rejected'));
ALTER TABLE media
  ADD COLUMN processing_started_at TIMESTAMPTZ,
  ADD COLUMN site_files  JSONB,       -- site: {"<path in the ZIP>": {"k": "<storage key>", "t": "<content type>"}}
  ADD COLUMN review      TEXT CHECK (review IN ('pending', 'approved', 'rejected')),
  ADD COLUMN review_note TEXT,
  ADD COLUMN reviewed_at TIMESTAMPTZ,
  ADD COLUMN reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX media_review_idx ON media (created_at) WHERE review = 'pending';
CREATE INDEX media_transcode_idx ON media (created_at) WHERE kind = 'video' AND status IN ('processing', 'transcoding');

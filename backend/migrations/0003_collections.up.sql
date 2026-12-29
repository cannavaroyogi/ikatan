-- Theme collections (catalogue grouping, independent of the pricing tier) + 12 themes built from the
-- business palette guide: Foto Editorial (19–24, Basic & Premium) and Ilustrasi (25–30, Premium).
ALTER TABLE templates ADD COLUMN collection TEXT NOT NULL DEFAULT 'klasik'
  CHECK (collection IN ('klasik', 'animasi', 'foto', 'ilustrasi'));
UPDATE templates SET collection = 'animasi' WHERE slug IN ('pixel', 'kubus', 'arcade', 'journey');
UPDATE templates SET collection = 'foto' WHERE slug IN ('abu', 'ivory', 'film');

INSERT INTO templates (id, slug, name, tier, collection) VALUES
  (19, 'mocha',     'Mocha Muse',            'classic', 'foto'),
  (20, 'botani',    'Sage Botanical Foto',   'classic', 'foto'),
  (21, 'sampanye',  'Champagne Classic',     'classic', 'foto'),
  (22, 'romansa',   'Blush Romance',         'classic', 'foto'),
  (23, 'biru',      'Dusty Blue',            'classic', 'foto'),
  (24, 'burgundi',  'Burgundy Affair',       'classic', 'foto'),
  (25, 'kakao',     'Oat & Cocoa',           'premium', 'ilustrasi'),
  (26, 'dongeng',   'Sage Storybook',        'premium', 'ilustrasi'),
  (27, 'mauve',     'Blush & Mauve',         'premium', 'ilustrasi'),
  (28, 'lavender',  'Lavender Sketch',       'premium', 'ilustrasi'),
  (29, 'tanah',     'Terracotta Tale',       'premium', 'ilustrasi'),
  (30, 'hutan',     'Forest & Champagne',    'premium', 'ilustrasi')
ON CONFLICT (id) DO NOTHING;

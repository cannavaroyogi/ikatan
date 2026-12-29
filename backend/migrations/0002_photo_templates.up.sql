-- Photo-centric templates (16–18): classic tier, available on Basic & Premium.
INSERT INTO templates (id, slug, name, tier) VALUES
  (16, 'abu',   'Abu Foto Elegan',     'classic'),
  (17, 'ivory', 'Ivory Arch Foto',     'classic'),
  (18, 'film',  'Editorial Film Foto', 'classic')
ON CONFLICT (id) DO NOTHING;

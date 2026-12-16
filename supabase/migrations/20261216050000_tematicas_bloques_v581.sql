-- V5.81 Bloques musicales del SET
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS current_block text,
  ADD COLUMN IF NOT EXISTS music_blocks jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_current_block_v581;
ALTER TABLE public.events ADD CONSTRAINT events_current_block_v581
  CHECK (current_block IS NULL OR current_block IN
  ('rec','cumbia','reggaeton','pop','ochenta','electro','horaloca','lentos'));

-- V5.81 Ampliar tematicas permitidas
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_theme_key_check;
ALTER TABLE public.events ADD CONSTRAINT events_theme_key_check
  CHECK (theme_key = ANY (ARRAY['neon','elegance','tropical','retro','custom',
                                'boda','cumple','grado','navidad','anonuevo']::text[]));

-- V5.81 Ampliar tematicas permitidas
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_theme_key_check;
ALTER TABLE public.events ADD CONSTRAINT events_theme_key_check
  CHECK (theme_key = ANY (ARRAY['neon','elegance','tropical','retro','custom',
                                'boda','cumple','grado','navidad','anonuevo']::text[]));

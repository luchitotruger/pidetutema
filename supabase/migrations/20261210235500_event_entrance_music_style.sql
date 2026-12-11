-- V5.77.1: valor predeterminado para eventos existentes y nuevos.
ALTER TABLE public.events
 ADD COLUMN IF NOT EXISTS entrance_music_style text NOT NULL DEFAULT 'electro';
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'events_entrance_music_style_check' AND conrelid = 'public.events'::regclass) THEN
  ALTER TABLE public.events ADD CONSTRAINT events_entrance_music_style_check
   CHECK (entrance_music_style IN ('electro','reggaeton','cumbia'));
 END IF;
END $$;
-- Mantener las políticas RLS existentes. No crear una política UPDATE permisiva.

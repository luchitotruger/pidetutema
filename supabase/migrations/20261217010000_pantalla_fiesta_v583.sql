-- V5.83 Pantalla Fiesta Experience 2.0

ALTER TABLE public.events
ADD COLUMN IF NOT EXISTS party_screen_config jsonb
NOT NULL DEFAULT '{
  "mode": "alternate",
  "layout": "protagonist",
  "sections": ["now", "top", "active", "participation", "qr"],
  "seconds": 12,
  "paused": false,
  "featured": null
}'::jsonb;

-- Permiso limitado a la nueva columna.
-- La política RLS existente sigue vigente.

GRANT UPDATE (party_screen_config)
ON TABLE public.events
TO authenticated;

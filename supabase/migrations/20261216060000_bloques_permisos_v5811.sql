-- V5.81.1: permisos limitados para bloques musicales.
-- La politica RLS "owner manages event" sigue vigente.

GRANT UPDATE (current_block, music_blocks)
ON TABLE public.events
TO authenticated;

-- V5.79 - Historico musical anonimo
-- Independiente de la tabla events

CREATE TABLE IF NOT EXISTS public.music_ranking_history (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    song_key text NOT NULL UNIQUE,
    title text NOT NULL,
    artist text,
    total_requests bigint NOT NULL DEFAULT 0,
    total_votes bigint NOT NULL DEFAULT 0,
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT music_ranking_requests_positive
        CHECK (total_requests >= 0),
    CONSTRAINT music_ranking_votes_positive
        CHECK (total_votes >= 0)
);

CREATE TABLE IF NOT EXISTS public.music_ranking_processed_events (
    event_id uuid PRIMARY KEY,
    processed_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.music_ranking_history
    ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.music_ranking_processed_events
    ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.music_ranking_history
    FROM anon, authenticated;

REVOKE ALL ON public.music_ranking_processed_events
    FROM anon, authenticated;

-- V5.79: funcion transaccional de eliminacion definitiva
-- Pendiente de implementar y validar antes de aplicar la migracion.


CREATE OR REPLACE FUNCTION public.delete_event_permanently_v579(
    p_event_id uuid,
    p_owner_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_event_name text;
    v_song_count bigint;
BEGIN
    -- Bloquea el evento y comprueba su propietario.
    SELECT name INTO v_event_name
    FROM public.events
    WHERE id = p_event_id
      AND owner_id = p_owner_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Evento no encontrado o acceso denegado';
    END IF;

    -- Evita contabilizar dos veces un evento.
    INSERT INTO public.music_ranking_processed_events(event_id)
    VALUES (p_event_id)
    ON CONFLICT (event_id) DO NOTHING;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'El evento ya fue procesado';
    END IF;

    SELECT COUNT(*) INTO v_song_count
    FROM public.song_requests
    WHERE event_id = p_event_id;

    -- Conserva las estadísticas musicales agregadas.
    INSERT INTO public.music_ranking_history(
        song_key,
        title,
        artist,
        total_requests,
        total_votes
    )
    SELECT
        LOWER(TRIM(title)) || '|' ||
            LOWER(TRIM(COALESCE(artist, ''))),
        MIN(TRIM(title)),
        MIN(NULLIF(TRIM(artist), '')),
        COUNT(*),
        COALESCE(SUM(votes), 0)
    FROM public.song_requests
    WHERE event_id = p_event_id
    GROUP BY
        LOWER(TRIM(title)),
        LOWER(TRIM(COALESCE(artist, '')))
    ON CONFLICT (song_key)
    DO UPDATE SET
        total_requests =
            public.music_ranking_history.total_requests
            + EXCLUDED.total_requests,
        total_votes =
            public.music_ranking_history.total_votes
            + EXCLUDED.total_votes,
        updated_at = NOW();

    -- Elimina primero las batallas musicales para evitar
    -- conflictos con referencias NO ACTION a song_requests.
    DELETE FROM public.song_battles
    WHERE event_id = p_event_id;

    -- Libera referencias SET NULL del propio evento.
    UPDATE public.events
    SET featured_request_id = NULL,
        projected_photo_id = NULL,
        projected_greeting_id = NULL,
        projected_karaoke_entry_id = NULL
    WHERE id = p_event_id;

    -- Elimina el evento y sus registros dependientes.
    DELETE FROM public.events
    WHERE id = p_event_id;

    RETURN jsonb_build_object(
        'ok', true,
        'event_name', v_event_name,
        'songs_processed', v_song_count
    );
END;
$$;

REVOKE ALL ON FUNCTION public.delete_event_permanently_v579(uuid, uuid)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.delete_event_permanently_v579(uuid, uuid)
TO service_role;


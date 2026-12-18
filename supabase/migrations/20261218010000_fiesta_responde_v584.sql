-- V5.84 La Fiesta Responde. Ejecutar solo despues de validar en entorno de prueba.
-- Esta migracion agrega configuracion y RPCs; no inicia celebraciones por si sola.
ALTER TABLE public.events
 ADD COLUMN IF NOT EXISTS party_director_config jsonb NOT NULL
 DEFAULT '{"mode":"manual","interval_minutes":15,"thresholds":{"reactions":10,"votes":5,"approved_content":3}}'::jsonb,
 ADD COLUMN IF NOT EXISTS party_director_state jsonb NOT NULL
 DEFAULT '{"last_show_at":null,"show_id":null,"show_type":null}'::jsonb;
GRANT UPDATE (party_director_config) ON public.events TO authenticated;
-- No conceder UPDATE directo sobre party_director_state.

CREATE INDEX IF NOT EXISTS song_votes_recent_v584_idx ON public.song_votes (created_at DESC, request_id);
CREATE INDEX IF NOT EXISTS party_photos_approved_v584_idx ON public.party_photos (event_id, approved_at DESC) WHERE status='approved';
CREATE INDEX IF NOT EXISTS party_greetings_approved_v584_idx ON public.party_greetings (event_id, approved_at DESC) WHERE status='approved';

CREATE OR REPLACE FUNCTION public.get_party_energy_v584(p_event_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE
  v_active boolean; v_owner uuid;
  v_reactions bigint; v_votes bigint; v_photos bigint; v_greetings bigint;
  v_song uuid; v_title text; v_song_votes bigint;
BEGIN
  IF p_event_id IS NULL THEN RAISE EXCEPTION 'Evento requerido'; END IF;
  SELECT e.is_active,e.owner_id INTO v_active,v_owner
    FROM public.events e WHERE e.id=p_event_id;
  IF NOT FOUND OR NOT (coalesce(v_active,false) OR v_owner=(SELECT auth.uid())) THEN
    RAISE EXCEPTION 'Evento no autorizado' USING ERRCODE='42501';
  END IF;
  SELECT count(*) INTO v_reactions FROM public.song_reactions r
    WHERE r.event_id=p_event_id AND r.updated_at>=now()-interval '5 minutes';
  SELECT count(*) INTO v_votes FROM public.song_votes v
    JOIN public.song_requests r ON r.id=v.request_id
    WHERE r.event_id=p_event_id AND r.status <> 'rejected'::public.request_status
      AND v.created_at>=now()-interval '5 minutes';
  SELECT count(*) INTO v_photos FROM public.party_photos p
    WHERE p.event_id=p_event_id AND p.status='approved'
      AND p.approved_at>=now()-interval '5 minutes';
  SELECT count(*) INTO v_greetings FROM public.party_greetings g
    WHERE g.event_id=p_event_id AND g.status='approved'
      AND g.approved_at>=now()-interval '5 minutes';
  SELECT r.id,r.title,count(*) INTO v_song,v_title,v_song_votes
    FROM public.song_votes v JOIN public.song_requests r ON r.id=v.request_id
    WHERE r.event_id=p_event_id AND r.status <> 'rejected'::public.request_status
      AND v.created_at>=now()-interval '5 minutes'
    GROUP BY r.id,r.title ORDER BY count(*) DESC,r.id LIMIT 1;
  RETURN jsonb_build_object('reactions',v_reactions,'votes',v_votes,
    'photos',v_photos,'greetings',v_greetings,
    'approved_content',v_photos+v_greetings,
    'top_song_id',v_song,'top_song_title',v_title,
    'top_song_votes',coalesce(v_song_votes,0));
END;
$fn$;
REVOKE ALL ON FUNCTION public.get_party_energy_v584(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_party_energy_v584(uuid) TO anon,authenticated;

CREATE OR REPLACE FUNCTION public.trigger_party_show_v584(
  p_event_id uuid,p_type text,p_automatic boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE
  e public.events%ROWTYPE; c jsonb; s jsonb;
  v_mode text; v_thresholds jsonb; v_energy jsonb;
  v_reactions integer; v_votes integer; v_content integer; v_interval integer;
  v_last timestamptz; v_now timestamptz; v_id text;
BEGIN
  IF p_event_id IS NULL OR p_type IS NULL OR p_type NOT IN ('energy','song','guests') THEN
    RAISE EXCEPTION 'Solicitud invalida';
  END IF;
  -- El bloqueo serializa activaciones de varias sesiones DJ para el mismo evento.
  SELECT * INTO e FROM public.events WHERE id=p_event_id FOR UPDATE;
  IF NOT FOUND OR e.owner_id IS DISTINCT FROM (SELECT auth.uid()) OR NOT EXISTS (
    SELECT 1 FROM public.dj_access d
    WHERE d.user_id=(SELECT auth.uid()) AND d.is_active=true
      AND d.role IN ('admin','dj')
  ) THEN RAISE EXCEPTION 'DJ no autorizado' USING ERRCODE='42501'; END IF;
  c=coalesce(e.party_director_config,'{}'::jsonb);
  s=coalesce(e.party_director_state,'{}'::jsonb);
  v_mode=coalesce(c->>'mode','manual');
  IF v_mode NOT IN ('manual','auto') OR (p_automatic AND v_mode<>'auto') THEN
    RAISE EXCEPTION 'Director no habilitado';
  END IF;
  v_thresholds=CASE WHEN jsonb_typeof(c->'thresholds')='object' THEN c->'thresholds' ELSE '{}'::jsonb END;
  -- Acepta solamente enteros decimales no negativos; limita los umbrales.
  v_reactions=CASE WHEN (v_thresholds->>'reactions') ~ '^[0-9]{1,4}$'
    THEN greatest(5,least(100,(v_thresholds->>'reactions')::integer)) ELSE 10 END;
  v_votes=CASE WHEN (v_thresholds->>'votes') ~ '^[0-9]{1,4}$'
    THEN greatest(3,least(50,(v_thresholds->>'votes')::integer)) ELSE 5 END;
  v_content=CASE WHEN (v_thresholds->>'approved_content') ~ '^[0-9]{1,4}$'
    THEN greatest(1,least(20,(v_thresholds->>'approved_content')::integer)) ELSE 3 END;
  v_interval=CASE WHEN (c->>'interval_minutes') ~ '^[0-9]{1,4}$'
    THEN greatest(5,least(60,(c->>'interval_minutes')::integer)) ELSE 15 END;
  IF p_automatic THEN
    v_energy=public.get_party_energy_v584(p_event_id);
    IF (p_type='energy' AND coalesce((v_energy->>'reactions')::bigint,0)<v_reactions)
      OR (p_type='song' AND coalesce((v_energy->>'top_song_votes')::bigint,0)<v_votes)
      OR (p_type='guests' AND coalesce((v_energy->>'approved_content')::bigint,0)<v_content)
    THEN RETURN jsonb_build_object('accepted',false,'reason','insufficient_activity'); END IF;
  END IF;
  v_now=clock_timestamp();
  IF (s->>'last_show_at') ~ '^\d{4}-\d{2}-\d{2}' THEN
    v_last=(s->>'last_show_at')::timestamptz;
  ELSE v_last=NULL; END IF;
  IF v_last IS NOT NULL AND v_last > v_now - make_interval(secs=>
    CASE WHEN p_automatic THEN v_interval*60 ELSE 5 END) THEN
    RETURN jsonb_build_object('accepted',false,'reason','cooldown');
  END IF;
  v_id=md5(random()::text||v_now::text||p_event_id::text);
  s=jsonb_build_object('last_show_at',v_now,'show_id',v_id,
    'show_type',p_type,'automatic',p_automatic);
  UPDATE public.events SET party_director_state=s WHERE id=p_event_id;
  RETURN jsonb_build_object('accepted',true,'state',s);
END;
$fn$;
REVOKE ALL ON FUNCTION public.trigger_party_show_v584(uuid,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.trigger_party_show_v584(uuid,text,boolean) TO authenticated;

-- PIDE TU TEMA V5.88: ejecutar una vez en Supabase SQL Editor.
-- Se conservan controles existentes y ambos modos OFF por defecto.
BEGIN;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS photo_auto_approve_v588 boolean NOT NULL DEFAULT false;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS photo_auto_project_v588 boolean NOT NULL DEFAULT false;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS photo_auto_seconds_v588 integer NOT NULL DEFAULT 15;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS photo_manual_until_v588 timestamptz;
ALTER TABLE public.events ADD CONSTRAINT photo_auto_seconds_v588_check CHECK (photo_auto_seconds_v588 IN (10,15,20,30));
ALTER TABLE public.party_photos ADD COLUMN IF NOT EXISTS photo_auto_shown_at_v588 timestamptz;

CREATE OR REPLACE FUNCTION public.get_photo_auto_v588(p_event_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE e record;
BEGIN
 PERFORM public.require_active_dj();
 SELECT photo_auto_approve_v588,photo_auto_project_v588,photo_auto_seconds_v588 INTO e FROM public.events WHERE id=p_event_id AND owner_id=auth.uid();
 IF NOT FOUND THEN RAISE EXCEPTION 'not_owner'; END IF;
 RETURN jsonb_build_object('auto_approve',e.photo_auto_approve_v588,'auto_project',e.photo_auto_project_v588,'seconds',e.photo_auto_seconds_v588);
END $$;
CREATE OR REPLACE FUNCTION public.set_photo_auto_v588(p_event_id uuid,p_auto_approve boolean,p_auto_project boolean,p_seconds integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE was_project boolean;
BEGIN
 PERFORM public.require_active_dj();
 IF p_seconds NOT IN (10,15,20,30) THEN RAISE EXCEPTION 'invalid_seconds'; END IF;
 SELECT photo_auto_project_v588 INTO was_project FROM public.events WHERE id=p_event_id AND owner_id=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_owner'; END IF;
 UPDATE public.events SET photo_auto_approve_v588=p_auto_approve,photo_auto_project_v588=p_auto_project,photo_auto_seconds_v588=p_seconds WHERE id=p_event_id;
 IF p_auto_project AND NOT was_project THEN
   UPDATE public.party_photos SET photo_auto_shown_at_v588=NULL WHERE event_id=p_event_id AND status='approved';
 END IF;
 RETURN jsonb_build_object('auto_approve',p_auto_approve,'auto_project',p_auto_project,'seconds',p_seconds);
END $$;

CREATE OR REPLACE FUNCTION public.register_party_photo_v5301(p_round_id uuid,p_visitor_id text,p_storage_path text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE ev uuid;x uuid;lim integer;used_count bigint;auto_mode boolean;
BEGIN
 SELECT r.event_id INTO ev FROM public.party_social_rounds r WHERE r.id=p_round_id AND r.kind='photo' AND r.status='active';
 IF ev IS NULL THEN RAISE EXCEPTION 'photo_round_closed'; END IF;
 IF nullif(btrim(p_visitor_id),'') IS NULL THEN RAISE EXCEPTION 'invalid_visitor'; END IF;
 IF p_storage_path IS NULL OR left(p_storage_path,length(ev::text||'/'||p_round_id::text||'/'))<>ev::text||'/'||p_round_id::text||'/' THEN RAISE EXCEPTION 'invalid_photo_path'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(ev::text||':'||p_visitor_id,0));
 SELECT max_photos_per_guest,photo_auto_approve_v588 INTO lim,auto_mode FROM public.events WHERE id=ev;
 SELECT count(*) INTO used_count FROM public.party_photos WHERE event_id=ev AND visitor_id=p_visitor_id AND status IN ('pending','approved');
 IF lim IS NOT NULL AND used_count>=lim THEN RAISE EXCEPTION 'photo_limit_reached'; END IF;
 INSERT INTO public.party_photos(round_id,event_id,visitor_id,storage_path,status,approved_at)
 VALUES(p_round_id,ev,p_visitor_id,p_storage_path,CASE WHEN auto_mode THEN 'approved' ELSE 'pending' END,CASE WHEN auto_mode THEN now() ELSE NULL END) RETURNING id INTO x;
 RETURN x;
END $$;

-- Conserva proyeccion manual, con prioridad por su duracion.
CREATE OR REPLACE FUNCTION public.project_party_photo_v5302(p_event_id uuid,p_photo_id uuid,p_seconds integer DEFAULT 15) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE until_time timestamptz;
BEGIN
 PERFORM public.require_active_dj();
 IF NOT EXISTS(SELECT 1 FROM public.events WHERE id=p_event_id AND owner_id=auth.uid()) THEN RAISE EXCEPTION 'not_owner'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.party_photos WHERE id=p_photo_id AND event_id=p_event_id AND status='approved') THEN RAISE EXCEPTION 'photo_not_approved'; END IF;
 until_time=now()+make_interval(secs=>greatest(5,least(60,p_seconds)));
 UPDATE public.events SET projected_photo_id=p_photo_id,projected_photo_until=until_time,photo_manual_until_v588=until_time WHERE id=p_event_id;
END $$;

CREATE OR REPLACE FUNCTION public.tick_photo_auto_v588(p_event_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE e record;chosen uuid;
BEGIN
 PERFORM public.require_active_dj();
 SELECT * INTO e FROM public.events WHERE id=p_event_id AND owner_id=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_owner'; END IF;
 IF NOT e.photo_auto_project_v588 OR NOT e.is_active OR e.is_closed THEN RETURN jsonb_build_object('projected',false); END IF;
 IF e.photo_manual_until_v588>now() OR e.projected_photo_until>now() THEN RETURN jsonb_build_object('projected',false); END IF;
 SELECT id INTO chosen FROM public.party_photos WHERE event_id=p_event_id AND status='approved' AND photo_auto_shown_at_v588 IS NULL ORDER BY created_at,id LIMIT 1 FOR UPDATE;
 IF chosen IS NULL THEN RETURN jsonb_build_object('projected',false); END IF;
 UPDATE public.party_photos SET photo_auto_shown_at_v588=now() WHERE id=chosen;
 UPDATE public.events SET projected_photo_id=chosen,projected_photo_until=now()+make_interval(secs=>e.photo_auto_seconds_v588) WHERE id=p_event_id;
 RETURN jsonb_build_object('projected',true,'photo_id',chosen);
END $$;
REVOKE ALL ON FUNCTION public.get_photo_auto_v588(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_photo_auto_v588(uuid,boolean,boolean,integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.tick_photo_auto_v588(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_photo_auto_v588(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_photo_auto_v588(uuid,boolean,boolean,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.tick_photo_auto_v588(uuid) TO authenticated;
COMMIT;
-- Verificacion: SELECT proname FROM pg_proc WHERE proname LIKE '%photo_auto_v588';

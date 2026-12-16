-- V5.80 Ranking musical global (solo lectura, datos anonimos)
CREATE OR REPLACE FUNCTION public.get_global_ranking_v580(p_limit int DEFAULT 20)
RETURNS TABLE(title text, artist text, total_requests bigint, total_votes bigint,
              artwork_url text, external_track_id text, source text, external_url text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
WITH live AS (
  SELECT lower(trim(r.title)) || '|' || lower(trim(coalesce(r.artist, ''))) AS k,
         min(trim(r.title)) AS t, min(nullif(trim(r.artist), '')) AS a,
         count(*)::bigint AS req, coalesce(sum(r.votes), 0)::bigint AS vot,
         max(r.artwork_url) AS art, max(r.external_track_id) AS ext,
         max(r.source) AS src, max(r.external_url) AS url
  FROM public.song_requests r
  WHERE trim(r.title) <> ''
  GROUP BY 1
), hist AS (
  SELECT h.song_key, h.title, h.artist, h.total_requests, h.total_votes,
         NULL::text, NULL::text, NULL::text, NULL::text
  FROM public.music_ranking_history h
), allrows AS (
  SELECT * FROM live UNION ALL SELECT * FROM hist
)
SELECT min(x.t), min(x.a), sum(x.req)::bigint, sum(x.vot)::bigint,
       max(x.art), max(x.ext), max(x.src), max(x.url)
FROM allrows x
GROUP BY x.k
ORDER BY 3 DESC, 4 DESC, 1
LIMIT least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

REVOKE ALL ON FUNCTION public.get_global_ranking_v580(int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_global_ranking_v580(int) TO anon, authenticated, service_role;

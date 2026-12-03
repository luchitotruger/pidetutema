'use strict';
/* =====================================================================
   V5.58.2 · "¡SALISTE EN PANTALLA!" DESDE CUALQUIER BOTÓN DE PROYECTAR
   Corrige: V5.55/V5.58 solo buscaban al invitado entre los PENDIENTES
   de la Bandeja. Si la foto ya estaba aprobada o se proyectaba desde la
   sección antigua, no se encontraba su visitor_id y no se avisaba.
   Ahora consulta a Supabase (todos los estados) y funciona con:
   - Bandeja 📥 (🎬)          - 📸 Fotos aprobadas (🎬 Proyectar)
   - 💌 Saludos aprobados     - 💞 Dedicatorias (🎬 Proyectar)
   - 🎥 Videos (🖥️ Proyectar)
   ===================================================================== */
(() => {
  window.__V5582 = true; // desactiva los detectores antiguos de V5.55 y V5.58

  const api = () => window.PIDE_TU_TEMA_EXPRESS || {};
  const inbox = () => window.PIDE_TU_TEMA_INBOX || {};
  const isDj = () => !!api().isDj?.();
  const LIMIT_MS = 5 * 60 * 1000;
  const lastPush = new Map();

  const TEXT = { photo: 'Tu foto', video: 'Tu video', greeting: 'Tu saludo', dedication: 'Tu dedicatoria' };

  const db = () => window.__PTT_DB;
  const ev = () => inbox().eventId?.() || window.PIDE_TU_TEMA_BRIDGE?.getEventId?.();

  async function token() {
    const { data } = await db().auth.getSession();
    return data?.session?.access_token || null;
  }

  /* ---------- Buscar al dueño del contenido (cualquier estado) ---------- */
  async function visitorOf(kind, id) {
    const same = x => String(x.id) === String(id);
    try {
      if (kind === 'photo') {
        const { data } = await db().rpc('get_party_photos_v5301', { p_event_id: ev(), p_moderation: true });
        return (data || []).find(same)?.visitor_id || null;
      }
      if (kind === 'greeting') {
        const { data } = await db().rpc('get_party_greetings_v5311', { p_event_id: ev(), p_moderation: true });
        return (data || []).find(same)?.visitor_id || null;
      }
      if (kind === 'dedication') {
        const { data } = await db().rpc('get_music_dedications_v545', {
          p_event_id: ev(),
          p_visitor_id: window.PIDE_TU_TEMA_BRIDGE?.getVisitorToken?.() || null,
          p_moderation: true
        });
        return (data || []).find(same)?.visitor_id || null;
      }
      if (kind === 'video') {
        const t = await token();
        const { data } = await db().functions.invoke('manage-party-media', {
          headers: t ? { Authorization: `Bearer ${t}` } : {},
          body: { event_id: ev(), kind: 'video', action: 'list' }
        });
        return (data?.items || []).find(same)?.visitor_id || null;
      }
    } catch (e) {
      console.warn('V5.58.2 búsqueda:', e?.message);
    }
    return null;
  }

  /* ---------- Avisar: en la app (V5.55) + Push (V5.58) ---------- */
  async function notify(kind, id) {
    const v = await visitorOf(kind, id);
    if (!v) { console.warn(`V5.58.2: ${kind} ${id} sin visitor_id; no se avisa.`); return; }

    // 1) Celebración dentro de la app
    try {
      const cur = api().getHubOptions?.() || {};
      await api().saveHubOptions({
        ...cur,
        spotlight: { v, kind, at: new Date().toISOString() },
        updated_at: new Date().toISOString()
      });
    } catch (e) { console.warn('V5.58.2 spotlight:', e?.message); }

    // 2) Push (máx. 1 cada 5 min por invitado)
    if (Date.now() - (lastPush.get(v) || 0) < LIMIT_MS) {
      console.info('V5.58.2: Push omitido por límite antispam (5 min).');
      return;
    }
    lastPush.set(v, Date.now());
    try {
      const t = await token();
      if (!t) return;
      const body = {
        event_id: ev(),
        target_visitor_id: v,
        notification_type: 'on_screen',
        title: '📺 ¡Saliste en pantalla!',
        message: `${TEXT[kind] || 'Tu contenido'} está en la pantalla ahora mismo. ¡Mira! 👀`,
        priority: 'important',
        duration_seconds: 10,
        sound_enabled: true
      };
      let { data, error } = await db().functions.invoke('send-event-push', { headers: { Authorization: `Bearer ${t}` }, body });
      if (error || data?.ok === false) {
        const { notification_type, ...rest } = body; // respaldo sin tipo
        ({ data, error } = await db().functions.invoke('send-event-push', { headers: { Authorization: `Bearer ${t}` }, body: rest }));
      }
      console.info('V5.58.2 Push:', error ? error.message : data);
    } catch (e) { console.warn('V5.58.2 Push:', e?.message); }
  }

  /* ---------- Detectar cualquier botón de proyectar ---------- */
  function detect(target) {
    let b;
    if ((b = target.closest('[data-v554="project"]'))) return [b.dataset.k, b.dataset.id];
    if ((b = target.closest('[data-project-photo]'))) return ['photo', b.dataset.projectPhoto];
    if ((b = target.closest('[data-greeting-project]'))) return ['greeting', b.dataset.greetingProject];
    if ((b = target.closest('[data-dedication-action="project"]'))) return ['dedication', b.dataset.id];
    if ((b = target.closest('[data-v5484-status="projected"]'))) return ['video', b.dataset.id];
    return null;
  }

  window.addEventListener('click', e => {
    if (!isDj()) return;
    const hit = detect(e.target);
    if (!hit || !hit[1]) return;
    setTimeout(() => notify(hit[0], hit[1]), 1500); // tras proyectar
  }, true);
})();

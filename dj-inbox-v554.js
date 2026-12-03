'use strict';
/* =====================================================================
   V5.54 · BANDEJA ÚNICA DE MODERACIÓN (Panel DJ)
   Fotos, videos, saludos y dedicatorias pendientes en una sola lista.
   Un toque: ✅ aprobar · 🎬 aprobar y proyectar · ❌ rechazar.
   Reutiliza las funciones de moderación existentes vía
   window.PIDE_TU_TEMA_INBOX (app.js) y la función manage-party-media.
   ===================================================================== */
(() => {
  const $ = id => document.getElementById(id);
  const inbox = () => window.PIDE_TU_TEMA_INBOX || {};
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  const KIND = {
    photo: ['📸', 'Foto'],
    video: ['🎥', 'Video'],
    greeting: ['💌', 'Saludo'],
    dedication: ['💞', 'Dedicatoria']
  };

  const photoUrls = new Map();   // cache de URLs firmadas por id
  let videos = [];
  let busy = false;
  let loading = false;
  let collapsed = false;

  /* ---------- Videos (manage-party-media) ---------- */
  async function videoCall(body) {
    const db = window.__PTT_DB;
    if (!db) throw new Error('Supabase no disponible.');
    const { data: s } = await db.auth.getSession();
    const token = s?.session?.access_token;
    const { data, error } = await db.functions.invoke('manage-party-media', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body
    });
    if (error) throw error;
    if (!data?.ok) throw new Error(data?.error || 'Error multimedia');
    return data;
  }

  async function loadVideos() {
    const ev = inbox().eventId?.();
    if (!ev) { videos = []; return; }
    try {
      const d = await videoCall({ event_id: ev, kind: 'video', action: 'list' });
      videos = (d.items || []).filter(x => x.status === 'pending');
    } catch {
      videos = [];
    }
  }

  async function videoStatus(id, status) {
    await videoCall({ event_id: inbox().eventId?.(), kind: 'video', action: 'status', id, status });
    $('v5484Refresh')?.click(); // refresca el panel de video existente
  }

  /* ---------- Construir lista unificada ---------- */
  async function items() {
    const p = inbox().pending?.() || {};
    const list = [];

    for (const x of p.photos || []) {
      if (!photoUrls.has(x.id)) {
        try { photoUrls.set(x.id, await inbox().signPhoto(x.storage_path)); } catch {}
      }
      list.push({ kind: 'photo', id: x.id, at: x.created_at, who: x.display_name || x.sender_name || 'Invitado', media: photoUrls.get(x.id) });
    }

    for (const x of videos) {
      list.push({ kind: 'video', id: x.id, at: x.created_at, who: x.display_name || 'Invitado', media: x.url, meta: `${Number(x.duration_seconds || 0).toFixed(0)} s` });
    }

    for (const x of p.greetings || []) {
      list.push({ kind: 'greeting', id: x.id, at: x.created_at, who: x.sender_name || 'Anónimo', title: `Para ${x.recipient || ''}`, text: x.message });
    }

    for (const x of p.dedications || []) {
      list.push({ kind: 'dedication', id: x.id, at: x.created_at, who: x.sender_name || 'Anónimo', title: `${x.song_title || ''}${x.song_artist ? ' · ' + x.song_artist : ''} → ${x.recipient || ''}`, text: x.message });
    }

    // Más antiguo primero: nadie queda esperando al fondo
    return list.sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')));
  }

  /* ---------- Render ---------- */
  function ensurePanel() {
    const dj = $('dj');
    if (!dj || !inbox().isDj?.()) return null;
    let sec = $('v554Inbox');
    if (!sec) {
      sec = document.createElement('section');
      sec.id = 'v554Inbox';
      sec.className = 'card v554-inbox';
      dj.prepend(sec);
    }
    return sec;
  }

  function card(x) {
    const [icon, label] = KIND[x.kind];
    let body = '';
    if (x.kind === 'photo') {
      body = x.media ? `<img src="${esc(x.media)}" alt="Foto de invitado" loading="lazy">` : '<div class="v554-nomedia">📸</div>';
    } else if (x.kind === 'video') {
      body = `<video src="${esc(x.media || '')}" controls muted playsinline preload="metadata"></video>`;
    } else {
      body = `<div class="v554-text"><b>${esc(x.title)}</b><p>“${esc(x.text)}”</p></div>`;
    }
    return `
      <article class="v554-item v554-${x.kind}">
        <header><span>${icon} ${label}</span><small>${esc(x.who)}${x.meta ? ' · ' + esc(x.meta) : ''}</small></header>
        ${body}
        <div class="v554-actions">
          <button type="button" data-v554="approve" data-k="${x.kind}" data-id="${esc(x.id)}">✅ Aprobar</button>
          <button type="button" class="v554-go" data-v554="project" data-k="${x.kind}" data-id="${esc(x.id)}">🎬 Proyectar</button>
          <button type="button" class="v554-no" data-v554="reject" data-k="${x.kind}" data-id="${esc(x.id)}">❌</button>
        </div>
      </article>`;
  }

  async function render() {
    const sec = ensurePanel();
    if (!sec) return;
    const list = await items();
    const n = list.length;

    sec.innerHTML = `
      <div class="section-head">
        <div><small>V5.54 · MODERACIÓN RÁPIDA</small><h2>📥 Por aprobar <span class="v554-count ${n ? 'hot' : ''}">${n}</span></h2></div>
        <span class="v554-head-actions">
          <button type="button" class="icon-button" data-v554-refresh title="Actualizar">↻</button>
          <button type="button" class="icon-button" data-v554-toggle title="Mostrar / ocultar">${collapsed ? '▾' : '▴'}</button>
        </span>
      </div>
      <div class="v554-list" ${collapsed ? 'hidden' : ''}>
        ${n ? list.map(card).join('') : '<div class="summary-empty">✨ Todo al día. Sin contenido pendiente.</div>'}
      </div>
      <div id="v554Notice" class="notice"></div>`;
  }

  async function refresh(full = true) {
    if (loading || busy || !inbox().isDj?.()) return;
    loading = true;
    try {
      if (full) await Promise.allSettled([inbox().refresh?.(), loadVideos()]);
      await render();
    } finally {
      loading = false;
    }
  }

  /* ---------- Acciones ---------- */
  async function act(kind, id, action) {
    const api = inbox();
    if (kind === 'video') {
      if (action === 'reject') return videoStatus(id, 'rejected');
      await videoStatus(id, 'approved');
      if (action === 'project') await videoStatus(id, 'projected');
      return;
    }
    const k = api[kind];
    if (!k) throw new Error('Acción no disponible.');
    if (action === 'reject') return k.reject(id);
    await k.approve(id);
    if (action === 'project') await k.project(id);
  }

  document.addEventListener('click', async e => {
    if (e.target.closest('[data-v554-refresh]')) { refresh(true); return; }
    if (e.target.closest('[data-v554-toggle]')) { collapsed = !collapsed; render(); return; }

    const b = e.target.closest('[data-v554]');
    if (!b || busy) return;

    busy = true;
    const row = b.closest('.v554-item');
    row?.classList.add('v554-working');
    row?.querySelectorAll('button').forEach(x => { x.disabled = true; });

    try {
      await act(b.dataset.k, b.dataset.id, b.dataset.v554);
      row?.classList.add('v554-done');
    } catch (err) {
      const n = $('v554Notice');
      if (n) n.textContent = err?.message || 'No se pudo completar la acción.';
    } finally {
      busy = false;
      setTimeout(() => refresh(true), 350);
    }
  });

  /* ---------- Ciclo ---------- */
  function visible() {
    const dj = $('dj');
    return dj && !dj.hidden && document.visibilityState === 'visible';
  }

  function start() {
    setInterval(() => {
      if (!inbox().isDj?.()) return;
      if (!$('v554Inbox')) { refresh(true); return; }
      if (visible()) refresh(true);
    }, 12000);
    setTimeout(() => refresh(true), 1500);
  }

  document.readyState === 'loading'
    ? document.addEventListener('DOMContentLoaded', start)
    : start();
})();

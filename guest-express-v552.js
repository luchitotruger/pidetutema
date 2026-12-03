'use strict';
/* =====================================================================
   V5.52 · PAQUETE EXPRESS + CONTROL DEL HUB
   - 💌 Saludo Express
   - 💞 Dedicatoria Express (buscador musical)
   - 🎤 Karaoke Express (inscripción propia)
   - 🎙️ Mensaje de voz y ⭐ Calificar al DJ visibles en el Hub
   - 🎛️ Panel DJ: habilitar / deshabilitar opciones del Hub (en vivo)
   Reutiliza el bridge window.PIDE_TU_TEMA_EXPRESS definido en app.js.
   ===================================================================== */
(() => {
  const $ = id => document.getElementById(id);
  const api = () => window.PIDE_TU_TEMA_EXPRESS || {};
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  /* ---------- Opciones del Hub ---------- */
  const OPTIONS = [
    ['request', '🎵', 'Pedir canción', 'Elige tu próximo tema'],
    ['photo', '📸', 'Foto', 'Foto del Momento'],
    ['video', '🎥', 'Video', 'Graba hasta 8 segundos'],
    ['voice', '🎙️', 'Mensaje de voz', 'Graba 10 s para el DJ'],
    ['greeting', '💌', 'Saludo', 'Envía un mensaje'],
    ['dedication', '💞', 'Dedicar canción', 'Comparte una dedicatoria'],
    ['karaoke', '🎤', 'Karaoke', 'Inscríbete para cantar'],
    ['games', '🎮', 'Juegos', 'Participa en vivo'],
    ['ranking', '🔥', 'Ranking', 'Vota por tus favoritas'],
    ['rating', '⭐', 'Calificar al DJ', 'Tu opinión importa']
  ];

  const PRESETS = {
    party: { request: true, photo: true, video: true, voice: true, greeting: true, dedication: true, karaoke: true, games: true, ranking: true, rating: false },
    closing: { request: false, photo: true, video: true, voice: true, greeting: true, dedication: false, karaoke: false, games: false, ranking: true, rating: true }
  };

  function config() {
    const c = api().getHubOptions?.() || null;
    return {
      mode: c?.mode === 'closing' ? 'closing' : 'party',
      enabled: { ...PRESETS.party, ...(c?.enabled || {}) }
    };
  }

  /* ---------- Aplicar configuración al Hub del invitado ---------- */
  function applyHub() {
    const grid = document.querySelector('.v549-hub-grid');
    if (!grid) return;
    const { mode, enabled } = config();

    for (const [key, icon, title, sub] of OPTIONS) {
      let b = grid.querySelector(`[data-v549-action="${key}"]`);
      if (!b) {
        b = document.createElement('button');
        b.type = 'button';
        b.dataset.v549Action = key;
        b.innerHTML = `<span>${icon}</span><strong>${title}</strong><small>${sub}</small>`;
      }
      b.hidden = !enabled[key];
      b.classList.toggle('v552-featured', mode === 'closing' && key === 'rating');
      grid.appendChild(b); // reordena según OPTIONS
    }

    if (mode === 'closing') {
      const rating = grid.querySelector('[data-v549-action="rating"]');
      if (rating && !rating.hidden) grid.prepend(rating);
    }
  }

  function watchHub() {
    const content = $('mobileQuickContent');
    if (!content) return;
    new MutationObserver(() => {
      const grid = content.querySelector('.v549-hub-grid');
      if (grid && !grid.dataset.v552) {
        grid.dataset.v552 = '1';
        applyHub();
      }
    }).observe(content, { childList: true });
  }

  /* ---------- Utilidades de hoja inferior ---------- */
  function sheet(kicker, title, html) {
    $('mobileQuickKicker').textContent = kicker;
    $('mobileQuickTitle').textContent = title;
    $('mobileQuickContent').innerHTML = html;
    bindBack();
  }

  function closeSheet() {
    $('mobileQuickSheet')?.setAttribute('hidden', '');
    $('mobileQuickBackdrop')?.setAttribute('hidden', '');
    $('mobileBottomNav')?.classList.remove('sheet-open');
    $('mobileMiniPlayer')?.classList.remove('sheet-open');
  }

  function backToHub() {
    $('mobileContextAction')?.click(); // abre "¿Qué quieres hacer?"
  }

  function bindBack() {
    $('mobileQuickContent')?.querySelectorAll('[data-v552-back]')
      .forEach(b => { b.onclick = backToHub; });
  }

  function success(title, line, againLabel, againFn) {
    sheet('V5.52 · MODO EXPRESS', '✅ ¡Enviado!', `
      <div class="v551-success">
        <span>🎉</span>
        <strong>${esc(title)}</strong>
        <small>${esc(line)}</small>
        <p>El DJ lo revisará antes de mostrarlo en la fiesta.</p>
        <button class="primary" type="button" data-v552-again>${againLabel}</button>
        <button class="quick-sheet-footer" type="button" data-v552-back>← Volver a ¿Qué quieres hacer?</button>
      </div>`);
    $('mobileQuickContent').querySelector('[data-v552-again]').onclick = againFn;
  }

  function guestName() {
    return api().getGuestName?.() || '';
  }

  /* ---------- Buscador musical reutilizable ---------- */
  function searchBlock(prefix, placeholder) {
    return `
      <div class="v551-search v552-search-one">
        <input id="${prefix}Search" maxlength="100" autocomplete="off" placeholder="${placeholder}">
      </div>
      <div id="${prefix}Status" class="v551-status"></div>
      <div id="${prefix}Results" class="v551-results"></div>
      <div id="${prefix}Selected" class="v551-selected" hidden></div>`;
  }

  function mountSearch(prefix, onSelect, onClear) {
    const input = $(prefix + 'Search');
    const status = $(prefix + 'Status');
    const results = $(prefix + 'Results');
    const box = $(prefix + 'Selected');
    let seq = 0;
    let timer;

    function run() {
      const q = input.value.trim();
      if (q.length < 3) {
        seq++;
        results.innerHTML = '';
        status.textContent = q ? 'Escribe al menos 3 caracteres.' : '';
        return;
      }
      const my = ++seq;
      const cb = `v552It_${Date.now()}_${my}`;
      const s = document.createElement('script');
      status.textContent = 'Buscando canciones…';

      const t = setTimeout(() => {
        clean();
        if (my === seq) status.textContent = 'La búsqueda tardó demasiado. Intenta nuevamente.';
      }, 8000);

      function clean() {
        clearTimeout(t);
        try { delete window[cb]; } catch {}
        s.remove();
      }

      window[cb] = data => {
        clean();
        if (my !== seq) return;
        const seen = new Set();
        const list = [];
        for (const x of data?.results || []) {
          const k = `${x.trackName}|${x.artistName}`.toLowerCase();
          if (!seen.has(k)) { seen.add(k); list.push(x); }
        }
        const items = list.slice(0, 6);
        status.textContent = items.length ? 'Toca la canción correcta.' : 'Sin resultados.';
        results.innerHTML = items.map((x, i) => `
          <button type="button" class="v551-result" data-i="${i}">
            <img src="${esc((x.artworkUrl100 || '').replace('100x100', '200x200'))}" alt="">
            <span><strong>${esc(x.trackName)}</strong><small>${esc(x.artistName)}</small></span>
            <b>＋</b>
          </button>`).join('');

        results.querySelectorAll('[data-i]').forEach(b => {
          b.onclick = () => {
            const x = items[Number(b.dataset.i)];
            const song = {
              title: x.trackName,
              artist: x.artistName,
              artwork_url: (x.artworkUrl100 || '').replace('100x100', '300x300'),
              external_track_id: String(x.trackId || ''),
              external_url: x.trackViewUrl || ''
            };
            // Regla UX: al elegir, la lista desaparece y queda visible la selección
            results.innerHTML = '';
            input.value = '';
            status.textContent = '✓ Canción seleccionada';
            box.hidden = false;
            box.innerHTML = `
              <img src="${esc(song.artwork_url)}" alt="">
              <span><small>CANCIÓN SELECCIONADA</small><strong>${esc(song.title)}</strong><em>${esc(song.artist)}</em></span>
              <button type="button" aria-label="Cambiar canción">×</button>`;
            box.querySelector('button').onclick = () => {
              box.hidden = true;
              status.textContent = 'Busca otra canción.';
              onClear();
              input.focus();
            };
            onSelect(song);
          };
        });
      };

      s.onerror = () => {
        clean();
        if (my === seq) status.textContent = 'No fue posible consultar el catálogo musical.';
      };
      s.src = `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&country=CL&media=music&entity=song&limit=8&lang=en_us&callback=${encodeURIComponent(cb)}`;
      document.body.appendChild(s);
    }

    input.oninput = () => {
      clearTimeout(timer);
      timer = setTimeout(run, 350);
    };
  }

  /* ---------- 💌 Saludo Express ---------- */
  function openGreeting() {
    let type = 'greeting';
    sheet('V5.52 · MODO EXPRESS', '💌 Envía un saludo', `
      <div class="v551-express">
        <div class="v552-chips">
          <button type="button" class="active" data-t="greeting">💌 Saludo</button>
          <button type="button" data-t="dedication">❤️ Dedicatoria</button>
          <button type="button" data-t="celebration">🎂 Celebración</button>
        </div>
        <input id="v552GTo" maxlength="40" placeholder="¿Para quién?">
        <textarea id="v552GMsg" maxlength="180" rows="3" placeholder="Escribe tu saludo…"></textarea>
        <input id="v552GFrom" maxlength="40" placeholder="De quién / mesa (opcional)" value="${esc(guestName())}">
        <div id="v552GStatus" class="v551-status"></div>
        <button id="v552GSend" class="primary" type="button">💌 ENVIAR SALUDO</button>
        <button class="quick-sheet-footer" type="button" data-v552-back>← Volver</button>
      </div>`);

    $('mobileQuickContent').querySelectorAll('[data-t]').forEach(b => {
      b.onclick = () => {
        type = b.dataset.t;
        $('mobileQuickContent').querySelectorAll('[data-t]')
          .forEach(x => x.classList.toggle('active', x === b));
      };
    });

    $('v552GSend').onclick = async () => {
      const to = $('v552GTo').value.trim();
      const msg = $('v552GMsg').value.trim();
      const from = $('v552GFrom').value.trim();
      const status = $('v552GStatus');
      if (!to || !msg) { status.textContent = 'Completa destinatario y saludo.'; return; }
      const btn = $('v552GSend');
      btn.disabled = true;
      btn.textContent = 'ENVIANDO…';
      try {
        await api().sendGreeting(type, to, msg, from);
        success('Saludo enviado', `Para ${to}`, '💌 ENVIAR OTRO', openGreeting);
      } catch (e) {
        btn.disabled = false;
        btn.textContent = '💌 ENVIAR SALUDO';
        status.textContent = e?.message || 'No se pudo enviar el saludo.';
      }
    };

    setTimeout(() => $('v552GTo')?.focus(), 100);
  }

  /* ---------- 💞 Dedicatoria Express ---------- */
  function openDedication() {
    let song = null;
    sheet('V5.52 · MODO EXPRESS', '💞 Dedica una canción', `
      <div class="v551-express">
        <input id="v552DTo" maxlength="60" placeholder="¿Para quién es?">
        ${searchBlock('v552D', '🔎 Canción o artista')}
        <textarea id="v552DMsg" maxlength="240" rows="3" placeholder="Escribe tu mensaje ❤️"></textarea>
        <input id="v552DFrom" maxlength="60" placeholder="De quién / mesa (opcional)" value="${esc(guestName())}">
        <div id="v552DSendStatus" class="v551-status"></div>
        <button id="v552DSend" class="primary" type="button">💞 ENVIAR DEDICATORIA</button>
        <button class="quick-sheet-footer" type="button" data-open-full="musicDedicationGuest">✍️ No encuentro la canción · formulario completo</button>
        <button class="quick-sheet-footer" type="button" data-v552-back>← Volver</button>
      </div>`);

    mountSearch('v552D', s => { song = s; }, () => { song = null; });

    $('v552DSend').onclick = async () => {
      const to = $('v552DTo').value.trim();
      const msg = $('v552DMsg').value.trim();
      const from = $('v552DFrom').value.trim();
      const status = $('v552DSendStatus');
      if (!to || !msg || !song) { status.textContent = 'Completa destinatario, canción y mensaje.'; return; }
      const btn = $('v552DSend');
      btn.disabled = true;
      btn.textContent = 'ENVIANDO…';
      try {
        await api().sendDedication(song, to, msg, from);
        success('Dedicatoria enviada', `${song.title} · para ${to}`, '💞 DEDICAR OTRA', openDedication);
      } catch (e) {
        btn.disabled = false;
        btn.textContent = '💞 ENVIAR DEDICATORIA';
        status.textContent = e?.message || 'No se pudo enviar la dedicatoria.';
      }
    };

    setTimeout(() => $('v552DTo')?.focus(), 100);
  }

  /* ---------- 🎤 Karaoke Express ---------- */
  function openKaraoke() {
    const k = api().getKaraoke?.() || {};

    if (!k.open) {
      sheet('KARAOKE', '🎤 Karaoke', `
        <div class="v551-success">
          <span>🎤</span>
          <strong>${k.active ? 'Inscripciones cerradas' : 'El Karaoke aún no está abierto'}</strong>
          <p>${k.active
            ? 'El Karaoke está en curso. Puedes ver el ranking y valorar a los cantantes.'
            : 'Cuando el DJ abra el Karaoke podrás inscribirte desde aquí.'}</p>
          ${k.active ? '<button class="primary" type="button" data-open-full="karaokeGuestCard">⭐ VER KARAOKE</button>' : ''}
          <button class="quick-sheet-footer" type="button" data-v552-back>← Volver</button>
        </div>`);
      return;
    }

    if ((k.used || 0) >= (k.limit || 10)) {
      sheet('KARAOKE', '🎤 Karaoke', `
        <div class="v551-success">
          <span>🎤</span>
          <strong>Llegaste al máximo de participaciones</strong>
          <p>Puedes seguir valorando a los cantantes.</p>
          <button class="primary" type="button" data-open-full="karaokeGuestCard">⭐ VER KARAOKE</button>
          <button class="quick-sheet-footer" type="button" data-v552-back>← Volver</button>
        </div>`);
      return;
    }

    let song = null;
    sheet('V5.52 · MODO EXPRESS', '🎤 Quiero cantar', `
      <div class="v551-express">
        <input id="v552KSinger" maxlength="50" placeholder="¿Quién cantará?" value="${esc(guestName())}">
        ${searchBlock('v552K', '🔎 Canción para cantar')}
        <div class="v552-usage">🎤 Participaciones: ${k.used || 0} / ${k.limit || 10}</div>
        <div id="v552KSendStatus" class="v551-status"></div>
        <button id="v552KSend" class="primary" type="button">🎤 INSCRIBIRME</button>
        <button class="quick-sheet-footer" type="button" data-open-full="karaokeGuestCard">🎉 Proponer a otra persona · formulario completo</button>
        <button class="quick-sheet-footer" type="button" data-v552-back>← Volver</button>
      </div>`);

    mountSearch('v552K', s => { song = s; }, () => { song = null; });

    $('v552KSend').onclick = async () => {
      const singer = $('v552KSinger').value.trim();
      const status = $('v552KSendStatus');
      if (!singer) { status.textContent = 'Ingresa el nombre de quien cantará.'; return; }
      if (!song) { status.textContent = 'Busca y selecciona una canción.'; return; }
      const btn = $('v552KSend');
      btn.disabled = true;
      btn.textContent = 'ENVIANDO…';
      try {
        await api().sendKaraoke(singer, song);
        success('¡Inscripción enviada!', `${singer} · ${song.title}`, '🎤 VER KARAOKE', () => {
          closeSheet();
          $('karaokeGuestCard')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      } catch (e) {
        btn.disabled = false;
        btn.textContent = '🎤 INSCRIBIRME';
        status.textContent = e?.message || 'No se pudo inscribir.';
      }
    };
  }

  /* ---------- 🎙️ Voz y ⭐ Calificación ---------- */
  function flashTo(el) {
    if (!el) return false;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.remove('v552-flash');
    void el.offsetWidth;
    el.classList.add('v552-flash');
    return true;
  }

  function openVoice() {
    closeSheet();
    const target = $('v548VoiceRecord')?.closest('article');
    if (!flashTo(target)) alert('El mensaje de voz todavía no está disponible.');
  }

  function openRating() {
    closeSheet();
    if (!flashTo($('djFeedbackCard'))) alert('La calificación todavía no está disponible.');
  }

  /* ---------- Interceptor de acciones del Hub ---------- */
  const HANDLERS = {
    greeting: openGreeting,
    dedication: openDedication,
    karaoke: openKaraoke,
    voice: openVoice,
    rating: openRating
  };

  window.addEventListener('click', e => {
    const b = e.target.closest('.v549-hub-grid [data-v549-action]');
    if (!b) return;
    const fn = HANDLERS[b.dataset.v549Action];
    if (!fn) return; // request, photo, video, games, ranking siguen como antes
    e.preventDefault();
    e.stopImmediatePropagation();
    fn();
  }, true);

  /* ---------- 🎛️ Panel DJ: Opciones del Hub ---------- */
  let draftMode = 'party';

  function renderDjPanel() {
    const dj = $('dj');
    if (!dj || !api().isDj?.() || !api().hasEvent?.()) return;

    let sec = $('v552HubPanel');
    if (!sec) {
      sec = document.createElement('section');
      sec.id = 'v552HubPanel';
      sec.className = 'card v552-panel';
      const anchor = $('djAnnouncementPanel');
      if (anchor) anchor.before(sec); else dj.appendChild(sec);
    }

    const { mode, enabled } = config();
    draftMode = mode;

    sec.innerHTML = `
      <div class="section-head"><div><small>V5.52 · EXPERIENCIA DEL INVITADO</small><h2>🎛️ Opciones del Hub</h2></div></div>
      <p class="muted">Elige qué ve el invitado en “¿Qué quieres hacer?”. Los cambios llegan en vivo a los celulares.</p>
      <div class="v552-presets">
        <button type="button" class="tool-button" data-v552-preset="party">🎉 MODO FIESTA</button>
        <button type="button" class="tool-button" data-v552-preset="closing">🏁 MODO CIERRE</button>
      </div>
      <div class="v552-toggles">
        ${OPTIONS.map(([key, icon, title]) => `
          <label><input type="checkbox" data-v552-key="${key}" ${enabled[key] ? 'checked' : ''}> ${icon} ${title}</label>`).join('')}
      </div>
      <div class="v552-mode">Modo actual: <b>${mode === 'closing' ? '🏁 Cierre (⭐ Calificar destacado)' : '🎉 Fiesta'}</b></div>
      <button type="button" class="primary" data-v552-save>💾 GUARDAR Y PUBLICAR</button>
      <div id="v552Notice" class="notice"></div>`;

    sec.querySelectorAll('[data-v552-preset]').forEach(b => {
      b.onclick = () => {
        draftMode = b.dataset.v552Preset;
        const p = PRESETS[draftMode];
        sec.querySelectorAll('[data-v552-key]').forEach(c => { c.checked = !!p[c.dataset.v552Key]; });
        save(sec);
      };
    });

    sec.querySelector('[data-v552-save]').onclick = () => save(sec);
  }

  async function save(sec) {
    const enabled = {};
    sec.querySelectorAll('[data-v552-key]').forEach(c => { enabled[c.dataset.v552Key] = c.checked; });
    const notice = $('v552Notice');
    if (!Object.values(enabled).some(Boolean)) {
      notice.textContent = 'Deja al menos una opción habilitada.';
      return;
    }
    notice.textContent = 'Publicando…';
    try {
      await api().saveHubOptions({ mode: draftMode, enabled, updated_at: new Date().toISOString() });
      renderDjPanel();
      $('v552Notice').textContent = '✅ Publicado. Los invitados ya ven la nueva configuración.';
    } catch (e) {
      notice.textContent = e?.message || 'No se pudo guardar.';
    }
  }

  /* ---------- Refresco en vivo (llamado desde app.js) ---------- */
  window.PIDE_TU_TEMA_HUB_REFRESH = () => {
    applyHub();
    if ($('v552HubPanel')) renderDjPanel();
  };

  function start() {
    watchHub();
    applyHub();
    setInterval(() => {
      if (!$('v552HubPanel')) renderDjPanel();
    }, 1500);
  }

  document.readyState === 'loading'
    ? document.addEventListener('DOMContentLoaded', start)
    : start();
})();

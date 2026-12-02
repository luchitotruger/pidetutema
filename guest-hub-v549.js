'use strict';

// V5.49 Nuevo Hub del Invitado.
// Reutiliza las funcionalidades existentes. No duplica cargas ni lógica multimedia.
(() => {
  function closeHub() {
    document.getElementById('mobileQuickSheet')?.setAttribute('hidden', '');
    document.getElementById('mobileQuickBackdrop')?.setAttribute('hidden', '');
    document.getElementById('mobileBottomNav')?.classList.remove('sheet-open');
    document.getElementById('mobileMiniPlayer')?.classList.remove('sheet-open');
  }

  function goTo(id) {
    closeHub();
    const target = document.getElementById(id);

    if (!target) {
      alert('Esta experiencia todavía no está disponible.');
      return;
    }

    if (target.hidden) {
      alert('Esta experiencia se activará cuando el DJ la habilite.');
      return;
    }

    target.scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    });
  }

  function runAction(action) {
    if (action === 'request') {
      goTo('requestForm');
      setTimeout(() => document.getElementById('musicSearch')?.focus(), 450);
      return;
    }

    if (action === 'photo') {
      closeHub();
      const photoButton = document.getElementById('mobilePhotoAction');

      if (photoButton) {
        setTimeout(() => photoButton.click(), 100);
      } else {
        alert('Foto del Momento todavía no está disponible.');
      }
      return;
    }

    if (action === 'video') {
      closeHub();
      const videoInput = document.getElementById('v548VideoInput');

      if (videoInput) {
        setTimeout(() => videoInput.click(), 100);
      } else {
        alert('Video del Momento todavía no está disponible.');
      }
      return;
    }

    const targets = {
      greeting: 'partyGreetingGuest',
      dedication: 'musicDedicationGuest',
      karaoke: 'karaokeGuestCard',
      games: 'partyGamesGuest',
      ranking: 'ranking'
    };

    if (targets[action]) {
      goTo(targets[action]);
    }
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-v549-action]');
    if (!button) return;

    event.preventDefault();
    event.stopPropagation();
    runAction(button.dataset.v549Action);
  }, true);
})();

/* ===== V5.50 HUB INTELIGENTE ===== */

(() => {
  function hubState() {
    try {
      return window.PIDE_TU_TEMA_HUB_STATE?.() || {};
    } catch {
      return {};
    }
  }

  function setState(action, label, kind = 'live') {
    const button = document.querySelector(
      `.v549-hub-grid [data-v549-action="${action}"]`
    );

    if (!button) return;

    button.classList.add('v550-active');

    const badge = document.createElement('em');
    badge.className = `v550-state ${kind}`;
    badge.textContent = label;
    button.appendChild(badge);
  }

  function paintV550Hub() {
    const grid = document.querySelector('.v549-hub-grid');
    if (!grid) return;

    grid.querySelectorAll('.v550-state').forEach(x => x.remove());
    grid.querySelectorAll('.v550-active').forEach(
      x => x.classList.remove('v550-active')
    );

    const state = hubState();

    if (state.photoActive) {
      setState('photo', '● ACTIVA');
    }

    if (state.karaokeActive) {
      setState(
        'karaoke',
        state.karaokeOpen ? '● INSCRIPCIONES' : '● EN CURSO',
        state.karaokeOpen ? 'open' : 'live'
      );
    }

    if (state.gamesActive) {
      setState('games', '⚡ EN VIVO', 'game');
    }

    if (state.playing) {
      setState('ranking', '♫ SONANDO AHORA', 'music');
    }
  }

  document.addEventListener('click', event => {
    if (event.target.closest(
      '[data-mobile-target="myPartyHub"]'
    )) {
      setTimeout(paintV550Hub, 80);
    }
  }, true);

  window.PIDE_TU_TEMA_PAINT_HUB = paintV550Hub;
})();

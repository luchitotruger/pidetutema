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

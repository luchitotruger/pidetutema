
/* PIDE TU TEMA V5.74.2
   Motor de ingreso inmersivo independiente
*/
(() => {
  'use strict';

  let active = null;

  function close() {
    if (!active) return;

    const state = active;
    active = null;

    state.timers.forEach(clearTimeout);
    state.element.remove();

    if (state.onComplete) {
      try {
        state.onComplete();
      } catch (error) {
        console.error('Entrance callback:', error);
      }
    }
  }

  function beep(enabled) {
    if (!enabled) return;

    try {
      const Audio = window.AudioContext ||
                    window.webkitAudioContext;

      if (!Audio) return;

      const ctx = new Audio();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';

      osc.frequency.setValueAtTime(220, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(
        440,
        ctx.currentTime + 0.22
      );

      gain.gain.setValueAtTime(0.035, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        ctx.currentTime + 0.3
      );

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.3);

      setTimeout(() => ctx.close(), 500);

    } catch (error) {
      console.warn('Entrance audio:', error);
    }
  }

  function start(kind, options = {}) {

    // Evitar animaciones simultáneas.
    if (active) close();

    const isDj = kind === 'dj';

    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const container = document.createElement('div');
    container.id = 'ptt-entrance';

    container.innerHTML = `
      <div class="shell">

        <div class="controls">
          <button type="button" data-entrance-sound>
            🔇 Sonido apagado
          </button>
        </div>

        <main class="scene">

          <div class="club"></div>

          <div class="hint"></div>

          <div class="door left"></div>
          <div class="door right"></div>

          <section class="stage" aria-live="polite">
            <div>
              <h1 data-entrance-title></h1>
              <p data-entrance-subtitle></p>
              <strong data-entrance-event></strong>
            </div>
          </section>

          <button type="button"
                  class="skip"
                  data-entrance-skip>
            Saltar ⏭
          </button>

        </main>

      </div>
    `;

    const scene = container.querySelector('.scene');
    const hint = container.querySelector('.hint');

    const title = container.querySelector(
      '[data-entrance-title]'
    );

    const subtitle = container.querySelector(
      '[data-entrance-subtitle]'
    );

    const eventLabel = container.querySelector(
      '[data-entrance-event]'
    );

    const skip = container.querySelector(
      '[data-entrance-skip]'
    );

    const sound = container.querySelector(
      '[data-entrance-sound]'
    );

    if (isDj) scene.classList.add('dj');

    title.textContent = isDj
      ? `🎧 ¡BIENVENIDO, ${options.djName || 'DJ'}!`
      : '🎉 ¡BIENVENIDO A LA FIESTA!';

    subtitle.textContent = isDj
      ? 'La fiesta está en tus manos.'
      : 'Esta noche, tú eres protagonista.';

    eventLabel.textContent = isDj
  ? 'TU CABINA ESTÁ LISTA'
  : (options.eventName || 'TU EVENTO');

      hint.textContent = isDj
      ? 'DJ BOOTH'
      : 'ENTRANDO A LA FIESTA';

    document.body.appendChild(container);

    const state = {
      element: container,
      timers: [],
      onComplete: typeof options.onComplete === 'function'
        ? options.onComplete
        : null,
      audioEnabled: false
    };

    active = state;

    skip.onclick = () => {
      if (active === state) close();
    };

    sound.onclick = () => {
      state.audioEnabled = !state.audioEnabled;

      sound.textContent = state.audioEnabled
        ? '🔊 Sonido activado'
        : '🔇 Sonido apagado';

      sound.setAttribute(
        'aria-pressed',
        String(state.audioEnabled)
      );
    };

    if (reduced) {
      close();
      return;
    }

    state.timers.push(setTimeout(() => {
      if (active !== state) return;

      scene.classList.add('playing');
      beep(state.audioEnabled);
    }, 800));

    state.timers.push(setTimeout(() => {
      if (active !== state) return;

      scene.classList.add('welcome');
    }, 4000));

    state.timers.push(setTimeout(() => {
      if (active === state) close();
    }, isDj ? 10000 : 9000));
  }

  window.PideTuTemaEntrance = {
    start,
    close
  };

})();
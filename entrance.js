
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
 stopEpicAudio(state);
    state.element.remove();

    if (state.onComplete) {
      try {
        state.onComplete();
      } catch (error) {
        console.error('Entrance callback:', error);
      }
    }
  }


 function stopEpicAudio(state) {
  if (state?.recordedAudio) {
  state.recordedAudio.pause();
  state.recordedAudio.currentTime = 0;
  state.recordedAudio = null;
 }
 if (!state?.audioContext) return;

  const ctx = state.audioContext;
  state.audioContext = null;

  try {
   if (ctx.state !== 'closed') ctx.close().catch(() => {});
  } catch (error) {
   console.warn('Entrance audio cleanup:', error);
  }
 }

 // V5.78 DJ POWER: pistas originales independientes por estilo.
 function playRecordedEntrance(state) {
  if (!state.audioEnabled || state.recordedAudio || state.audioContext) return;
  const style = ['electro','reggaeton','cumbia'].includes(state.musicStyle) ? state.musicStyle : 'electro';
  const audioFiles = {
    electro: 'tecno.mp3',
    reggaeton: 'gasolina.mp3',
    cumbia: 'nuncamefaltes.mp3'
  };

  const audioFile = audioFiles[style] || audioFiles.electro;

  const audio = new Audio('audio-v578/' + audioFile);
  audio.preload = 'auto';
  audio.volume = 0.68;
  // Alineación con el reloj visual: bienvenida a los 4 segundos.
  const elapsed = Math.max(0, (performance.now() - state.startedAt) / 1000);
  if (elapsed >= 8.2) return;
  audio.currentTime = Math.min(8.1, elapsed);
  state.recordedAudio = audio;
  audio.play().catch(error => {
   console.warn('Audio DJ Power bloqueado:', error);
   if (state.recordedAudio === audio) state.recordedAudio = null;
   audio.pause();
  });
 }
 function playEpicAudio(state) {
  if (!state.audioEnabled || state.audioContext) return;

  try {
   const Audio = window.AudioContext || window.webkitAudioContext;
   if (!Audio) return;

   const ctx = new Audio();
   state.audioContext = ctx;

   const master = ctx.createGain();
   master.gain.value = 0.12;
   master.connect(ctx.destination);


 // Tiempo transcurrido desde el inicio del audio.
 const elapsed = Math.max(
  0,
  (performance.now() - state.startedAt) / 1000 - 0.8
 );

 const tone = (frequency, start, duration, volume, type = 'sine') => {

  if (start + duration <= elapsed) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;

  const delay = Math.max(0, start - elapsed);

  const remaining = Math.min(
   duration,
   start + duration - Math.max(start, elapsed)
  );

  const begin = ctx.currentTime + delay;
  const end = begin + remaining;

  osc.frequency.setValueAtTime(frequency, begin);

  gain.gain.setValueAtTime(0.0001, begin);

  const attack = Math.min(0.05, remaining / 3);

  gain.gain.exponentialRampToValueAtTime(
   Math.max(volume, 0.001),
   begin + attack
  );

  gain.gain.exponentialRampToValueAtTime(
   0.0001,
   end
  );

  osc.connect(gain);
  gain.connect(master);

  osc.start(begin);
  osc.stop(end + 0.02);
 };


 // V5.77 STYLE ENGINE
 const musicStyle = state.musicStyle || 'electro';
 if (musicStyle === 'electro') {
 // V5.76.1 - Percusion festiva a 128 BPM.
 const beat = 60 / 128;

 const kick = (time) => {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  const begin = ctx.currentTime + time;
  const end = begin + 0.22;

  osc.type = 'sine';
  osc.frequency.setValueAtTime(150, begin);
  osc.frequency.exponentialRampToValueAtTime(48, begin + 0.18);

  gain.gain.setValueAtTime(0.0001, begin);
  gain.gain.exponentialRampToValueAtTime(0.35, begin + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);

  osc.connect(gain);
  gain.connect(master);

  osc.start(begin);
  osc.stop(end + 0.02);
 };

 const clap = (time) => {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  const begin = ctx.currentTime + time;
  const end = begin + 0.10;

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1200, begin);

  gain.gain.setValueAtTime(0.0001, begin);
  gain.gain.exponentialRampToValueAtTime(0.10, begin + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);

  osc.connect(gain);
  gain.connect(master);

  osc.start(begin);
  osc.stop(end + 0.01);
 };

 // Mantener sincronizacion con el reloj de la escena.
 for (let i = 0; i < 16; i++) {
  const position = 0.8 + i * beat;
  const relative = position - elapsed;

 // No reproducir golpes atrasados.
 if (relative < 0) continue;

 // Programar con un margen minimo de seguridad.
 const scheduled = Math.max(0.005, relative);

 kick(scheduled);
 if (i % 2 === 1) {
   clap(scheduled);
  }
 }


 // V5.76.1 - Bajo y armonia festiva.
 // Los tiempos son relativos al inicio del audio.
 const bassNotes = [
  130.81, 130.81, 196.00, 196.00,
  110.00, 110.00, 174.61, 174.61
 ];

 bassNotes.forEach((frequency, i) => {
  tone(
   frequency,
   1.0 + i * beat,
   beat * 0.75,
   0.075,
   'triangle'
  );
 });

 // Acordes luminosos.
 const chords = [
  [261.63, 329.63, 392.00],
  [196.00, 246.94, 293.66],
  [220.00, 261.63, 329.63],
  [174.61, 220.00, 261.63]
 ];

 chords.forEach((notes, i) => {
  const position = 1.2 + i * beat * 2;

  notes.forEach(frequency => {
   tone(
    frequency,
    position,
    beat * 1.7,
    0.025,
    'triangle'
   );
  });
 });

 // Melodia ascendente hacia la bienvenida.
 const melody = [
  [392.00, 2.25],
  [440.00, 2.50],
  [493.88, 2.75],
  [523.25, 3.00],
  [659.25, 3.20]
 ];

 melody.forEach(([frequency, position]) => {
  tone(
   frequency,
   position,
   0.22,
   0.045,
   'triangle'
  );
 });

 // Acorde de celebracion sincronizado con el impacto.
 [261.63, 329.63, 392.00, 523.25].forEach(frequency => {
  tone(
   frequency,
   3.2,
   1.3,
   0.055,
   'triangle'
  );
 });

 } else {
  const bpm = musicStyle === 'reggaeton' ? 95 : 105;
  const beat = 60 / bpm;
  const drum = (position, type) => {
   const delay = position - elapsed;
   if (delay < 0) return;
   const begin = ctx.currentTime + Math.max(0.005, delay);
   const osc = ctx.createOscillator();
   const gain = ctx.createGain();
   const duration = type === 'kick' ? 0.20 : 0.08;
   osc.type = type === 'kick' ? 'sine' : 'triangle';
   osc.frequency.setValueAtTime(type === 'kick' ? 150 : type === 'snare' ? 800 : 1800, begin);
   if (type === 'kick') osc.frequency.exponentialRampToValueAtTime(50, begin + 0.17);
   gain.gain.setValueAtTime(0.0001, begin);
   gain.gain.exponentialRampToValueAtTime(type === 'kick' ? 0.28 : 0.06, begin + 0.008);
   gain.gain.exponentialRampToValueAtTime(0.0001, begin + duration);
   osc.connect(gain); gain.connect(master);
   osc.start(begin); osc.stop(begin + duration + 0.01);
  };
  for (let n = 0; n < 15; n++) {
   const at = 0.8 + n * beat;
   if (musicStyle === 'reggaeton') {
    if (n % 4 === 0 || n % 4 === 3) drum(at, 'kick');
    if (n % 4 === 1 || n % 4 === 2) drum(at, 'snare');
   } else {
    drum(at, 'kick');
    if (n % 2 === 1) drum(at, 'snare');
   }
   drum(at + beat / 2, 'hat');
  }
  const bass = musicStyle === 'reggaeton' ? [98, 116.54, 87.31, 98] : [130.81, 164.81, 196, 174.61];
  for (let n = 0; n < 12; n++) tone(bass[n % 4], 1 + n * beat * 0.75, beat * 0.55, 0.065, 'triangle');
  const melody = musicStyle === 'reggaeton'
   ? [392, 349.23, 293.66, 349.23, 440, 392]
   : [523.25, 587.33, 659.25, 783.99, 659.25, 880];
  melody.forEach((hz, n) => tone(hz, 2 + n * 0.32, 0.26, 0.035, 'triangle'));
  [261.63, 329.63, 392].forEach(hz => tone(hz, 3.2, 1.1, 0.035, 'triangle'));
 }
 // Ambiente cinematografico
   tone(55, 0, 2.5, 0.18);
   tone(110, 0.2, 2.2, 0.07);

   // Apertura futurista
   tone(220, 0.8, 1.6, 0.10, 'sawtooth');
   tone(330, 1.3, 1.5, 0.07, 'triangle');

   // Subida musical
   tone(440, 2.5, 1.4, 0.08, 'triangle');
   tone(660, 3.0, 1.0, 0.07, 'triangle');

   // Impacto epico
   tone(65, 3.2, 1.4, 0.28);
   tone(130, 3.2, 1.0, 0.14, 'triangle');

   // Final brillante
   tone(523.25, 3.7, 1.8, 0.08);
   tone(659.25, 3.9, 1.7, 0.07);
   tone(783.99, 4.1, 1.8, 0.06);

   if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
   }

  } catch (error) {
   console.warn('Entrance epic audio:', error);
   stopEpicAudio(state);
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
            🔊 Sonido activado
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
      : (({boda:'Esta noche celebramos el amor 💍',cumple:'¡Hoy celebramos tu día! 🎂',grado:'¡Felicidades, generación! 🎓',navidad:'¡La fiesta más mágica del año! 🎄',anonuevo:'¡Brindemos por el año que viene! 🥂',retro:'Neón, cassette y pura nostalgia 📼'})[options.themeKey] || 'Esta noche, tú eres protagonista.');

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
      musicStyle: ['electro', 'reggaeton', 'cumbia'].includes(options.musicStyle) ? options.musicStyle : 'electro',
 audioEnabled: true,
 audioContext: null,
 recordedAudio: null,
 startedAt: performance.now()
    };

    active = state;
 // V5.80 ENTRADA VIP
 skip.style.visibility = 'hidden';
 state.timers.push(setTimeout(() => { skip.style.visibility = 'visible'; }, 3000));
 if (!isDj) state.timers.push(setTimeout(() => {
 if (active !== state) return;
 scene.classList.add('vip-final');
 subtitle.textContent = '✨ ¡Ya estás dentro! La fiesta te espera ✨';
 }, 6000));
 container.addEventListener('pointerdown', () => {
 if (active === state && state.audioEnabled && !state.recordedAudio && !state.audioContext) playRecordedEntrance(state);
 }, { once: true });

    skip.onclick = () => {
      if (active === state) close();
    };

    sound.setAttribute('aria-pressed', 'true');

 sound.onclick = () => {
  state.audioEnabled = !state.audioEnabled;

  sound.textContent = state.audioEnabled
   ? '🔊 Sonido activado'
   : '🔇 Sonido apagado';

  sound.setAttribute(
   'aria-pressed',
   String(state.audioEnabled)
  );

  if (!state.audioEnabled) {
   stopEpicAudio(state);
  } else if (active === state) {
   playRecordedEntrance(state);
  }
 };

 if (reduced) {
 // V5.80: version suave en lugar de cerrar al instante
 scene.classList.add('reduced', 'playing', 'welcome');
 state.timers.push(setTimeout(() => { if (active === state) close(); }, 6500));
 return;
 }

    state.timers.push(setTimeout(() => {
      if (active !== state) return;

      scene.classList.add('playing');
      playRecordedEntrance(state);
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

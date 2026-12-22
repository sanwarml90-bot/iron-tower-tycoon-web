/* Iron Tower Tycoon - Synthesized Web Audio SFX & Music + Haptic Vibration */
window.AudioFX = (function () {
  let ctx = null;
  let musicTimer = null;
  let musicStep = 0;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function soundOn() {
    return !window.GAME_STATE || !window.GAME_STATE.settings || window.GAME_STATE.settings.sound !== false;
  }

  function musicOn() {
    return window.GAME_STATE && window.GAME_STATE.settings && window.GAME_STATE.settings.music !== false;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!soundOn()) return;
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + dur);
    g.gain.setValueAtTime(vol || 0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise(dur, vol, lowpass) {
    if (!soundOn()) return;
    const c = ensure();
    if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const filt = c.createBiquadFilter();
    filt.type = "lowpass";
    filt.frequency.value = lowpass || 1000;
    const g = c.createGain();
    g.gain.setValueAtTime(vol || 0.15, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(c.destination);
    src.start();
  }

  function vibrate(ms) {
    if (window.GAME_STATE && window.GAME_STATE.settings && window.GAME_STATE.settings.vibration === false) return;
    if (window.Bridge && window.Bridge.vibrate) window.Bridge.vibrate(ms || 35);
  }

  function startMusic() {
    if (musicTimer) return;
    const notes = [110, 110, 130.8, 146.8, 164.8, 146.8, 130.8, 98];
    const leads = [440, 0, 523.2, 0, 587.3, 659.2, 523.2, 392];
    musicTimer = setInterval(() => {
      if (!musicOn() || !window.GAME_STARTED || window.GAME_PAUSED || window.GAME_OFFLINE) return;
      const c = ensure();
      if (!c) return;
      const i = musicStep++ % notes.length;
      const now = c.currentTime;
      // Soft heroic bass pulse
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(notes[i], now);
      g.gain.setValueAtTime(0.032, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      o.connect(g);
      g.connect(c.destination);
      o.start(now);
      o.stop(now + 0.4);
      // Light arpeggio sparkle
      if (leads[i] > 0) {
        const l = c.createOscillator();
        const lg = c.createGain();
        l.type = "sine";
        l.frequency.setValueAtTime(leads[i], now);
        lg.gain.setValueAtTime(0.015, now);
        lg.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        l.connect(lg);
        lg.connect(c.destination);
        l.start(now);
        l.stop(now + 0.36);
      }
    }, 480);
  }

  return {
    unlock: function () {
      ensure();
      startMusic();
    },
    coin: function () {
      tone(880, 0.08, "sine", 0.09, 1320);
      setTimeout(() => tone(1320, 0.12, "triangle", 0.07, 1760), 45);
    },
    buildTick: function () {
      tone(280 + Math.random() * 140, 0.05, "square", 0.035, 340);
    },
    buildDone: function () {
      tone(440, 0.12, "triangle", 0.11, 554);
      setTimeout(() => tone(659, 0.16, "triangle", 0.1, 880), 80);
      vibrate(45);
    },
    floorDone: function () {
      [523, 659, 784, 1046].forEach((f, idx) =>
        setTimeout(() => tone(f, 0.28, "triangle", 0.13), idx * 100)
      );
      vibrate(110);
    },
    punch: function () {
      noise(0.09, 0.18, 420);
      tone(170, 0.1, "sawtooth", 0.1, 60);
      vibrate(32);
    },
    beam: function () {
      tone(1080, 0.18, "sawtooth", 0.08, 280);
      tone(540, 0.16, "sine", 0.07, 160);
      vibrate(25);
    },
    rocket: function () {
      noise(0.32, 0.14, 900);
      tone(300, 0.3, "sawtooth", 0.07, 90);
      vibrate(40);
    },
    explosion: function () {
      noise(0.45, 0.28, 320);
      tone(120, 0.42, "sawtooth", 0.14, 34);
      vibrate(85);
    },
    hit: function () {
      tone(220, 0.08, "square", 0.07, 100);
      vibrate(22);
    },
    hurt: function () {
      tone(180, 0.2, "sawtooth", 0.14, 65);
      vibrate(70);
    },
    alarm: function () {
      tone(920, 0.16, "sawtooth", 0.09, 640);
      setTimeout(() => tone(640, 0.16, "sawtooth", 0.09, 920), 170);
      vibrate(60);
    },
    thunder: function () {
      noise(0.9, 0.22, 260);
      vibrate(95);
    },
    heal: function () {
      [523, 659, 784].forEach((f, idx) =>
        setTimeout(() => tone(f, 0.2, "sine", 0.09, f * 1.15), idx * 70)
      );
    },
    lock: function () {
      tone(420, 0.08, "square", 0.08, 680);
      setTimeout(() => tone(680, 0.12, "triangle", 0.08, 840), 75);
      vibrate(30);
    },
    chest: function () {
      [660, 880, 1175, 1568].forEach((f, idx) =>
        setTimeout(() => tone(f, 0.22, "triangle", 0.1), idx * 80)
      );
      vibrate(60);
    },
    bark: function () {
      tone(620, 0.07, "square", 0.05, 420);
      setTimeout(() => tone(700, 0.08, "square", 0.05, 450), 90);
    },
    freeze: function () {
      tone(1600, 0.28, "sine", 0.09, 720);
      noise(0.22, 0.09, 2800);
    },
    teleport: function () {
      tone(300, 0.16, "sine", 0.1, 1480);
      setTimeout(() => tone(1480, 0.12, "triangle", 0.07, 420), 80);
    },
    bossRoar: function () {
      tone(110, 0.75, "sawtooth", 0.18, 42);
      noise(0.65, 0.2, 240);
      vibrate(180);
    },
    click: function () {
      tone(620, 0.04, "sine", 0.05, 760);
    },
    vibrate: vibrate,
  };
})();

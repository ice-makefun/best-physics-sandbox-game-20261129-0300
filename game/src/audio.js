// Synthesised sound effects for Tumbleworks: every sound is built with the
// WebAudio API at run time, so the game ships no audio files at all.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let lastThud = 0;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noiseBurst(dur, vol, cutoff) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start(t0);
  }

  return {
    unlock() {
      ensure();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    click() {
      tone(660, 0.06, 'square', 0.08, 520);
    },
    pop() {
      tone(300, 0.09, 'sine', 0.16, 720);
    },
    thud(strength) {
      const now = performance.now();
      if (now - lastThud < 70) return;
      lastThud = now;
      const s = Math.min(1, Math.max(0.15, strength));
      noiseBurst(0.12, 0.22 * s, 420);
      tone(90, 0.14, 'sine', 0.25 * s, 45);
    },
    woodKnock() {
      noiseBurst(0.07, 0.16, 900);
      tone(180, 0.08, 'triangle', 0.12, 120);
    },
    boom() {
      noiseBurst(0.55, 0.5, 700);
      tone(120, 0.5, 'sine', 0.4, 32);
      tone(55, 0.6, 'triangle', 0.3, 28);
    },
    springBoing() {
      tone(180, 0.22, 'sine', 0.14, 540);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => {
        setTimeout(() => tone(f, 0.22, 'triangle', 0.16), i * 110);
      });
    },
    lose() {
      [392, 330, 262].forEach((f, i) => {
        setTimeout(() => tone(f, 0.25, 'triangle', 0.14), i * 140);
      });
    },
  };
}

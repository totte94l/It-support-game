// ============ WebAudio synthesized SFX (no assets needed) ============
import { G, bus } from './state.js';

let ctx = null;
let master = null;

function ensureCtx() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

function tone({ freq = 440, type = 'sine', dur = 0.1, vol = 0.5, slide = 0, delay = 0 }) {
  if (!ctx || G.muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise({ dur = 0.15, vol = 0.3, freq = 1000, delay = 0 }) {
  if (!ctx || G.muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.ceil(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

let clickPitch = 0;

export function initAudio() {
  // Unlock audio on first gesture
  const unlock = () => { ensureCtx(); window.removeEventListener('pointerdown', unlock); };
  window.addEventListener('pointerdown', unlock);

  bus.on('enemyHit', ({ crit, click }) => {
    if (!click) return;
    clickPitch = (clickPitch + 1) % 5;
    if (crit) {
      tone({ freq: 880, type: 'square', dur: 0.12, vol: 0.25, slide: 600 });
      tone({ freq: 1320, type: 'sine', dur: 0.18, vol: 0.2, delay: 0.04 });
      noise({ dur: 0.1, vol: 0.15, freq: 3000 });
    } else {
      tone({ freq: 300 + clickPitch * 40, type: 'triangle', dur: 0.07, vol: 0.28, slide: -80 });
    }
  });

  bus.on('enemyKilled', ({ enemy }) => {
    if (enemy.isBoss) {
      // little victory fanfare
      [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, type: 'square', dur: 0.22, vol: 0.18, delay: i * 0.09 }));
      noise({ dur: 0.4, vol: 0.2, freq: 2000 });
    } else {
      tone({ freq: 600, type: 'sine', dur: 0.1, vol: 0.2, slide: 250 });
      tone({ freq: 900, type: 'sine', dur: 0.12, vol: 0.15, delay: 0.05, slide: 200 });
    }
  });

  bus.on('enemySpawn', (e) => {
    if (e.isBoss) {
      tone({ freq: 110, type: 'sawtooth', dur: 0.4, vol: 0.3, slide: -40 });
      tone({ freq: 165, type: 'sawtooth', dur: 0.4, vol: 0.2, delay: 0.15, slide: -60 });
    }
  });

  bus.on('buy', ({ prestige }) => {
    tone({ freq: prestige ? 700 : 500, type: 'sine', dur: 0.08, vol: 0.2, slide: 200 });
    tone({ freq: prestige ? 1050 : 750, type: 'sine', dur: 0.1, vol: 0.15, delay: 0.05 });
  });

  bus.on('bossFailed', () => {
    tone({ freq: 220, type: 'sawtooth', dur: 0.3, vol: 0.25, slide: -120 });
    tone({ freq: 160, type: 'sawtooth', dur: 0.4, vol: 0.2, delay: 0.18, slide: -80 });
  });

  bus.on('achievement', () => {
    [660, 880, 1100].forEach((f, i) => tone({ freq: f, type: 'sine', dur: 0.16, vol: 0.18, delay: i * 0.08 }));
  });

  bus.on('prestige', () => {
    [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone({ freq: f, type: 'square', dur: 0.3, vol: 0.15, delay: i * 0.11 }));
    noise({ dur: 0.8, vol: 0.15, freq: 4000, delay: 0.3 });
  });
}

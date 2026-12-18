// Tiny WebAudio sound effects, all synthesized: card slides, trick chimes, lantern
// sputters. No audio files, nothing fetched. Muted with M or the Sound button.

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}
export function isMuted() {
  return muted;
}

function ensureCtx() {
  if (muted) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'sine', gain = 0.12, slideTo = null, delay = 0 } = {}) {
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  click() {
    tone(660, 0.07, { type: 'triangle', gain: 0.08 });
  },
  playCard() {
    tone(320, 0.18, { type: 'triangle', gain: 0.1, slideTo: 720 });
  },
  keeperCard() {
    tone(240, 0.18, { type: 'triangle', gain: 0.09, slideTo: 420 });
  },
  winTrick() {
    tone(523, 0.16, { type: 'triangle', gain: 0.12 });
    tone(784, 0.22, { type: 'triangle', gain: 0.12, delay: 0.09 });
  },
  loseTrick() {
    tone(392, 0.2, { type: 'sawtooth', gain: 0.05, slideTo: 196 });
  },
  clash() {
    tone(180, 0.25, { type: 'square', gain: 0.05, slideTo: 90 });
    tone(1200, 0.08, { type: 'triangle', gain: 0.06 });
  },
  heal() {
    tone(440, 0.18, { type: 'sine', gain: 0.1, slideTo: 880 });
  },
  denied() {
    tone(160, 0.12, { type: 'square', gain: 0.05 });
  },
  victory() {
    [523, 659, 784, 1047].forEach((f, i) =>
      tone(f, 0.32, { type: 'triangle', gain: 0.13, delay: i * 0.14 }));
  },
  defeat() {
    [392, 330, 262, 196].forEach((f, i) =>
      tone(f, 0.36, { type: 'triangle', gain: 0.12, delay: i * 0.16 }));
  },
};

// All drawing for Lantern Duel: a lantern-lit table at night, parchment cards with
// hand-drawn suit marks, life and ember HUDs, and the title / win / loss screens.
// Pure canvas, no images. Logical stage is 1280x720; main.js scales it to the window.

import { SUITS } from './cards.js';

export const W = 1280;
export const H = 720;

const INK = '#2b2118';
const PARCHMENT = '#f7ead2';
const GOLD = '#e8b34b';

export function keeperCardRect(i, count) {
  const w = 92, h = 132, gap = 12;
  const total = count * w + (count - 1) * gap;
  return { x: (W - total) / 2 + i * (w + gap), y: 64, w, h };
}

export function playerCardRect(i, count) {
  const w = 118, h = 168, gap = 14;
  const total = count * w + (count - 1) * gap;
  return { x: (W - total) / 2 + i * (w + gap), y: 516, w, h };
}

export function centerRect(side) {
  return side === 'keeper'
    ? { x: W / 2 - 196, y: 282, w: 104, h: 148 }
    : { x: W / 2 + 92, y: 282, w: 104, h: 148 };
}

export function buttonsFor(state) {
  const top = [
    { id: 'sound', label: state.muted ? 'Sound: off' : 'Sound: on', x: 1052, y: 20, w: 100, h: 34 },
    { id: 'help', label: 'Rules (H)', x: 1162, y: 20, w: 98, h: 34 },
  ];
  if (state.screen === 'title') {
    return [...top, { id: 'start', label: 'Light the lanterns', x: W / 2 - 150, y: 596, w: 300, h: 56 }];
  }
  if (state.screen === 'win' || state.screen === 'loss') {
    return [...top, { id: 'again', label: 'Play again', x: W / 2 - 130, y: 520, w: 260, h: 54 }];
  }
  return [...top, { id: 'restart', label: 'Restart (R)', x: 1162, y: 62, w: 98, h: 34 }];
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, { size = 18, color = '#fff', align = 'center', font = 'Georgia, serif', weight = 'normal' } = {}) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// ---- suit marks, drawn with paths so the game needs no image assets ----

function suitMark(ctx, suit, cx, cy, s, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  if (suit === 'ember') {
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.75, -s * 0.25, s * 0.62, s * 0.55, 0, s);
    ctx.bezierCurveTo(-s * 0.62, s * 0.55, -s * 0.75, -s * 0.25, 0, -s);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,214,140,0.9)';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.25);
    ctx.bezierCurveTo(s * 0.38, s * 0.15, s * 0.3, s * 0.6, 0, s * 0.82);
    ctx.bezierCurveTo(-s * 0.3, s * 0.6, -s * 0.38, s * 0.15, 0, -s * 0.25);
    ctx.fill();
  } else if (suit === 'tide') {
    ctx.lineWidth = s * 0.24;
    ctx.lineCap = 'round';
    for (const dy of [-s * 0.5, 0, s * 0.5]) {
      ctx.beginPath();
      ctx.moveTo(-s * 0.9, dy);
      ctx.bezierCurveTo(-s * 0.45, dy - s * 0.45, -s * 0.1, dy + s * 0.45, s * 0.3, dy);
      ctx.bezierCurveTo(s * 0.55, dy - s * 0.3, s * 0.75, dy - s * 0.2, s * 0.92, dy);
      ctx.stroke();
    }
  } else if (suit === 'leaf') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.7, s * 0.8);
    ctx.bezierCurveTo(-s * 0.85, -s * 0.4, s * 0.1, -s * 0.95, s * 0.8, -s * 0.85);
    ctx.bezierCurveTo(s * 0.85, s * 0.25, s * 0.15, s * 0.85, -s * 0.7, s * 0.8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = s * 0.1;
    ctx.beginPath();
    ctx.moveTo(-s * 0.62, s * 0.72);
    ctx.quadraticCurveTo(0, 0, s * 0.68, -s * 0.72);
    ctx.stroke();
  } else {
    // moon: a crescent from two arcs (no compositing, so the card stays intact)
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.88, Math.PI * 0.32, Math.PI * 1.68, false);
    ctx.arc(s * 0.45, -s * 0.12, s * 0.72, Math.PI * 1.55, Math.PI * 0.45, true);
    ctx.closePath();
    ctx.fill();
    // a small companion star
    ctx.beginPath();
    const sx = s * 0.72, sy = -s * 0.72, r = s * 0.22;
    ctx.moveTo(sx, sy - r);
    ctx.quadraticCurveTo(sx, sy, sx + r, sy);
    ctx.quadraticCurveTo(sx, sy, sx, sy + r);
    ctx.quadraticCurveTo(sx, sy, sx - r, sy);
    ctx.quadraticCurveTo(sx, sy, sx, sy - r);
    ctx.fill();
  }
  ctx.restore();
}

export function drawCard(ctx, card, rect, { dim = false, highlight = false, lift = 0 } = {}) {
  const { x, w, h } = rect;
  const y = rect.y - lift;
  const suit = SUITS[card.suit];
  ctx.save();
  if (dim) ctx.globalAlpha = 0.45;
  // shadow + body
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  rr(ctx, x + 3, y + 6, w, h, 12);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#fdf6e3');
  grad.addColorStop(1, PARCHMENT);
  ctx.fillStyle = grad;
  rr(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.lineWidth = card.special ? 4 : 2.5;
  ctx.strokeStyle = card.special ? GOLD : suit.color;
  rr(ctx, x + 1.5, y + 1.5, w - 3, h - 3, 11);
  ctx.stroke();
  ctx.strokeStyle = suit.soft;
  ctx.lineWidth = 1.5;
  rr(ctx, x + 7, y + 7, w - 14, h - 14, 8);
  ctx.stroke();
  if (highlight) {
    ctx.strokeStyle = '#ffd97a';
    ctx.lineWidth = 4;
    rr(ctx, x - 3, y - 3, w + 6, h + 6, 14);
    ctx.stroke();
  }
  // value + suit, top-left; ember cost, top-right
  text(ctx, String(card.value), x + 20, y + 24, { size: 30, color: suit.color, weight: 'bold' });
  suitMark(ctx, card.suit, x + 20, y + 52, 11, suit.color);
  text(ctx, `${card.cost}`, x + w - 17, y + 22, { size: 20, color: '#b3541e', weight: 'bold' });
  text(ctx, 'ember', x + w - 12, y + 42, { size: 9.5, color: '#8a6d4f', align: 'right', font: 'system-ui, sans-serif' });
  for (let i = 0; i < card.cost; i++) {
    ctx.fillStyle = '#e25822';
    ctx.beginPath();
    ctx.arc(x + w - 40 + i * 13, y + 58, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // big centre mark
  suitMark(ctx, card.suit, x + w / 2, y + h * 0.47, w * 0.23, suit.color);
  // name + suit label (+ special blurb), shrunk to fit long names like Phoenix Spark
  const nameSize = Math.min(w > 100 ? 17 : 14, (w - 14) / (card.name.length * 0.58));
  text(ctx, card.name, x + w / 2, y + h - 34, { size: nameSize, color: INK, weight: 'bold' });
  const label = card.special ? card.blurb : suit.label;
  const labelSize = Math.min(11.5, (w - 16) / (label.length * 0.58));
  text(ctx, label, x + w / 2, y + h - 15, { size: labelSize, color: suit.color, font: 'system-ui, sans-serif' });
  ctx.restore();
}

// ---- scenery ----

function lantern(ctx, x, y, s, t, phase) {
  const flicker = 0.85 + 0.15 * Math.sin(t * 0.004 + phase) * Math.sin(t * 0.011 + phase * 2);
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 90 * s);
  glow.addColorStop(0, `rgba(255,190,90,${0.5 * flicker})`);
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 90 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,14,30,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - 130 * s);
  ctx.lineTo(x, y - 34 * s);
  ctx.stroke();
  ctx.fillStyle = '#3a2a1a';
  rr(ctx, x - 20 * s, y - 36 * s, 40 * s, 8 * s, 3);
  ctx.fill();
  rr(ctx, x - 20 * s, y + 28 * s, 40 * s, 8 * s, 3);
  ctx.fill();
  const body = ctx.createRadialGradient(x, y, 2, x, y, 34 * s);
  body.addColorStop(0, `rgba(255,226,160,${flicker})`);
  body.addColorStop(0.7, 'rgba(247,160,60,0.95)');
  body.addColorStop(1, 'rgba(200,90,30,0.95)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(x, y, 26 * s, 32 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,60,20,0.55)';
  ctx.lineWidth = 1.5;
  for (const k of [-0.55, 0, 0.55]) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.abs(26 * s * Math.cos(k * 1.4)) + 2, 32 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function scenery(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#191230');
  sky.addColorStop(0.55, '#241a3d');
  sky.addColorStop(1, '#120d20');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // stars, fixed by index so a screenshot is deterministic
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 90; i++) {
    const x = (i * 173.3) % W;
    const y = (i * 97.7) % 300;
    const r = 0.8 + ((i * 7) % 10) / 8;
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 0.001 + i));
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // a low moon
  ctx.fillStyle = '#f3e9c8';
  ctx.beginPath();
  ctx.arc(1130, 92, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d1533';
  ctx.beginPath();
  ctx.arc(1148, 80, 30, 0, Math.PI * 2);
  ctx.fill();
  // rooftops silhouette
  ctx.fillStyle = '#0e0a1a';
  ctx.beginPath();
  ctx.moveTo(0, 470);
  const roofs = [[0, 470], [120, 420], [260, 455], [400, 405], [560, 450], [720, 415], [880, 455], [1040, 410], [1180, 450], [1280, 425], [1280, 720], [0, 720]];
  for (const [x, y] of roofs) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
  // the table
  const table = ctx.createRadialGradient(W / 2, 430, 60, W / 2, 430, 560);
  table.addColorStop(0, '#6b4630');
  table.addColorStop(0.75, '#4c2f20');
  table.addColorStop(1, '#33200f');
  ctx.fillStyle = table;
  ctx.beginPath();
  ctx.ellipse(W / 2, 452, 560, 252, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,179,75,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(W / 2, 452, 545, 240, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  for (const k of [-0.6, -0.3, 0, 0.3, 0.6]) {
    ctx.beginPath();
    ctx.ellipse(W / 2, 452, 545 * Math.abs(Math.cos(k)) + 40, 240, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  lantern(ctx, 92, 190, 1.15, t, 0);
  lantern(ctx, 1188, 190, 1.15, t, 2.1);
  lantern(ctx, 210, 120, 0.7, t, 4.2);
  lantern(ctx, 1070, 120, 0.7, t, 1.3);
  // drifting embers
  for (let i = 0; i < 26; i++) {
    const speed = 0.012 + (i % 5) * 0.004;
    const x = ((i * 211.7) % W) + Math.sin(t * 0.001 + i * 2.4) * 18;
    const y = H - ((t * speed + i * 67) % (H + 40));
    ctx.fillStyle = 'rgba(255,170,80,0.55)';
    ctx.beginPath();
    ctx.arc(x, y, 1.6 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- HUD ----

function lifeBar(ctx, x, y, life, maxLife, color) {
  const w = 190, h = 16;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  rr(ctx, x, y, w, h, 8);
  ctx.fill();
  const frac = Math.max(0, Math.min(1, life / maxLife));
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, color);
  grad.addColorStop(1, GOLD);
  ctx.fillStyle = grad;
  if (frac > 0) {
    rr(ctx, x + 2, y + 2, (w - 4) * frac, h - 4, 6);
    ctx.fill();
  }
  text(ctx, `${Math.max(0, life)} / ${maxLife}`, x + w / 2, y + h / 2 + 0.5,
    { size: 12.5, color: '#fff', font: 'system-ui, sans-serif', weight: 'bold' });
}

function emberPips(ctx, x, y, embers, maxEmber) {
  for (let i = 0; i < maxEmber; i++) {
    ctx.fillStyle = i < embers ? '#f07f2e' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(x + i * 20, y, 7, 0, Math.PI * 2);
    ctx.fill();
    if (i < embers) {
      ctx.fillStyle = '#ffd97a';
      ctx.beginPath();
      ctx.arc(x + i * 20, y - 1, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(18,12,30,0.72)';
  rr(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,179,75,0.45)';
  ctx.lineWidth = 1.5;
  rr(ctx, x, y, w, h, 14);
  ctx.stroke();
}

function drawButton(ctx, b, hover) {
  ctx.fillStyle = b.id === 'start' || b.id === 'again' ? '#b3541e' : 'rgba(18,12,30,0.78)';
  if (hover) ctx.fillStyle = b.id === 'start' || b.id === 'again' ? '#cf6526' : 'rgba(52,38,80,0.9)';
  rr(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  rr(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.stroke();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1,
    { size: b.h > 40 ? 23 : 15, color: '#fff3d6', weight: 'bold' });
}

function hud(ctx, state) {
  panel(ctx, 24, 24, 262, 104);
  text(ctx, 'The Keeper', 44, 48, { size: 24, color: '#f3e9c8', align: 'left', weight: 'bold' });
  lifeBar(ctx, 44, 66, state.keeperLife, state.maxLife, '#7a5fb0');
  emberPips(ctx, 52, 104, state.keeperEmber, state.maxEmber);
  text(ctx, 'embers', 246, 104, { size: 12, color: '#f6c39a', align: 'right', font: 'system-ui, sans-serif' });

  panel(ctx, 24, 556, 262, 128);
  text(ctx, 'You', 44, 582, { size: 24, color: '#f3e9c8', align: 'left', weight: 'bold' });
  lifeBar(ctx, 44, 600, state.playerLife, state.maxLife, '#e25822');
  emberPips(ctx, 52, 640, state.playerEmber, state.maxEmber);
  text(ctx, 'embers', 246, 640, { size: 12, color: '#f6c39a', align: 'right', font: 'system-ui, sans-serif' });
  text(ctx, 'keys 1-5 play a card', 44, 666, { size: 12.5, color: '#a99cc4', align: 'left', font: 'system-ui, sans-serif' });

  panel(ctx, 994, 556, 262, 128);
  text(ctx, `Trick ${state.trick}`, 1125, 584, { size: 22, color: '#f3e9c8', weight: 'bold' });
  text(ctx, state.leader === 'keeper' ? 'Keeper leads this trick' : 'You lead this trick',
    1125, 612, { size: 14.5, color: '#cbb8e8', font: 'system-ui, sans-serif' });
  text(ctx, `Deck: ${state.deckCount} cards`, 1125, 638, { size: 14.5, color: '#cbb8e8', font: 'system-ui, sans-serif' });
  text(ctx, `Tricks won  you ${state.stats.playerTricks} · Keeper ${state.stats.keeperTricks}`,
    1125, 664, { size: 13.5, color: '#a99cc4', font: 'system-ui, sans-serif' });
}

function banner(ctx, state) {
  if (!state.message) return;
  const w = Math.max(420, state.message.length * 11.5);
  panel(ctx, W / 2 - w / 2, 212, w, state.subMessage ? 58 : 42);
  text(ctx, state.message, W / 2, state.subMessage ? 232 : 233,
    { size: 21, color: '#fff3d6', weight: 'bold' });
  if (state.subMessage) {
    text(ctx, state.subMessage, W / 2, 256, { size: 14, color: '#cbb8e8', font: 'system-ui, sans-serif' });
  }
}

function rulesBox(ctx, x, y, w) {
  panel(ctx, x, y, w, 236);
  const lines = [
    ['How to play', 24, '#f3e9c8', true],
    ['Each trick, both sides play one card (the lead alternates).', 16.5, '#e8ddf5', false],
    ['Higher value wins. Damage = 1 + half the value gap.', 16.5, '#e8ddf5', false],
    ['Ember beats Leaf · Leaf beats Tide · Tide beats Ember (+2 damage).', 16.5, '#f6c39a', false],
    ['Moon never grants or suffers the suit bonus.', 16.5, '#d3c4ef', false],
    ['Cards cost embers (top-right). You gain 2 embers each trick;', 16.5, '#e8ddf5', false],
    ['winning a trick earns 1 more. Ties sputter both lanterns for 1.', 16.5, '#e8ddf5', false],
    ['Snuff the Keeper\u2019s 20 lantern life before yours goes out.', 16.5, '#e8ddf5', false],
    ['Mouse or keys 1-5 · arrows + Enter · M sound · H rules · R restart', 14, '#a99cc4', false],
  ];
  lines.forEach(([str, size, color, bold], i) => {
    text(ctx, str, x + w / 2, y + 30 + i * 24, {
      size, color, weight: bold ? 'bold' : 'normal',
      font: bold ? 'Georgia, serif' : 'system-ui, sans-serif',
    });
  });
}

function table(ctx, state, t) {
  // Keeper's hand, face-up across the table
  state.keeperHand.forEach((card, i) => {
    drawCard(ctx, card, keeperCardRect(i, state.keeperHand.length));
  });
  text(ctx, "Keeper's hand", W / 2, 44, { size: 15, color: '#cbb8e8', font: 'system-ui, sans-serif' });
  // centre of the table: the current trick
  ctx.strokeStyle = 'rgba(255,243,214,0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 7]);
  for (const side of ['keeper', 'player']) {
    const r = centerRect(side);
    rr(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  text(ctx, 'vs', W / 2, 356, { size: 26, color: '#f3e9c8', weight: 'bold' });
  if (state.center.keeper) drawCard(ctx, state.center.keeper, centerRect('keeper'));
  if (state.center.player) drawCard(ctx, state.center.player, centerRect('player'));
  // flying cards, interpolated from hand to table
  for (const f of state.flying) {
    const k = Math.min(1, Math.max(0, (t - f.start) / f.dur));
    const ease = 1 - (1 - k) * (1 - k);
    const rect = {
      x: f.from.x + (f.to.x - f.from.x) * ease,
      y: f.from.y + (f.to.y - f.from.y) * ease - Math.sin(ease * Math.PI) * 26,
      w: f.from.w + (f.to.w - f.from.w) * ease,
      h: f.from.h + (f.to.h - f.from.h) * ease,
    };
    drawCard(ctx, f.card, rect, { highlight: true });
  }
  // your hand
  state.playerHand.forEach((card, i) => {
    const rect = playerCardRect(i, state.playerHand.length);
    const playable = state.phase === 'choose' && state.playable.has(card.id);
    const lift = state.phase === 'choose' && (i === state.hoverIdx || i === state.focusIdx) ? 16 : 0;
    drawCard(ctx, card, rect, {
      dim: state.phase === 'choose' && !playable,
      highlight: lift > 0 && playable,
      lift,
    });
    text(ctx, String(i + 1), rect.x + rect.w / 2, 700,
      { size: 13, color: '#a99cc4', font: 'system-ui, sans-serif' });
  });
  text(ctx, 'Your hand — click a card or press its number', W / 2, 496,
    { size: 15, color: '#cbb8e8', font: 'system-ui, sans-serif' });
}

export function draw(ctx, state, t) {
  scenery(ctx, t);
  if (state.screen === 'title') {
    text(ctx, 'LANTERN DUEL', W / 2, 92, { size: 76, color: '#fff3d6', weight: 'bold' });
    text(ctx, 'a card game against the Keeper of the night market', W / 2, 140,
      { size: 21, color: '#cbb8e8', font: 'system-ui, sans-serif' });
    // a fanned preview of the four suits
    state.previewCards.forEach((card, i) => {
      ctx.save();
      ctx.translate(W / 2 + (i - 1.5) * 128, 248);
      ctx.rotate((i - 1.5) * 0.09);
      drawCard(ctx, card, { x: -59, y: -84, w: 118, h: 168 });
      ctx.restore();
    });
    rulesBox(ctx, W / 2 - 380, 352, 760);
  } else {
    table(ctx, state, t);
    hud(ctx, state);
    banner(ctx, state);
    if (state.screen === 'win' || state.screen === 'loss') {
      ctx.fillStyle = 'rgba(10,6,20,0.62)';
      ctx.fillRect(0, 0, W, H);
      panel(ctx, W / 2 - 330, 190, 660, 300);
      const win = state.screen === 'win';
      text(ctx, win ? 'THE KEEPER\u2019S LANTERN GOES OUT' : 'YOUR LANTERN GOES OUT',
        W / 2, 252, { size: 31, color: win ? '#ffd97a' : '#cbb8e8', weight: 'bold' });
      text(ctx, win ? 'You win the duel. The night market is yours until dawn.'
                   : 'The Keeper wins this time. The market keeps its secrets.',
        W / 2, 300, { size: 19, color: '#e8ddf5', font: 'system-ui, sans-serif' });
      text(ctx, `Tricks won — you ${state.stats.playerTricks}, Keeper ${state.stats.keeperTricks}` +
        `   ·   Damage dealt — you ${state.stats.playerDamage}, Keeper ${state.stats.keeperDamage}`,
        W / 2, 348, { size: 17, color: '#cbb8e8', font: 'system-ui, sans-serif' });
      text(ctx, `Final lantern life — you ${Math.max(0, state.playerLife)}, Keeper ${Math.max(0, state.keeperLife)}` +
        `   ·   Tricks played ${state.trick}`,
        W / 2, 382, { size: 17, color: '#cbb8e8', font: 'system-ui, sans-serif' });
      text(ctx, win ? 'Press Enter to play again' : 'Press Enter for a rematch',
        W / 2, 432, { size: 15, color: '#a99cc4', font: 'system-ui, sans-serif' });
    }
    if (state.helpOpen) {
      ctx.fillStyle = 'rgba(10,6,20,0.55)';
      ctx.fillRect(0, 0, W, H);
      rulesBox(ctx, W / 2 - 380, 220, 760);
      text(ctx, 'Press H or click Rules to close', W / 2, 502,
        { size: 15, color: '#a99cc4', font: 'system-ui, sans-serif' });
    }
  }
  for (const b of buttonsFor(state)) drawButton(ctx, b, state.hoverButton === b.id);
}

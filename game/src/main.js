// Lantern Duel — game flow. You and the Keeper each hold five face-up cards and a
// lantern with 20 life. Tricks alternate who leads; the higher card wins and the
// loser takes damage, with a suit-cycle bonus. Cards cost embers, which refill a
// little each trick, so saving for a monster is a real decision.
//
// Query states for screenshots: ?shot=title|play|win|loss&seed=1 render those exact
// screens deterministically. Without a shot parameter, ?seed= fixes the shuffle.

import { buildDeck, playableIds, priceOf, resolveTrick, SUITS } from './cards.js';
import { keeperChoice } from './ai.js';
import { makeRng, shuffled } from './rng.js';
import { draw, buttonsFor, keeperCardRect, playerCardRect, centerRect, W, H } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seedParam = params.get('seed');

const MAX_LIFE = 20;
const MAX_EMBER = 7;
const HAND_SIZE = 5;

let rng = makeRng(1);
let state = null;
let timers = [];

function say(msg) {
  statusEl.textContent = msg;
}

function later(fn, ms) {
  timers.push(setTimeout(fn, ms));
}

function clearTimers() {
  timers.forEach(clearTimeout);
  timers = [];
}

function freshState(seed) {
  rng = makeRng(seed);
  const deck = shuffled(buildDeck(), rng);
  const preview = ['ember', 'tide', 'leaf', 'moon'].map(
    (suit) => buildDeck().find((c) => c.suit === suit && c.value === 9));
  return {
    screen: 'title',
    phase: 'choose',
    deck,
    playerHand: [],
    keeperHand: [],
    playerLife: MAX_LIFE,
    keeperLife: MAX_LIFE,
    maxLife: MAX_LIFE,
    playerEmber: 2,
    keeperEmber: 2,
    maxEmber: MAX_EMBER,
    trick: 0,
    leader: 'player',
    deckCount: deck.length,
    center: { player: null, keeper: null },
    flying: [],
    playable: new Set(),
    focusIdx: 0,
    hoverIdx: -1,
    hoverButton: null,
    message: '',
    subMessage: '',
    helpOpen: false,
    muted: isMuted(),
    previewCards: preview,
    stats: { playerTricks: 0, keeperTricks: 0, playerDamage: 0, keeperDamage: 0 },
    seed,
  };
}

function drawUp(hand) {
  while (hand.length < HAND_SIZE && state.deck.length > 0) hand.push(state.deck.pop());
  state.deckCount = state.deck.length;
}

function startMatch(seed) {
  clearTimers();
  const keepMuted = state ? state.muted : isMuted();
  state = freshState(seed);
  state.muted = keepMuted;
  state.screen = 'play';
  drawUp(state.playerHand);
  drawUp(state.keeperHand);
  nextTrick();
  say('The duel begins. Play a card from your hand.');
}

function refreshPlayable() {
  state.playable = state.phase === 'choose'
    ? playableIds(state.playerHand, state.playerEmber)
    : new Set();
  if (state.focusIdx >= state.playerHand.length) state.focusIdx = 0;
}

function nextTrick() {
  state.trick += 1;
  state.leader = state.trick % 2 === 1 ? 'player' : 'keeper';
  state.center = { player: null, keeper: null };
  state.flying = [];
  state.playerEmber = Math.min(MAX_EMBER, state.playerEmber + 2);
  state.keeperEmber = Math.min(MAX_EMBER, state.keeperEmber + 2);
  drawUp(state.playerHand);
  drawUp(state.keeperHand);
  state.phase = 'choose';
  if (state.leader === 'keeper') {
    const card = keeperChoice(state.keeperHand, state.keeperEmber, null, rng);
    playKeeperCard(card, () => {
      state.message = `The Keeper leads with ${card.name} (${card.value} ${SUITS[card.suit].label})`;
      state.subMessage = 'Answer with a card from your hand.';
      refreshPlayable();
      say(state.message);
    });
    state.message = 'The Keeper leads this trick…';
    state.subMessage = '';
  } else {
    state.message = 'Your lead — play a card';
    state.subMessage = 'Higher value wins. Ember > Leaf > Tide > Ember.';
    refreshPlayable();
  }
}

function fly(card, side, fromRect) {
  state.flying.push({
    card, side, from: fromRect, to: centerRect(side),
    start: performance.now(), dur: 420,
  });
}

function playKeeperCard(card, done) {
  const idx = state.keeperHand.indexOf(card);
  const from = keeperCardRect(idx, state.keeperHand.length);
  state.keeperEmber -= priceOf(card, state.keeperHand, state.keeperEmber);
  state.keeperHand.splice(idx, 1);
  state.center.keeper = null;
  fly(card, 'keeper', from);
  sfx.keeperCard();
  later(() => {
    state.flying = state.flying.filter((f) => f.card !== card);
    state.center.keeper = card;
    if (done) done();
  }, 440);
}

function playPlayerCard(idx) {
  if (state.screen !== 'play' || state.phase !== 'choose') return;
  const card = state.playerHand[idx];
  if (!card) return;
  if (!state.playable.has(card.id)) {
    state.message = `Not enough embers for ${card.name} (costs ${card.cost})`;
    state.subMessage = 'Pick a cheaper card — embers refill each trick.';
    sfx.denied();
    say(state.message);
    return;
  }
  state.phase = 'reveal';
  refreshPlayable();
  const from = playerCardRect(idx, state.playerHand.length);
  state.playerEmber -= priceOf(card, state.playerHand, state.playerEmber);
  state.playerHand.splice(idx, 1);
  fly(card, 'player', from);
  sfx.playCard();
  later(() => {
    state.flying = state.flying.filter((f) => f.card !== card);
    state.center.player = card;
    if (state.center.keeper) {
      resolveCurrentTrick();
    } else {
      const answer = keeperChoice(state.keeperHand, state.keeperEmber, card, rng);
      state.message = `You play ${card.name} (${card.value} ${SUITS[card.suit].label})…`;
      state.subMessage = 'The Keeper considers the table.';
      later(() => playKeeperCard(answer, resolveCurrentTrick), 480);
    }
  }, 440);
}

function resolveCurrentTrick() {
  const p = state.center.player;
  const k = state.center.keeper;
  if (!p || !k) return;
  const result = resolveTrick(p, k);
  if (result.winner === 'player') {
    state.keeperLife -= result.damage;
    state.playerLife = Math.min(MAX_LIFE, state.playerLife + result.heal);
    state.playerEmber = Math.min(MAX_EMBER, state.playerEmber + 1);
    state.stats.playerTricks += 1;
    state.stats.playerDamage += result.damage;
    state.message = `${p.name} beats ${k.name} — Keeper takes ${result.damage} damage`;
    state.subMessage = result.bonus > 0
      ? `Includes +${result.bonus} suit/special bonus.${result.heal ? ' Elder Root heals you 2.' : ''}`
      : (result.heal ? 'Elder Root heals you 2.' : 'You earn 1 ember for the trick.');
    sfx.winTrick();
    if (result.heal) later(() => sfx.heal(), 220);
  } else if (result.winner === 'keeper') {
    state.playerLife -= result.damage;
    state.keeperLife = Math.min(MAX_LIFE, state.keeperLife + result.heal);
    state.keeperEmber = Math.min(MAX_EMBER, state.keeperEmber + 1);
    state.stats.keeperTricks += 1;
    state.stats.keeperDamage += result.damage;
    state.message = `${k.name} beats ${p.name} — you take ${result.damage} damage`;
    state.subMessage = result.bonus > 0
      ? `Includes +${result.bonus} suit/special bonus.${result.heal ? ' Elder Root heals the Keeper 2.' : ''}`
      : (result.heal ? 'Elder Root heals the Keeper 2.' : 'The Keeper earns 1 ember for the trick.');
    sfx.loseTrick();
  } else {
    state.playerLife -= 1;
    state.keeperLife -= 1;
    state.message = `${p.name} and ${k.name} clash — both lanterns sputter for 1`;
    state.subMessage = 'A tie. Nobody earns an ember.';
    sfx.clash();
  }
  say(state.message);
  later(endTrick, 1500);
}

function endTrick() {
  const outOfCards = state.deck.length === 0 &&
    state.playerHand.length === 0 && state.keeperHand.length === 0;
  if (state.keeperLife <= 0 || state.playerLife <= 0 || outOfCards) {
    finishMatch();
    return;
  }
  nextTrick();
}

function finishMatch() {
  state.phase = 'over';
  state.message = '';
  state.subMessage = '';
  let win;
  if (state.keeperLife <= 0 && state.playerLife > 0) win = true;
  else if (state.playerLife <= 0 && state.keeperLife > 0) win = false;
  else win = state.playerLife >= state.keeperLife; // deck ran out, or both snuffed: brighter lantern wins
  state.screen = win ? 'win' : 'loss';
  if (win) sfx.victory(); else sfx.defeat();
  say(win ? 'You win the duel.' : 'The Keeper wins the duel.');
}

// ---- deterministic screenshot states ----

function shotState(kind, seed) {
  state = freshState(seed);
  state.muted = false;
  if (kind === 'title') return;
  state.screen = 'play';
  drawUp(state.playerHand);
  drawUp(state.keeperHand);
  state.trick = 3;
  state.leader = 'keeper';
  state.playerLife = 16;
  state.keeperLife = 13;
  state.playerEmber = 4;
  state.keeperEmber = 3;
  state.stats = { playerTricks: 1, keeperTricks: 1, playerDamage: 7, keeperDamage: 4 };
  // Keeper has led; the player is about to answer. Keep hands full for the shot by
  // putting the led card in the centre without shrinking the Keeper's hand below 5.
  const led = state.deck.pop();
  state.deckCount = state.deck.length;
  state.center.keeper = led;
  state.phase = 'choose';
  state.message = `The Keeper leads with ${led.name} (${led.value} ${SUITS[led.suit].label})`;
  state.subMessage = 'Answer with a card from your hand.';
  refreshPlayable();
  if (kind === 'win' || kind === 'loss') {
    state.trick = 9;
    state.center.player = state.deck.pop();
    state.deckCount = state.deck.length;
    state.stats = kind === 'win'
      ? { playerTricks: 6, keeperTricks: 3, playerDamage: 21, keeperDamage: 9 }
      : { playerTricks: 3, keeperTricks: 6, playerDamage: 9, keeperDamage: 21 };
    state.playerLife = kind === 'win' ? 11 : 0;
    state.keeperLife = kind === 'win' ? 0 : 12;
    state.message = '';
    state.subMessage = '';
    state.phase = 'over';
    state.screen = kind;
  }
}

// ---- input ----

function toStage(ev) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / W, rect.height / H);
  const ox = (rect.width - W * scale) / 2;
  const oy = (rect.height - H * scale) / 2;
  return { x: (ev.clientX - rect.left - ox) / scale, y: (ev.clientY - rect.top - oy) / scale };
}

function inside(p, r) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

function activateButton(id) {
  if (id === 'sound') {
    state.muted = !state.muted;
    setMuted(state.muted);
    if (!state.muted) sfx.click();
  } else if (id === 'help') {
    state.helpOpen = !state.helpOpen;
    sfx.click();
  } else if (id === 'start') {
    sfx.click();
    startMatch(seedParam ? Number(seedParam) : (Date.now() % 1000000000));
  } else if (id === 'again') {
    sfx.click();
    startMatch((state.seed + 1) % 1000000000 || 7);
  } else if (id === 'restart') {
    sfx.click();
    startMatch((state.seed + 1) % 1000000000 || 7);
  }
}

canvas.addEventListener('pointermove', (ev) => {
  const p = toStage(ev);
  state.hoverButton = null;
  for (const b of buttonsFor(state)) if (inside(p, b)) state.hoverButton = b.id;
  state.hoverIdx = -1;
  if (state.screen === 'play' && state.phase === 'choose') {
    state.playerHand.forEach((card, i) => {
      if (inside(p, playerCardRect(i, state.playerHand.length))) state.hoverIdx = i;
    });
  }
});

canvas.addEventListener('pointerdown', (ev) => {
  const p = toStage(ev);
  for (const b of buttonsFor(state)) {
    if (inside(p, b)) {
      activateButton(b.id);
      return;
    }
  }
  if (state.helpOpen) {
    state.helpOpen = false;
    return;
  }
  if (state.screen === 'play' && state.phase === 'choose') {
    state.playerHand.forEach((card, i) => {
      if (inside(p, playerCardRect(i, state.playerHand.length))) playPlayerCard(i);
    });
  }
});

window.addEventListener('keydown', (ev) => {
  const key = ev.key.toLowerCase();
  if (key === 'm') { activateButton('sound'); return; }
  if (key === 'h') { state.helpOpen = !state.helpOpen; return; }
  if (state.screen === 'title' && (key === 'enter' || key === ' ')) {
    ev.preventDefault();
    activateButton('start');
    return;
  }
  if ((state.screen === 'win' || state.screen === 'loss') && (key === 'enter' || key === ' ')) {
    ev.preventDefault();
    activateButton('again');
    return;
  }
  if (state.screen !== 'play') return;
  if (key === 'r') { activateButton('restart'); return; }
  if (state.phase !== 'choose') return;
  if (key >= '1' && key <= '9') {
    playPlayerCard(Number(key) - 1);
  } else if (key === 'arrowleft' || key === 'a') {
    state.focusIdx = (state.focusIdx + state.playerHand.length - 1) % state.playerHand.length;
  } else if (key === 'arrowright' || key === 'd') {
    state.focusIdx = (state.focusIdx + 1) % state.playerHand.length;
  } else if (key === 'enter' || key === ' ') {
    ev.preventDefault();
    playPlayerCard(state.focusIdx);
  }
});

// ---- render loop ----

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function frame(now) {
  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#141021';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale,
    (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  draw(ctx, state, shot ? 1200 : now);
  requestAnimationFrame(frame);
}

if (shot) {
  shotState(shot, seedParam ? Number(seedParam) : 1);
} else {
  state = freshState(seedParam ? Number(seedParam) : 20261218);
}
say('Lantern Duel. Press Enter or click Light the lanterns to start.');
requestAnimationFrame(frame);

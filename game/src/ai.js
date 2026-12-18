// The Keeper's brain. It sees both hands (they are face-up on the table, after all)
// and scores every card it can afford: damage dealt is good, damage taken is bad,
// embers spent and specials burned carry a small penalty so it does not throw a
// Phoenix Spark at a Cinder. A whisper of seeded jitter keeps it from feeling
// like a calculator.

import { playableIds, priceOf, resolveTrick } from './cards.js';

function scoreResponse(card, playerCard, hand, embers) {
  const result = resolveTrick(playerCard, card);
  let score = 0;
  if (result.winner === 'keeper') score += 3 + result.damage * 1.6 + result.heal;
  else if (result.winner === 'player') score -= 2 + result.damage * 1.4;
  else score -= 0.5;
  score -= priceOf(card, hand, embers) * 0.55;
  if (card.special) score -= 1.1; // hold the named cards for moments that matter
  if (card.value >= 9) score -= 0.7;
  return score;
}

function scoreLead(card, hand, embers) {
  // Leading: favour honest mid-value cards, keep the monsters and the freebies back.
  let score = -Math.abs(card.value - 6) * 0.8;
  score -= priceOf(card, hand, embers) * 0.4;
  if (card.special) score -= 2.2;
  if (card.value <= 3) score -= 0.8;
  return score;
}

/**
 * Pick the Keeper's card. When playerCard is null the Keeper is leading the trick;
 * otherwise it is answering the player's card.
 */
export function keeperChoice(hand, embers, playerCard, rng) {
  const allowed = playableIds(hand, embers);
  let best = null;
  let bestScore = -Infinity;
  for (const card of hand) {
    if (!allowed.has(card.id)) continue;
    const base = playerCard
      ? scoreResponse(card, playerCard, hand, embers)
      : scoreLead(card, hand, embers);
    const score = base + rng() * 0.35;
    if (score > bestScore) {
      bestScore = score;
      best = card;
    }
  }
  return best;
}

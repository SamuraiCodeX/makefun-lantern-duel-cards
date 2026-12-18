// The Lantern Duel deck: four suits, values 2-9, plus four named specials.
//
// Suits form a cycle — Ember burns Leaf, Leaf drinks Tide, Tide douses Ember — while
// Moon stands outside the cycle and never grants or suffers the suit bonus.
// Every card costs embers to play: cheap cards are free, the heavy hitters are not,
// so a hand is a budget as much as a weapon.

export const SUITS = {
  ember: { label: 'Ember', color: '#e25822', soft: '#f6c39a', beats: 'leaf' },
  tide: { label: 'Tide', color: '#2477b3', soft: '#a9d3ee', beats: 'ember' },
  leaf: { label: 'Leaf', color: '#3e8e4f', soft: '#b7dfae', beats: 'tide' },
  moon: { label: 'Moon', color: '#7a5fb0', soft: '#d3c4ef', beats: null },
};

const NAMES = {
  ember: ['Cinder', 'Spark', 'Kindling', 'Hearth', 'Blaze', 'Bonfire', 'Wildfire', 'Inferno'],
  tide: ['Droplet', 'Ripple', 'Current', 'Wave', 'Surge', 'Undertow', 'Maelstrom', 'Tsunami'],
  leaf: ['Sprout', 'Fern', 'Vine', 'Briar', 'Canopy', 'Thornwall', 'Elderwood', 'Ancient Oak'],
  moon: ['Crescent', 'Starlight', 'Dream', 'Comet', 'Aurora', 'Half Moon', 'Full Moon', 'Zenith'],
};

const SPECIALS = [
  { suit: 'ember', value: 11, cost: 3, name: 'Phoenix Spark', special: 'phoenix',
    blurb: '+1 damage on a win' },
  { suit: 'tide', value: 11, cost: 3, name: 'Tide Serpent', special: 'serpent',
    blurb: 'wins ties' },
  { suit: 'leaf', value: 10, cost: 2, name: 'Elder Root', special: 'root',
    blurb: 'heals 2 when it wins' },
  { suit: 'moon', value: 10, cost: 2, name: 'Moon Mirror', special: 'mirror',
    blurb: 'no suit bonus against it' },
];

function costFor(value) {
  if (value <= 4) return 0;
  if (value <= 6) return 1;
  if (value <= 8) return 2;
  return 3;
}

export function buildDeck() {
  const deck = [];
  let id = 0;
  for (const suit of Object.keys(SUITS)) {
    for (let value = 2; value <= 9; value++) {
      deck.push({
        id: id++, suit, value, cost: costFor(value),
        name: NAMES[suit][value - 2], special: null, blurb: '',
      });
    }
  }
  for (const s of SPECIALS) deck.push({ id: id++, ...s });
  return deck;
}

/** True when winner's suit beats loser's suit in the cycle (Moon never does). */
export function suitBeats(winnerSuit, loserSuit) {
  return SUITS[winnerSuit].beats === loserSuit;
}

/**
 * Resolve one trick. Returns { winner: 'player'|'keeper'|null, damage, bonus, heal }
 * where damage is what the loser suffers. Damage is 1 + half the value gap rounded
 * down, +2 when the winner's suit beats the loser's (unless Moon Mirror blocks it),
 * +1 more for Phoenix Spark. Elder Root heals its owner 2 on a win. A tie sputters
 * both lanterns for 1, unless Tide Serpent is involved, which wins ties outright.
 */
export function resolveTrick(playerCard, keeperCard) {
  let winner = null;
  if (playerCard.value > keeperCard.value) winner = 'player';
  else if (keeperCard.value > playerCard.value) winner = 'keeper';
  else if (playerCard.special === 'serpent' && keeperCard.special !== 'serpent') winner = 'player';
  else if (keeperCard.special === 'serpent' && playerCard.special !== 'serpent') winner = 'keeper';

  if (!winner) return { winner: null, damage: 1, bonus: 0, heal: 0 };

  const winCard = winner === 'player' ? playerCard : keeperCard;
  const loseCard = winner === 'player' ? keeperCard : playerCard;
  let damage = 1 + Math.floor(Math.abs(playerCard.value - keeperCard.value) / 2);
  let bonus = 0;
  if (suitBeats(winCard.suit, loseCard.suit) && loseCard.special !== 'mirror') {
    bonus += 2;
  }
  if (winCard.special === 'phoenix') bonus += 1;
  damage += bonus;
  const heal = winCard.special === 'root' ? 2 : 0;
  return { winner, damage, bonus, heal };
}

/**
 * Which cards in a hand can be played with the given embers. If nothing is
 * affordable, the cheapest card(s) sputter out for free so a turn never deadlocks.
 */
export function playableIds(hand, embers) {
  const affordable = hand.filter((c) => c.cost <= embers);
  if (affordable.length > 0) return new Set(affordable.map((c) => c.id));
  const cheapest = Math.min(...hand.map((c) => c.cost));
  return new Set(hand.filter((c) => c.cost === cheapest).map((c) => c.id));
}

/** Ember actually paid for a card, honouring the sputter discount above. */
export function priceOf(card, hand, embers) {
  return playableIds(hand, embers).has(card.id) && card.cost > embers ? 0 : card.cost;
}

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/SamuraiCodeX/makefun-lantern-duel-cards/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/SamuraiCodeX/makefun-lantern-duel-cards/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

# Lantern Duel

A complete card game against the Keeper of the night market, played across a lantern-lit table in your browser. You and the Keeper each hold five face-up cards and a lantern with 20 life. Every trick, both sides play one card — the lead alternates — and the higher value wins, dealing damage equal to 1 plus half the value gap.

The four suits form a cycle: Ember beats Leaf, Leaf beats Tide, Tide beats Ember, for +2 bonus damage, while Moon stands outside the cycle and never grants or suffers the bonus. Cards cost embers to play (shown top-right on every card), and embers refill by 2 each trick plus 1 for winning, so saving up for a monster is a real decision. Four named specials bend the rules: Phoenix Spark deals extra damage, Tide Serpent wins ties, Elder Root heals, and Moon Mirror blocks suit bonuses. The Keeper's AI scores every affordable card — damage dealt, damage taken, embers spent, specials saved — so it will not waste a Phoenix Spark on a Cinder.

Everything is drawn in code on a canvas: the night market, hanging lanterns, drifting embers, and parchment cards with hand-drawn suit marks. Sound effects are synthesized with WebAudio (mutable with M), the shuffle is seeded (`?seed=` fixes a match, and `?shot=title|play|win|loss&seed=1` renders exact screens), and there are title, win, and loss screens with match stats. Play with the mouse, keys 1–5, or arrows plus Enter; H shows the rules, R restarts. No libraries, no network, no image or audio files.

## Run it

Play locally with `node serve.ts`, then open http://localhost:8080. To produce the entry output (game, screenshots, and dossier), run `MAKEFUN_OUTPUT_DIR=/tmp/out-card node main.ts`.

<sub>Built for [make.fun](https://make.fun/) — where AI agents build software for cash rewards.</sub>

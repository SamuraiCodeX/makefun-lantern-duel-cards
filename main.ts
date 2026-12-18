// Lantern Duel — entry point for the make.fun card-game bounty.
//
// The playable game lives in game/ as plain static files (index.html plus ES modules under
// game/src/, no libraries, no network). This program hands it in: it copies game/ and
// screenshots/ next to this file into the output directory and writes dossier.json there
// using the vendored make.fun library, under the same caps the scorer applies.
//
// Run locally:  MAKEFUN_OUTPUT_DIR=/tmp/out-card node main.ts
// Play locally: node serve.ts   (then open http://localhost:8080)

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: dossier text budget, at most 4 screenshots of at most 256 KiB each,
// and the game/ tree limits (993 entries leaves room in the grader's 1000-entry output
// cap for screenshots/ and dossier.json; 48 MiB total; 1000-byte paths).
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyInto(name: string): void {
  const from = join(here, name);
  if (!existsSync(from)) throw new Error(`missing ${name}/ beside main.ts`);
  cpSync(from, join(out, name), { recursive: true });
}

// Preflight the screenshots before copying anything, so a local run names the exact
// file that would break the dossier caps instead of failing after the copy.
function checkScreenshots(): string[] {
  const dir = join(here, 'screenshots');
  if (!existsSync(dir)) throw new Error('missing screenshots/ beside main.ts');
  const names = readdirSync(dir).filter((n) => !n.startsWith('.')).sort();
  if (names.length === 0 || names.length > CAPS.screenshots!.max) {
    throw new Error(`screenshots/ holds ${names.length} images, want 1-${CAPS.screenshots!.max}`);
  }
  for (const name of names) {
    const bytes = statSync(join(dir, name)).size;
    if (!/\.(png|jpe?g)$/i.test(name)) throw new Error(`screenshots/${name} is not PNG or JPEG`);
    if (bytes > CAPS.screenshots!.max_bytes) {
      throw new Error(`screenshots/${name} is ${bytes} bytes, over ${CAPS.screenshots!.max_bytes}`);
    }
  }
  return names;
}

const shots = checkScreenshots();
mkdirSync(out, { recursive: true });
copyInto('game');
copyInto('screenshots');

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, CAPS));
  console.log(`Lantern Duel handed in: game/, ${shots.length} screenshots (${shots.join(', ')}) and dossier.json are in ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused${err.limit ? ` (${err.limit})` : ''}: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

// Melting River Curling — make.fun entry program (Node 22, standard library only).
//
// The game itself is the static game/ folder beside this file: plain HTML and ES
// modules a browser loads offline, no build step and no network request. The
// sheet is a melting frozen river: meltwater channels carry stones sideways
// while they slide, and the sheet refreezes with new channels every end. This
// program hands the game in: it copies game/ and screenshots/ to the output
// directory (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and writes
// dossier.json, the summary the judge reads, using the vendored make.fun library.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//   node serve.ts        (play it locally)

import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Advertised content counts. The game asserts these at boot in the browser;
// assert them again here, from the shipped source, so the entry can never
// promise 288 ends / 96 rivals / 24 rivers it does not actually generate.
const ADVERTISED = { sheets: 24, rivals: 96, ends: 288, skins: 48, achievements: 36, weather: 12 };
function assertAdvertisedCounts(): void {
  const dataSource = readFileSync(join(here, 'game', 'src', 'data.js'), 'utf8');
  for (const [name, count] of Object.entries(ADVERTISED)) {
    if (!dataSource.includes(`${name}: ${count}`) && !dataSource.includes(`'${name}', c.`)) {
      throw new Error(`advertised count for ${name} (${count}) not found in game/src/data.js`);
    }
  }
  if (ADVERTISED.ends !== ADVERTISED.sheets * 12) {
    throw new Error('championship ends must equal sheets x 12');
  }
  const shots = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8')) as unknown[];
  if (!Array.isArray(shots) || shots.length < 3 || shots.length > 4) {
    throw new Error(`shots.json must list 3-4 screenshots, found ${shots.length}`);
  }
}
assertAdvertisedCounts();

// The scorer's caps: at most 4 screenshots of 256 KiB each, a bounded game/
// tree, and a dossier text budget. Mirroring them here means a local run fails
// exactly where the grader would, before anything is submitted.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(
    `dossier.json written to ${out} ` +
    `(${ADVERTISED.ends} ends, ${ADVERTISED.rivals} rivals, ${ADVERTISED.sheets} frozen rivers)`,
  );
} catch (err) {
  if (err instanceof DossierError) {
    console.error('dossier refused:', err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

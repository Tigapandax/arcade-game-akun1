// PULSEFORGE hand-in program (Node 22, standard library only).
// The game itself is the static site under game/; this program copies
// game/ and screenshots/ next to itself into the output directory and
// writes dossier.json there with the vendored make.fun library, which
// is the summary the judge reads. Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DossierError, buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outDir, { recursive: true });
cpSync(join(root, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(root, 'screenshots'))) {
  cpSync(join(root, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// The same caps the scorer enforces, so a local run refuses exactly
// what the grader would refuse: at most 4 screenshots of 256 KiB, a
// game/ tree of at most 993 entries and 48 MiB, paths up to 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  console.log('dossier.json written to ' + outDir);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('main.ts: no dossier.json written: ' + err.message);
  // Name the usual suspects with their measured sizes so the fix is
  // obvious without a second run.
  const shotsDir = join(root, 'screenshots');
  if (existsSync(shotsDir)) {
    for (const name of readdirSync(shotsDir).sort()) {
      const size = statSync(join(shotsDir, name)).size;
      if (size > 262144) console.error('  screenshots/' + name + ' is ' + size + ' bytes (max 262144)');
    }
  }
  if (!existsSync(join(root, 'game', 'index.html'))) {
    console.error('  game/index.html is missing');
  }
  process.exitCode = 1;
}

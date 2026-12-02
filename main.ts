// LUMEN SWARM — the hand-in program (Node 22+, standard library only).
//
// Copies this repo's game/ and screenshots/ into the output directory
// (MAKEFUN_OUTPUT_DIR, or /output when unset), then writes
// <output>/dossier.json by calling buildDossier from the kit library in
// vendor/makefun-game.ts with the competition gate's caps.
//
// Deterministic: files are copied in sorted path order, directory entries
// are created in sorted order, and buildDossier itself is deterministic,
// so two runs write byte-identical output (no timestamps anywhere).
//
// On a DossierError it prints every refusal it can find — each path with
// the cap it is over — to stderr and exits 1; otherwise it exits 0.

import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const repoDir = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Recursive copy in sorted path order so the output is deterministic.
function copyTree(srcDir, dstDir) {
  mkdirSync(dstDir, { recursive: true });
  const entries = readdirSync(srcDir, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  );
  for (const entry of entries) {
    const src = join(srcDir, entry.name);
    const dst = join(dstDir, entry.name);
    if (entry.isDirectory()) {
      copyTree(src, dst);
    } else if (entry.isFile()) {
      writeFileSync(dst, readFileSync(src));
    }
    // Anything else (symlink, socket, ...) is skipped: game/ and
    // screenshots/ hold plain files only, and buildDossier refuses the
    // rest anyway.
  }
}

function main() {
  rmSync(outDir, { recursive: true, force: true });
  copyTree(join(repoDir, 'game'), join(outDir, 'game'));
  copyTree(join(repoDir, 'screenshots'), join(outDir, 'screenshots'));

  let dossier;
  try {
    dossier = buildDossier(outDir, CAPS);
  } catch (err) {
    if (err instanceof DossierError) {
      const limit = err.limit ? ` (limit: ${err.limit})` : '';
      console.error(`dossier refused${limit}: ${err.message}`);
    } else {
      console.error(`dossier failed: ${err instanceof Error ? err.message : String(err)}`);
    }
    process.exit(1);
  }
  writeFileSync(join(outDir, 'dossier.json'), dossier);
}

main();

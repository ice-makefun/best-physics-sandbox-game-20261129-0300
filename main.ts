// Tumbleworks hand-in program (Node 22, standard library only). It copies
// game/ and screenshots/ from beside this file into the output directory and
// writes /output/dossier.json with the vendored make.fun library.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The program never deletes the output directory itself: it only clears the
// three entries it owns inside it (game/, screenshots/, dossier.json) and
// then recreates them, so a second run writes byte-identical output.

import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Clear only what this program owns inside the output directory.
for (const name of ['game', 'screenshots', 'dossier.json']) {
  const target = join(out, name);
  if (existsSync(target)) rmSync(target, { recursive: true, force: true });
}
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the
// bytes; the others refuse an entry the scorer would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one found, each
  // path with the cap it is over, and exit 1.
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

// ---- dossier refusal report: every refusal buildDossier would make ----

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function readDir(path: string, shown: string, found: string[]) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    found.push(`dossier: ${shown} cannot be read`);
    return [];
  }
}

function count(n: number): string {
  return n.toLocaleString('en-US');
}

/**
 * Every refusal buildDossier would make of `dir` under `caps`, one line
 * each: a cap broken (`dossier cap:`) with the path over it and what was
 * measured, or another rule a file breaks (`dossier:`). It reads only
 * directory listings and each screenshot's first 8 bytes.
 */
function findRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];

  // game/: every file and directory, the files' sizes summed, paths checked.
  const gameDir = join(dir, 'game');
  const maxEntries = caps.game_max_files ?? Infinity;
  const maxBytes = caps.game_max_bytes ?? Infinity;
  const maxPath = caps.game_path_max_bytes ?? 1000;
  if (!isDir(gameDir)) {
    found.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
  } else {
    let entries = 0;
    let total = 0;
    let indexBytes: number | null = null;
    let indexIsDir = false;
    const longPaths: string[] = [];
    const stack: string[] = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      for (const e of readDir(rel === '' ? gameDir : join(gameDir, rel), rel === '' ? 'game/' : `game/${rel}/`, found)) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        if (Buffer.byteLength(path) > maxPath) {
          longPaths.push(`dossier cap: game/${path} is a path of ${count(Buffer.byteLength(path))} bytes (max ${count(maxPath)})`);
        }
        entries++;
        const st = lstatSync(join(gameDir, path));
        if (st.isDirectory()) {
          if (path === 'index.html') indexIsDir = true;
          stack.push(path);
        } else if (st.isFile()) {
          total += st.size;
          if (path === 'index.html') indexBytes = st.size;
        } else {
          found.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
        }
      }
    }
    found.push(...longPaths.slice(0, 5));
    if (longPaths.length > 5) found.push(`dossier cap: ... and ${count(longPaths.length - 5)} more paths under game/ over ${count(maxPath)} bytes`);
    if (entries > maxEntries) found.push(`dossier cap: game/ has ${count(entries)} files and directories (max ${count(maxEntries)})`);
    if (total > maxBytes) found.push(`dossier cap: game/'s files come to ${count(total)} bytes (max ${count(maxBytes)})`);
    if (indexIsDir) found.push('dossier: game/index.html is a directory, not the page');
    else if (indexBytes === null) found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (indexBytes > 1024 * 1024) found.push(`dossier cap: game/index.html is ${count(indexBytes)} bytes (max ${count(1024 * 1024)})`);
  }

  // screenshots/: plain files whose names do not start with '.', in name order.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readDir(shotsDir, 'screenshots/', found)
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${count(shots.length)} files (max ${count(maxShots)}): ${shots.join(', ')}`);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const bytes = lstatSync(path).size;
      if (bytes > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${count(bytes)} bytes (max ${count(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const isPng = head.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
    }
  }
  return found;
}

/** What main.ts prints on stderr when buildDossier refuses. */
function refusalReport(dir: string, caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = findRefusals(dir, caps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words still apply.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}

// Far Reach — the hand-in program for the best-space-exploration-game bounty.
//
// The game itself lives in game/ as plain static files (index.html plus its ES
// modules, no build step, no network request). This program is only the
// courier: it stages game/ and screenshots/ into the grader's output folder
// and asks the vendored make.fun library to write the dossier the judge
// reads. Run it from this directory with Node 22:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Outside the grader MAKEFUN_OUTPUT_DIR stands in for /output.

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
} from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

// Where the game lives on disk, and where the staged copy goes.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const stageDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own limits (see the kit's reference/gate.json). Only
// text_max_bytes shapes the dossier's bytes; the rest refuse an entry the
// scorer would refuse — too many screenshots, one too big, too many files
// under game/ or too many bytes in all, or a path under game/ too long.
// game/ counts against /output's own 1,000-entry cap beside screenshots/
// and dossier.json, so the numbers below leave room.
const dossierCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

stageEntry();
writeDossier();

// Copy game/ and screenshots/ from beside this file into the stage folder.
function stageEntry(): void {
  const gameDir = path.join(repoRoot, 'game');
  if (!fs.existsSync(gameDir)) {
    console.error('main.ts: game/ is missing — nothing to hand in');
    process.exit(1);
  }
  fs.mkdirSync(stageDir, { recursive: true });
  fs.cpSync(gameDir, path.join(stageDir, 'game'), {
    recursive: true,
  });
  fs.mkdirSync(path.join(stageDir, 'screenshots'), { recursive: true });
  const shots = path.join(repoRoot, 'screenshots');
  if (fs.existsSync(shots)) {
    fs.cpSync(shots, path.join(stageDir, 'screenshots'), { recursive: true });
  }
}

// Ask the vendored library to write dossier.json for the staged entry.
function writeDossier(): void {
  try {
    fs.writeFileSync(
      path.join(stageDir, 'dossier.json'),
      buildDossier(stageDir, dossierCaps),
    );
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    // buildDossier stops at the first refusal it meets; list every one, each
    // path with the cap it breaks, and exit 1. The grader keeps a run's
    // output, so a local run is where this gets read before submitting.
    console.error(describeRefusal(stageDir, 'game', dossierCaps, err));
    process.exitCode = 1;
  }
}

// ---- dossier refusals: the same checks buildDossier makes, listed in full ----

type TreeKind = 'game' | 'app';

// Format a count with thousands separators, as the starter's report does.
function prettyCount(value: number): string {
  return value.toLocaleString('en-US');
}

// Look up one of the tree caps (max_files / max_bytes / path_max_bytes)
// for the tree being checked, or undefined when the caps carry none.
function treeCap(
  caps: DossierCaps,
  root: TreeKind,
  key: 'max_files' | 'max_bytes' | 'path_max_bytes',
): number | undefined {
  const table = caps as unknown as Record<string, number | undefined>;
  return table[`${root}_${key}`];
}

function isDir(p: string): boolean {
  try {
    return fs.lstatSync(p).isDirectory();
  } catch {
    return false;
  }
}

// Read one directory, recording a refusal when it cannot be read at all.
function readDir(p: string, shown: string, problems: string[]) {
  try {
    return fs.readdirSync(p, { withFileTypes: true });
  } catch {
    problems.push(`dossier: ${shown} cannot be read`);
    return [];
  }
}

// Every refusal buildDossier would make of `dir` under `caps`, one line
// each. A cap refusal names the path over it and what was measured (a count
// or bytes); any other broken rule names the file. `root` is the directory
// the kit hands in, game or app. Only directory listings and each
// screenshot's first 8 bytes are read here.
function collectRefusals(
  dir: string,
  root: TreeKind,
  caps: DossierCaps,
): string[] {
  const problems: string[] = [];
  const treeDir = path.join(dir, root);
  const entryCap = treeCap(caps, root, 'max_files') ?? Infinity;
  const bytesCap = treeCap(caps, root, 'max_bytes') ?? Infinity;
  const pathCap = treeCap(caps, root, 'path_max_bytes') ?? GAME_PATH_MAX_BYTES;

  if (!isDir(treeDir)) {
    problems.push(
      `dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`,
    );
  } else {
    const files: Array<{ path: string; bytes: number }> = [];
    const dirs: string[] = [];
    const overlong: string[] = [];
    const perTop = new Map<string, number>();
    let entries = 0;
    const walk = (rel: string): void => {
      const shown = rel === '' ? `${root}/` : `${root}/${rel}/`;
      const abs = rel === '' ? treeDir : path.join(treeDir, rel);
      for (const entry of readDir(abs, shown, problems)) {
        const relPath = rel === '' ? entry.name : `${rel}/${entry.name}`;
        if (Buffer.byteLength(relPath) > pathCap) {
          overlong.push(
            `dossier cap: ${root}/${relPath} is a path of ${prettyCount(Buffer.byteLength(relPath))} bytes (max ${prettyCount(pathCap)})`,
          );
        }
        entries += 1;
        const top = relPath.split('/')[0] ?? '';
        const st = fs.lstatSync(path.join(treeDir, relPath));
        if (st.isDirectory()) {
          dirs.push(relPath);
          walk(relPath);
        } else if (st.isFile()) {
          files.push({ path: relPath, bytes: st.size });
        } else {
          problems.push(
            `dossier: ${root}/${relPath} is a symbolic link or special file (${root}/ holds plain files and directories only)`,
          );
        }
        if (rel !== '') perTop.set(top, (perTop.get(top) ?? 0) + 1);
      }
    };
    walk('');
    problems.push(...overlong.slice(0, 5));
    if (overlong.length > 5) {
      problems.push(
        `dossier cap: ... and ${prettyCount(overlong.length - 5)} more paths under ${root}/ over ${prettyCount(pathCap)} bytes`,
      );
    }
    if (entries > entryCap) {
      const biggest = [...perTop.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([top, count]) => `${root}/${top}/ (${prettyCount(count)})`);
      problems.push(
        `dossier cap: ${root}/ has ${prettyCount(entries)} files and directories (max ${prettyCount(entryCap)})${biggest.length > 0 ? `; the most in ${biggest.join(', ')}` : ''}`,
      );
    }
    const totalBytes = files.reduce((sum, f) => sum + f.bytes, 0);
    if (totalBytes > bytesCap) {
      const largest = [...files]
        .sort((a, b) => b.bytes - a.bytes)
        .slice(0, 3)
        .map((f) => `${root}/${f.path} (${prettyCount(f.bytes)} bytes)`);
      problems.push(
        `dossier cap: ${root}/'s files come to ${prettyCount(totalBytes)} bytes (max ${prettyCount(bytesCap)}); the largest: ${largest.join(', ')}`,
      );
    }
    const index = files.find((f) => f.path === 'index.html');
    if (dirs.includes('index.html')) {
      problems.push(`dossier: ${root}/index.html is a directory, not the page`);
    } else if (index === undefined) {
      problems.push(
        `dossier: ${root}/index.html is missing (the page a browser opens, at ${root}/'s root)`,
      );
    } else if (index.bytes > INDEX_HTML_MAX_BYTES) {
      problems.push(
        `dossier cap: ${root}/index.html is ${prettyCount(index.bytes)} bytes (max ${prettyCount(INDEX_HTML_MAX_BYTES)})`,
      );
    }
  }

  // screenshots/: plain files whose names do not start with '.', in name
  // order, as buildDossier reads them.
  const shotsDir = path.join(dir, 'screenshots');
  const shotCap = Math.min(
    caps.screenshots?.max ?? DOSSIER_MAX_IMAGES,
    DOSSIER_MAX_IMAGES,
  );
  const shotBytesCap = Math.min(
    caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES,
    DOSSIER_MAX_BYTES,
  );
  if (!isDir(shotsDir)) {
    problems.push(
      'dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)',
    );
  } else {
    const shots = readDir(shotsDir, 'screenshots/', problems)
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) {
      problems.push(
        'dossier: screenshots/ holds no image (the first by name is the cover)',
      );
    }
    if (shots.length > shotCap) {
      problems.push(
        `dossier cap: screenshots/ has ${prettyCount(shots.length)} files (max ${prettyCount(shotCap)}): ${shots.join(', ')}`,
      );
    }
    const pngHead = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const shotPath = path.join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(
          `dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`,
        );
      }
      const bytes = fs.lstatSync(shotPath).size;
      if (bytes > shotBytesCap) {
        problems.push(
          `dossier cap: screenshots/${name} is ${prettyCount(bytes)} bytes (max ${prettyCount(shotBytesCap)})`,
        );
      }
      const head = Buffer.alloc(8);
      const fd = fs.openSync(shotPath, 'r');
      try {
        fs.readSync(fd, head, 0, 8, 0);
      } finally {
        fs.closeSync(fd);
      }
      if (
        !head.equals(pngHead) &&
        !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)
      ) {
        problems.push(
          `dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`,
        );
      }
    }
  }
  return problems;
}

// What main.ts prints on stderr when buildDossier refuses: every refusal
// collectRefusals finds, then buildDossier's own words.
function describeRefusal(
  dir: string,
  root: TreeKind,
  caps: DossierCaps,
  err: Error,
): string {
  let found: string[] = [];
  try {
    found = collectRefusals(dir, root, caps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below still
    // name what it refused.
  }
  if (found.length === 0) {
    return `main.ts: no dossier.json written: ${err.message}`;
  }
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}

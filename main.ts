// Entry point for make.fun bounty best-open-world-game-20261224-0000 (Node 22, stdlib only).
// Copies game/ and screenshots/ into MAKEFUN_OUTPUT_DIR (default /output) and emits dossier.json.
import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readdirSync, readSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const gameSrc = join(rootDir, 'game');
const shotsSrc = join(rootDir, 'screenshots');

mkdirSync(outputDir, { recursive: true });
cpSync(gameSrc, join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(shotsSrc)) {
  cpSync(shotsSrc, join(outputDir, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function countShotImages(dir: string): number {
  if (!existsSync(dir)) return 0;
  try {
    return readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .length;
  } catch {
    return 0;
  }
}

const outShotsDir = join(outputDir, 'screenshots');
if (countShotImages(outShotsDir) === 0 && !process.env.CI) {
  console.warn('main.ts: screenshots/ has no rendered images yet — skipping dossier.json until real screenshots are added.');
  console.warn('main.ts: expected 4 real screenshots matching shots.json (1-cover.jpg, 2-vehicle.jpg, 3-map.jpg, 4-quest.jpg).');
  process.exitCode = 0;
} else {
  try {
    writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(formatRefusalReport(outputDir, caps, err));
    process.exitCode = 1;
  }
}

function formatRefusalReport(dir: string, limits: DossierCaps, err: Error): string {
  const issues: string[] = [];
  const fmt = (n: number): string => n.toLocaleString('en-US');

  const gameDir = join(dir, 'game');
  if (!existsSync(gameDir) || !lstatSync(gameDir).isDirectory()) {
    issues.push('dossier: game/ is missing or not a directory');
  } else {
    let entries = 0;
    let totalBytes = 0;
    const files: { rel: string; size: number }[] = [];
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      const full = rel ? join(gameDir, rel) : gameDir;
      for (const entry of readdirSync(full, { withFileTypes: true })) {
        const nextRel = rel ? `${rel}/${entry.name}` : entry.name;
        const pathBytes = Buffer.byteLength(nextRel);
        const maxPath = limits.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
        if (pathBytes > maxPath) {
          issues.push(`dossier cap: game/${nextRel} path is ${fmt(pathBytes)} bytes (max ${fmt(maxPath)})`);
        }
        entries += 1;
        const st = lstatSync(join(gameDir, nextRel));
        if (st.isDirectory()) {
          stack.push(nextRel);
        } else if (st.isFile()) {
          totalBytes += st.size;
          files.push({ rel: nextRel, size: st.size });
        } else {
          issues.push(`dossier: game/${nextRel} must be a plain file or directory`);
        }
      }
    }
    const maxFiles = limits.game_max_files ?? Infinity;
    const maxBytes = limits.game_max_bytes ?? Infinity;
    if (entries > maxFiles) {
      issues.push(`dossier cap: game/ has ${fmt(entries)} entries (max ${fmt(maxFiles)})`);
    }
    if (totalBytes > maxBytes) {
      issues.push(`dossier cap: game/ totals ${fmt(totalBytes)} bytes (max ${fmt(maxBytes)})`);
    }
    const idx = files.find((f) => f.rel === 'index.html');
    if (!idx) {
      issues.push('dossier: game/index.html is missing');
    } else if (idx.size > INDEX_HTML_MAX_BYTES) {
      issues.push(`dossier cap: game/index.html is ${fmt(idx.size)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(limits.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(limits.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (!existsSync(shotsDir) || !lstatSync(shotsDir).isDirectory()) {
    issues.push('dossier: screenshots/ is missing or not a directory');
  } else {
    const names = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (names.length === 0) issues.push('dossier: screenshots/ contains no images');
    if (names.length > maxShots) issues.push(`dossier cap: screenshots/ has ${fmt(names.length)} files (max ${fmt(maxShots)})`);
    for (const name of names) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        issues.push(`dossier: screenshots/${name} has an invalid filename`);
      }
      const p = join(shotsDir, name);
      const size = lstatSync(p).size;
      if (size > maxShotBytes) {
        issues.push(`dossier cap: screenshots/${name} is ${fmt(size)} bytes (max ${fmt(maxShotBytes)})`);
      }
      const head = Buffer.alloc(8);
      const fd = openSync(p, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const isPng = head.equals(pngMagic);
      const isJpg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpg) {
        issues.push(`dossier: screenshots/${name} is neither PNG nor JPEG`);
      }
    }
  }

  if (issues.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written (${issues.length} issue${issues.length === 1 ? '' : 's'}):`,
    ...issues.map((line) => `  ${line}`),
    `(buildDossier stopped at: ${err.message})`,
  ].join('\n');
}

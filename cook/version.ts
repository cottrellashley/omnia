import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');

/** All that the code of the cook leans on in this repository. */
const OWN = ['cook', 'contract', 'kit', 'limits', 'package-lock.json'];

/**
 * Which cook this is: one word that changes with its code, and with whatever else could make a page come out otherwise.
 * That is how this Node packs a page, and how it writes the letters of a name small.
 */
export function thisCook(): string {
  const { zlib, unicode } = process.versions;
  const hash = createHash('sha256').update(JSON.stringify([zlib, unicode, process.arch]));
  for (const path of OWN.flatMap((path) => filesUnder(join(ROOT, path)))) {
    hash.update(path.slice(ROOT.length)).update(readFileSync(path));
  }
  return hash.digest('hex');
}

function filesUnder(path: string): string[] {
  if (!existsSync(path)) return [];
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path)
    .sort()
    .flatMap((name) => filesUnder(join(path, name)));
}

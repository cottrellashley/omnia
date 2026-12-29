import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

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

/** A file that another one takes something in from, and not only the name of a type. */
const TAKEN_IN = /^(?:import|export)\s+(?!type\b)(?:[^';]*?\sfrom\s+)?'(\.[^']+)'/gm;

/**
 * One word that changes with the code of a file of this repository, and of all that it takes in. The path is told from the
 * top of the repository.
 */
export function codeOf(path: string): string {
  const found = new Map<string, string>();
  for (let next = [resolve(ROOT, path)]; next.length > 0; ) {
    const [file = '', ...more] = next;
    next = more;
    if (found.has(file)) continue;
    const text = readFileSync(file, 'utf8');
    found.set(file, text);
    next.push(...[...text.matchAll(TAKEN_IN)].map(([, taken = '']) => resolve(dirname(file), taken)));
  }
  const each = [...found].map(([file, text]) => [relative(ROOT, file), text]);
  const inOrder = each.sort(([a = ''], [b = '']) => (a < b ? -1 : 1));
  return createHash('sha256').update(JSON.stringify(inOrder)).digest('hex');
}

function filesUnder(path: string): string[] {
  if (!existsSync(path)) return [];
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path)
    .sort()
    .flatMap((name) => filesUnder(join(path, name)));
}

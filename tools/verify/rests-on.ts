import { dirname, join } from 'node:path/posix';
import type { Repository } from './repository.ts';

/*
 * What a file rests on, as far as its text tells: whatever is named in it, whatever is named in that, and so on. This reads
 * nothing but text, so a machine can ask before anything is installed there.
 */

/** Files that can name others. What only holds data names none. */
const NAMES_OTHERS = /\.(?:[cm]?[jt]s|html|css|wgsl)$/;

/** What stands in quotes of any sort, on one line. */
const IN_QUOTES = /(['"`])((?:(?!\1)[^\n\\])*)\1/g;

/**
 * Says of any path whether some files rest on it. A file is named by the way from where it is named, as in './ball.ts', or
 * from the root of the repository, as in 'tests/worlds/one'. Where a folder is named, they rest on all that lies in it.
 */
export function restsOn(files: readonly string[], here: Repository): (path: string) => boolean {
  const known = new Set(here.files);
  const folders = new Set(here.files.flatMap(foldersOf));
  const [found, inside] = [new Set<string>(), new Set<string>()];
  const next = [...files];
  for (let path = next.pop(); path !== undefined; path = next.pop()) {
    if (found.has(path)) continue;
    found.add(path);
    if (!NAMES_OTHERS.test(path)) continue;
    for (const named of namedIn(here.text(path), dirname(path))) {
      if (known.has(named)) next.push(named);
      else if (folders.has(named) && !inside.has(named)) {
        inside.add(named);
        next.push(...here.files.filter((file) => file.startsWith(`${named}/`)));
      }
    }
  }
  return (path) => found.has(path) || foldersOf(path).some((folder) => inside.has(folder));
}

/** All that is named in a text that stands in a folder. What is worked out from there on is anything in what is named. */
function namedIn(text: string, folder: string): string[] {
  return [...text.matchAll(IN_QUOTES)].flatMap(([, , quoted = '']) => {
    const [whole = ''] = quoted.split(/[?#]/);
    const [certain = ''] = whole.split(/\$\{|\*/);
    const said = certain === whole ? whole : certain.slice(0, certain.lastIndexOf('/') + 1);
    if (!said.includes('/')) return [];
    const path = said.startsWith('.') ? join(folder, said) : join(said.replace(/^\//, ''));
    return [path.replace(/\/$/, '')];
  });
}

/** Every folder that a file lies in. The root is none of them, because all lies in that. */
function foldersOf(path: string): string[] {
  const parts = path.split('/').slice(0, -1);
  return parts.map((_, at) => parts.slice(0, at + 1).join('/'));
}

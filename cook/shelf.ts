import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PageName } from '../contract/pages.ts';
import type { PageFile } from './page.ts';

/** Where the files of the pages lie, each under the name of its page. */
export interface Shelf {
  has(name: PageName): boolean;
  /** The file of a page, packed as it was put there. */
  read(name: PageName): Uint8Array<ArrayBuffer> | undefined;
  /** How many bytes come over the line for a page. */
  bytes(name: PageName): number;
  put(page: PageFile): void;
  names(): readonly PageName[];
  take(name: PageName): void;
}

/**
 * A shelf that is a folder. Whatever else lies there, such as a piece of a page from a cook that was broken off, counts
 * as a page that nobody asks for, so the next cook takes it away.
 */
export function shelfIn(folder: string): Shelf {
  mkdirSync(folder, { recursive: true });
  const held = new Set(readdirSync(folder));
  return {
    has: (name) => held.has(name),
    read: (name) => (held.has(name) ? new Uint8Array(readFileSync(join(folder, name))) : undefined),
    bytes: (name) => (held.has(name) ? statSync(join(folder, name)).size : 0),
    put({ name, file }) {
      writeWhole(join(folder, name), file);
      held.add(name);
    },
    names: () => [...held],
    take(name) {
      rmSync(join(folder, name), { force: true });
      held.delete(name);
    },
  };
}

/** Writes a file, and gives it its name only once all of it is there. So half of one is never taken for the whole. */
export function writeWhole(path: string, data: string | Uint8Array): void {
  const unfinished = `${path}.unfinished`;
  writeFileSync(unfinished, data);
  renameSync(unfinished, path);
}

/** A shelf that is gone when the program ends. */
export function shelfInMemory(pages: readonly PageFile[] = []): Shelf {
  const files = new Map(pages.map(({ name, file }) => [name, file]));
  return {
    has: (name) => files.has(name),
    read: (name) => files.get(name),
    bytes: (name) => files.get(name)?.length ?? 0,
    put: ({ name, file }) => void files.set(name, file),
    names: () => [...files.keys()],
    take: (name) => void files.delete(name),
  };
}

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { PNG } from 'pngjs';
import type { Picture } from './pixels.ts';

export const REPOSITORY = resolve(import.meta.dirname, '../..');

/**
 * What draws the pictures here. Another stack may round a colour another way, so each has last pictures of its own, and
 * is held against no other. All have the same pinned Chrome, so its version is not named. When the pin moves, the new
 * Chrome is held against the pictures of the old one, and that change says which of them it alters.
 */
export const STACK = `software-chip-${process.platform}-${process.arch}`;

/** Where the last picture of a view lies, by its path in the repository. */
export function pathOfLast(name: string): string {
  return `tests/photographs/last/${STACK}/${name}.png`;
}

/** Git ignores this folder. */
export const ALTERED = 'tests/photographs/altered';

/** Where the last picture of a view and the new one are left side by side when they differ. */
export function pathOfBoth(name: string): string {
  return `${ALTERED}/${name}.png`;
}

/** Reads a picture by its path in the repository, or nothing where there is none. */
export function readPicture(path: string, repository = REPOSITORY): Picture | undefined {
  const file = join(repository, path);
  if (!existsSync(file)) return undefined;
  const { width, height, data } = PNG.sync.read(readFileSync(file));
  return { across: width, down: height, pixels: data };
}

export function writePicture(path: string, { across, down, pixels }: Picture): void {
  const png = new PNG({ width: across, height: down });
  png.data.set(pixels);
  const file = join(REPOSITORY, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, PNG.sync.write(png));
}

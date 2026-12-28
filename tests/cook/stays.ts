import { OWN_BYTES, STAY_BYTES, STEPS_ACROSS, type Stays } from '../../contract/lives.ts';
import type { StaysHeader } from '../../contract/pages.ts';
import { type Directory, directoryOn } from '../../cook/directory/reader.ts';
import { type Lives, livesOn, pagesOfStays } from '../../cook/lives/lives.ts';
import type { Standing } from '../../cook/lives/standing.ts';
import { directoryPage } from '../../cook/page.ts';
import { type Shelf, shelfInMemory } from '../../cook/shelf.ts';
import { readOnce } from './cooked.ts';
import { TOWN_RELEASE, townCarried } from './town.ts';

/** What has been cooked of some that stand on the ball of the town, with its pages on a shelf. */
export interface CookedLives extends Lives {
  readonly shelf: Shelf;
  readonly read: Directory;
}

/** Cooks some that stand on the ball of the town. The pages of any `others` are made before, each group for itself. */
export async function cookedLives(
  standing: readonly Standing[],
  ...others: readonly (readonly Standing[])[]
): Promise<CookedLives> {
  const before = await Promise.all(others.map((some) => pagesOfStays(townCarried(some), TOWN_RELEASE)));
  const made = before.map(({ list }) => list);
  const lives = await livesOn({ ...townCarried(standing), made }, TOWN_RELEASE);
  if (!lives) throw new Error('Nothing stands here.');
  const shelf = shelfInMemory([...before.flatMap(({ files }) => files), ...lives.pages]);
  for (const page of lives.directory) shelf.put(await directoryPage(page));
  return { ...lives, shelf, read: readOnce(directoryOn(shelf, TOWN_RELEASE.name)) };
}

/** One stay as the table of a page tells of it. */
export interface Told {
  /** Its number, out of the bytes that are left to whoever draws it. */
  readonly number: number;
  readonly start: number;
  readonly end: number;
  /** Its place on the whole face, as shares from the left and from the bottom. */
  readonly face: number;
  readonly across: number;
  readonly up: number;
  readonly turn: number;
  readonly height: number;
  readonly size: number;
  readonly model: number;
  readonly sure: number;
  readonly chance: number;
  /** When it started, in seconds from the middle of the dates of its page, and how long it lasts. */
  readonly began: number;
  readonly lasts: number;
}

export function toldBy({ tile, base, entries }: StaysHeader, { table }: Stays): Told[] {
  const view = new DataView(table.buffer);
  return Array.from({ length: entries }, (_, row): Told => {
    const byte = row * STAY_BYTES;
    const onFace = (tileAt: number, at: number) => {
      return (tileAt + (view.getUint32(byte + at, true) & 0xffffff) / STEPS_ACROSS) / 2 ** tile.level;
    };
    return {
      number: view.getUint32(byte + STAY_BYTES - OWN_BYTES, true),
      start: view.getUint16(byte, true),
      end: view.getUint16(byte + 2, true),
      face: tile.face,
      across: onFace(tile.x, 4),
      up: onFace(tile.y, 8),
      turn: view.getUint16(byte + 20, true),
      height: base + (view.getUint32(byte + 24, true) & 0xffffff) / 512,
      size: view.getUint8(byte + 22),
      model: view.getUint8(byte + 7),
      sure: view.getUint8(byte + 11),
      chance: view.getUint8(byte + 23),
      began: view.getFloat32(byte + 12, true),
      lasts: view.getFloat32(byte + 16, true),
    };
  });
}

import { readFileSync } from 'node:fs';
import type { Entries } from '../../contract/directory.ts';
import type { GroundShape } from '../../contract/ground.ts';
import type { Offset } from '../../contract/plane.ts';
import type { World } from '../../contract/world.ts';
import { type Block, blockOf } from '../../cook/block.ts';
import { type Directory, directoryOn, type InRelease } from '../../cook/directory/reader.ts';
import type { Stands } from '../../cook/lives/standing.ts';
import { type DirectoryPage, directoryPage } from '../../cook/page.ts';
import { cookWorld } from '../../cook/release.ts';
import { type Shelf, shelfInMemory } from '../../cook/shelf.ts';
import { type Crew, gatherCrew } from '../../cook/work/crew.ts';
import { type CookRecord, type Memory, rememberedBy } from '../../cook/work/record.ts';
import { worldIn } from '../worlds/worlds.ts';

/** A world that has been cooked, with all that this left. */
export interface Cooked {
  readonly world: World;
  readonly block: Block;
  readonly shelf: Shelf;
  readonly directory: Directory;
  readonly record: CookRecord;
}

/** Cooks a world on a shelf that is gone after the test. A cook before it leaves its shelf as it was. */
export async function cooked(
  world: World,
  crew: Crew = ALONE,
  before?: Cooked,
  stands?: Stands,
): Promise<Cooked> {
  const shelf = copyOf(before?.shelf ?? shelfInMemory());
  const cook = 'the cook of these tests';
  const record = await cookWorld(world, {
    shelf,
    crew,
    cook,
    before: before?.record,
    ...(stands && { stands }),
  });
  const directory = readOnce(directoryOn(shelf, world.release.name));
  return { world, block: blockOf(world), shelf, directory, record };
}

/** The same directory, which opens no page a second time. */
export function readOnce({ release, read }: Directory): Directory {
  const pages = new Map<string, ReturnType<Directory['read']>>();
  return {
    release,
    read<Sort extends keyof Entries>(address: InRelease<Sort>) {
      const word = JSON.stringify(address);
      const page = pages.get(word) ?? read(address);
      pages.set(word, page);
      return page as ReturnType<typeof read<Sort>>;
    },
  };
}

/** A crew of nobody but the test itself. */
const ALONE = gatherCrew(1);

/** The memory of a cook that has done nothing yet, for a test that asks what stands on the ground. */
export function noMemory(): Memory {
  return rememberedBy(ALONE, shelfInMemory(), undefined);
}

export function copyOf(shelf: Shelf): Shelf {
  return shelfInMemory(shelf.names().map((name) => ({ name, file: fileOf(shelf, name) })));
}

export function fileOf(shelf: Shelf, name: string): Uint8Array<ArrayBuffer> {
  const file = shelf.read(name);
  if (file) return file;
  throw new Error(`No page ${name} lies on this shelf.`);
}

/**
 * A world with one globe and one small island, which is cooked in a moment. Its tiles go down to level 5. A test can put
 * other words in the place of some that stand in its recipes.
 */
export function smallWorld(others: Readonly<Record<string, string>> = {}): World {
  const path = 'small/world.yaml';
  let text = readFileSync(new URL(path, import.meta.url), 'utf8');
  for (const [words, other] of Object.entries(others)) {
    if (!text.includes(words)) throw new Error(`The recipes of the small world do not say "${words}".`);
    text = text.replace(words, other);
  }
  return worldIn([{ path, text }]);
}

/** The same world with maps in which nothing is so small, so that it is cooked sooner. */
export function coarser(world: World, times: number): World {
  const parts = world.parts.map((part) => {
    return part.kind === 'map on a globe' ? { ...part, detail: part.detail * times } : part;
  });
  return { ...world, parts };
}

/**
 * The same world with so many times as large a town, and nothing built in it. The map of a ground shows only what is broad
 * enough for a wide picture, and the streets of a tiny town are not.
 */
export function withLargerTown(world: World, times: number): World {
  const larger = (line: readonly Offset[]) =>
    line.map(([east, north]): Offset => [east * times, north * times]);
  const shapeOf = (shape: GroundShape): GroundShape => {
    if ('outline' in shape) return { ...shape, outline: larger(shape.outline) };
    return { ...shape, along: larger(shape.along), width: shape.width * times };
  };
  const parts = world.parts.map((part) => {
    if (part.kind !== 'ground') return part;
    const { across, detail, heights, layers } = part;
    return {
      ...part,
      across: across * times,
      detail: detail * times,
      ...(heights && { heights: { ...heights, apart: heights.apart * times } }),
      layers: layers.map((layer) => ({ ...layer, shapes: layer.shapes.map(shapeOf) })),
      buildings: [],
    };
  });
  return { ...world, parts };
}

/** What a page of the directory says, which has to be there. */
export async function entriesAt<Sort extends keyof Entries>(
  directory: Directory,
  address: InRelease<Sort>,
): Promise<readonly Entries[Sort][]> {
  const { value, fault } = await directory.read(address);
  if (value) return value;
  throw new Error(fault);
}

/** The shelf of a cooked world with one page of its directory put in the place of another. */
export async function withPage({ shelf }: Cooked, page: DirectoryPage): Promise<Shelf> {
  const other = copyOf(shelf);
  other.put(await directoryPage(page));
  return other;
}

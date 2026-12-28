import { withCommas } from '../../contract/checked.ts';
import type { AddressOf, Entries, TileEntry } from '../../contract/directory.ts';
import type { LivesEntry } from '../../contract/lives.ts';
import { listOf } from '../../contract/page-file.ts';
import type { Tile } from '../../contract/tiles.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { DirectoryPage } from '../page.ts';
import { inKiB } from '../words.ts';

const MOST_KIB = limits.line.pageOfDirectory.atMostKiB;

/** How many bytes a page of the directory may take once it is unpacked. */
export const MOST_UNPACKED = MOST_KIB * 1024;

/**
 * What is wrong with a page of the directory where it is too large. It goes by what the page takes once it is unpacked,
 * because it lies open for as long as anybody looks there, and because every machine then says the same.
 */
export function pageTooLarge({ address, entries }: DirectoryPage, unpacked: number): string | undefined {
  if (unpacked <= MOST_UNPACKED) return undefined;
  const said = `The directory takes ${inKiB(unpacked)}, unpacked, for ${WORDS[address.holds](address as never)}. One page of it may take no more than ${MOST_KIB} KiB.`;
  if (address.holds === 'tiles') return [said, ...byLayer(entries as readonly TileEntry[])].join('\n');
  if (address.holds === 'lives') return [said, crowdIn(entries as readonly LivesEntry[])].join('\n');
  return said;
}

function crowdIn(entries: readonly LivesEntry[]): string {
  const named = entries.flatMap(({ pages }) => pages).length;
  return `It names ${withCommas(named)} pages of what stands there. Put fewer things there, or let more of them share a model.`;
}

/** What each layer takes of a page for tiles, the heaviest first, and what to do. */
function byLayer(entries: readonly TileEntry[]): string[] {
  const layers = [...Map.groupBy(entries, ({ layer }) => layer)].map(([layer, entries]) => {
    const plates = new Set(entries.flatMap(({ plate = [] }) => plate)).size;
    return { layer, bytes: listOf(entries).length, plates };
  });
  return [
    'The pages of a map are cut by date until each has room for its dates. Here one date alone takes too much. Each layer takes, by itself:',
    ...layers
      .toSorted((a, b) => b.bytes - a.bytes)
      .map(({ layer, bytes, plates }) => `  ${inKiB(bytes)}  "${layer}"${carriedBy(plates)}`),
    'Let fewer plates carry the heaviest layer. Or put some of the layers into a map of their own.',
  ];
}

function carriedBy(plates: number): string {
  if (plates === 0) return '';
  return plates === 1 ? ', carried by 1 plate' : `, carried by ${withCommas(plates)} plates`;
}

/** What a page of the directory speaks of, by its address. */
const WORDS: { readonly [Sort in keyof Entries]: (address: AddressOf<Sort>) => string } = {
  root: () => 'its root',
  thing: ({ of }) => `"${of}"`,
  tiles: ({ of, part, tile }) => `the tiles in ${placeOf(tile)} of the map "${part}" of "${of}"`,
  lives: ({ of, tile }) => `what stands on "${of}" in ${placeOf(tile)}`,
  material: ({ part }) => `the material "${part}"`,
  cover: ({ of }) => `what the zoom shows of "${of}"`,
  times: ({ piece = 0 }) => `piece ${piece} of the index of times`,
  names: ({ piece = 0 }) => `piece ${piece} of the index of names`,
};

function placeOf({ face, level, x, y }: Tile = { face: 0, level: 0, x: 0, y: 0 }): string {
  return `tile ${x}, ${y} of face ${face} at level ${level}`;
}

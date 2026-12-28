import { withCommas } from '../../contract/checked.ts';
import type { AddressOf, Entries, TileEntry } from '../../contract/directory.ts';
import { listOf } from '../../contract/page-file.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { DirectoryPage } from '../page.ts';
import { inKiB } from '../words.ts';

const MOST_KIB = limits.line.pageOfDirectory.atMostKiB;

/**
 * What is wrong with a page of the directory where it is too large. It goes by what the page takes once it is unpacked,
 * because it lies open for as long as anybody looks there, and because every machine then says the same.
 */
export function pageTooLarge({ address, entries }: DirectoryPage, unpacked: number): string | undefined {
  if (unpacked <= MOST_KIB * 1024) return undefined;
  const said = `The directory takes ${inKiB(unpacked)}, unpacked, for ${WORDS[address.holds](address as never)}. One page of it may take no more than ${MOST_KIB} KiB.`;
  return address.holds === 'tiles' ? [said, ...byLayer(entries as readonly TileEntry[])].join('\n') : said;
}

/** What each layer takes of a page for tiles, the heaviest first, and what to do. */
function byLayer(entries: readonly TileEntry[]): string[] {
  const layers = [...Map.groupBy(entries, ({ layer }) => layer)].map(([layer, entries]) => {
    const dates = entries.flatMap(({ cuts }) => cuts.map(({ from }) => JSON.stringify(from)));
    return { layer, bytes: listOf(entries).length, dates: new Set(dates).size };
  });
  return [
    'It lists every date on which one of those tiles changes. Each layer takes, by itself:',
    ...layers
      .toSorted((a, b) => b.bytes - a.bytes)
      .map(({ layer, bytes, dates }) => `  ${inKiB(bytes)}  "${layer}", with ${withCommas(dates)} dates`),
    'Give the heaviest layer fewer keys. Or put some of the layers into a map of their own.',
  ];
}

/** What a page of the directory speaks of, by its address. */
const WORDS: { readonly [Sort in keyof Entries]: (address: AddressOf<Sort>) => string } = {
  root: () => 'its root',
  thing: ({ of }) => `"${of}"`,
  tiles: ({ of, part, tile }) => {
    const { face = 0, level = 0, x = 0, y = 0 } = tile ?? {};
    return `the tiles in tile ${x}, ${y} of face ${face} at level ${level} of the map "${part}" of "${of}"`;
  },
  lives: ({ of }) => `what stands on the ground of "${of}"`,
  cover: ({ of }) => `what the zoom shows of "${of}"`,
  times: ({ piece = 0 }) => `piece ${piece} of the index of times`,
  names: ({ piece = 0 }) => `piece ${piece} of the index of names`,
};

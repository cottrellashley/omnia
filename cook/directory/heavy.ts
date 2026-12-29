import { withCommas } from '../../contract/checked.ts';
import type { AddressOf, Entries, TileEntry } from '../../contract/directory.ts';
import type { LivesEntry, StaysPage } from '../../contract/lives.ts';
import { asRows } from '../../contract/lives-rows.ts';
import { listOf } from '../../contract/page-file.ts';
import { directionIn, type Tile } from '../../contract/tiles.ts';
import type { Calendar } from '../../contract/time/calendar.ts';
import { isDuring } from '../../contract/time/dates.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { together, weightOf } from '../lives/weights.ts';
import type { DirectoryPage } from '../page.ts';
import { inKiB, placeInWords } from '../words.ts';

const MOST_KIB = limits.line.pageOfDirectory.atMostKiB;

/** How many bytes a page of the directory may take once it is unpacked. */
export const MOST_UNPACKED = MOST_KIB * 1024;

/** What a page of the directory holds beside its entries takes no more than this. */
export const BESIDE = 1024;

/**
 * What is wrong with a page of the directory where it is too large. It goes by what the page takes once it is unpacked,
 * because it lies open for as long as anybody looks there, and because every machine then says the same.
 */
export function pageTooLarge(
  { address, entries }: DirectoryPage,
  unpacked: number,
  calendar?: Calendar,
): string | undefined {
  if (unpacked <= MOST_UNPACKED) return undefined;
  const said = `The directory takes ${inKiB(unpacked)}, unpacked, for ${WORDS[address.holds](address as never)}. One page of it may take no more than ${MOST_KIB} KiB.`;
  if (address.holds === 'tiles') return [said, ...byLayer(entries as readonly TileEntry[])].join('\n');
  if (address.holds === 'lives')
    return [said, ...crowdIn(entries as readonly LivesEntry[], address.tile, calendar)].join('\n');
  return said;
}

/** On which date most stands in a tile, how much the directory takes for that, and what to do. */
function crowdIn(
  entries: readonly LivesEntry[],
  tile: Tile | undefined,
  calendar: Calendar | undefined,
): string[] {
  const pages = entries.flatMap(({ pages }) => pages);
  const named = together(pages.map(weightOf));
  // The most stands there when something has just come.
  const starts = new Map(pages.map(({ dates: { from } }) => [`${from.day} ${from.nanoseconds}`, from]));
  const crowds = [...starts.values()].map((from) => {
    return { from, bytes: total(named.map(({ dates, bytes }) => (isDuring(from, dates) ? bytes : 0))) };
  });
  const { from, bytes: weighed } = crowds.reduce((most, crowd) => (crowd.bytes > most.bytes ? crowd : most));
  const there = pages.filter(({ dates }) => isDuring(from, dates));
  const written = (pages: readonly StaysPage[]) => {
    return listOf(entries.map(({ heights, below }) => asRows({ pages, heights, below }))).length;
  };
  const bytes = written(there);
  const models = bytes - written(there.map((page) => ({ ...page, models: [] })));
  const where = tile ? `, round ${placeInWords(directionIn(tile, 0.5, 0.5))}` : '';
  const found = `Most stands there on ${calendar?.inWords(from)}${where}. For that date alone it names ${withCommas(there.length)} pages of what stands there. That takes ${inKiB(bytes)}, of which ${inKiB(models)} are the names of models.`;
  // The dates are cut by the weights, which are a little more than what is written in the end.
  if (weighed <= MOST_UNPACKED - BESIDE) {
    return [
      found,
      'So this page has room for one date. The dates are cut for all tiles of a level together, and another one of them still takes too much on one date. Mend that one first.',
    ];
  }
  const advice =
    weighed - models <= MOST_UNPACKED - BESIDE
      ? 'Let more of what stands there share a model, or put fewer things there on that date.'
      : 'Put fewer things there on that date, or put them further apart.';
  return [found, `The dates are cut until each page has room, and one date cannot be cut. ${advice}`];
}

function total(numbers: readonly number[]): number {
  return numbers.reduce((sum, number) => sum + number, 0);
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

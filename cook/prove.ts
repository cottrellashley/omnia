import type { PageName } from '../contract/pages.ts';
import { calendarOf } from '../contract/time/calendar.ts';
import type { World } from '../contract/world.ts';
import limits from '../limits/limits.json' with { type: 'json' };
import { type Block, blockOf } from './block.ts';
import { holesInCover, piecesTold } from './cover/proof.ts';
import { waysUntold } from './directory/materials.ts';
import { requestsTo } from './directory/reach.ts';
import { type Directory, directoryOn } from './directory/reader.ts';
import { type MapToRead, tilePagesOf } from './directory/tiles.ts';
import { heaviestOf, type Weight } from './directory/weights.ts';
import type { Stands } from './lives/standing.ts';
import { standsOn } from './lives/stands.ts';
import { firstTiles, platesUntold } from './lives/walk.ts';
import { mapsToCut } from './map/sheets.ts';
import { childrenOn, looksOutOfOrder } from './outside/children.ts';
import type { Shelf } from './shelf.ts';
import { bytesInWords, datesInWords, widthsInWords } from './words.ts';
import { type Builds, builtOn } from './years/plans.ts';
import { builtUpTold, plansUntold } from './years/walk.ts';

/**
 * Proves a cooked release from its directory, and answers with all that is wrong with it, in words. With no answer, it
 * is proved that there is something true to show on every date and at every width, that every way down into matter is
 * told in full, that every page is found with few enough requests, that a globe seen from afar has a look on every date,
 * and that no tile is too heavy for the line.
 */
export async function faultsIn(
  world: World,
  shelf: Shelf,
  stands: Stands = standsOn,
  builds: Builds = builtOn,
): Promise<string[]> {
  const block = blockOf(world);
  const directory = directoryOn(shelf, world.release.name);
  return [
    ...(await holesInWords(block, directory)),
    ...(await waysUntold(block, directory)),
    ...(await outOfReach(block, directory, shelf, stands)),
    ...(await plansUntold(block, directory, builds)),
    ...(await tooHeavy(block, directory)),
  ];
}

async function holesInWords(block: Block, directory: Directory): Promise<string[]> {
  const { value: calendar, fault } = calendarOf(block.release.calendar);
  if (fault !== undefined) return [fault];
  const holes = await holesInCover(block, directory);
  return holes.map(({ thing, dates, widths, said }) => {
    return [
      `While "${thing}" is chosen, there is a hole in what the zoom shows`,
      `  ${datesInWords(dates, calendar)},`,
      `  ${widthsInWords(widths)}.`,
      `  ${said}`,
    ].join('\n');
  });
}

const MOST_REQUESTS = limits.line.requests.fromTheRoot;

/** Every page that is there has to be found, and every page that is named has to be there. */
async function outOfReach(
  block: Block,
  directory: Directory,
  shelf: Shelf,
  stands: Stands,
): Promise<string[]> {
  const unordered: string[] = [];
  const maps = mapsToCut(block);
  const inside = async (page: PageName) => {
    const children = await childrenOn(shelf, page);
    unordered.push(...looksOutOfOrder(children, maps));
    return children;
  };
  const requests = await requestsTo(directory, block, inside, (of, lives) => {
    return firstTiles(block, stands, of, lives);
  });
  const late = [...requests].filter(([, after]) => after > MOST_REQUESTS);
  return [
    ...unordered,
    ...(await platesUntold(block, directory, stands)),
    ...shelf
      .names()
      .flatMap((name) => (requests.has(name) ? [] : [`Nothing in the directory leads to page ${name}.`])),
    ...[...requests.keys()].flatMap((name) =>
      shelf.has(name) ? [] : [`The directory leads to page ${name}, and there is none.`],
    ),
    ...late.map(([name, after]) => {
      return `It takes ${after} requests, one after another, to have page ${name}. It may take ${MOST_REQUESTS}.`;
    }),
  ];
}

const MOST_BYTES = limits.content.tile.aboutKB * 1000;

/** What somebody can do about a tile that is too heavy, by where its map comes from. */
const LIGHTER = {
  recipe: 'Give the map fewer layers, or simpler outlines there.',
  buildings: 'Give what is built up there wider gaps.',
} as const;

async function tooHeavy(block: Block, directory: Directory): Promise<string[]> {
  const { value: calendar } = calendarOf(block.release.calendar);
  const maps: (MapToRead & { readonly madeOf: keyof typeof LIGHTER })[] = [];
  for (const { map, finest } of mapsToCut(block)) {
    const pieces = (await piecesTold(directory, map.of)).get(map.name);
    maps.push({ of: map.of, name: map.name, finest, ...(pieces && { pieces }), madeOf: 'recipe' });
  }
  for (const of of block.things) {
    const map = await builtUpTold(directory, of);
    if (map) maps.push({ of, name: map.name, finest: map.finest, madeOf: 'buildings' });
  }
  const faults: string[] = [];
  for (const { madeOf, ...map } of maps) {
    const pages = await tilePagesOf(directory, map);
    const heaviest = pages
      .flatMap(({ entries = [] }) => heaviestOf(entries) ?? [])
      .reduce<Weight | undefined>((most, tile) => (tile.bytes > (most?.bytes ?? 0) ? tile : most), undefined);
    if (!heaviest || heaviest.bytes <= MOST_BYTES) continue;
    const { bytes, date, tile, most } = heaviest;
    faults.push(
      [
        `A tile of the map "${map.name}" of "${map.of}" takes ${bytesInWords(bytes)} over the line, all its layers together.`,
        `  A steady zoom leaves room for about ${bytesInWords(MOST_BYTES)}. It is tile ${tile.x}, ${tile.y} of face ${tile.face}`,
        `  at level ${tile.level}, on ${calendar?.inWords(date)}. Its heaviest layer is "${most.layer}", with ${bytesInWords(most.bytes)}.`,
        `  ${LIGHTER[madeOf]}`,
      ].join('\n'),
    );
  }
  return faults;
}

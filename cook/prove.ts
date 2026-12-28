import type { PageName } from '../contract/pages.ts';
import { PICTURE } from '../contract/pictures.ts';
import { calendarOf } from '../contract/time/calendar.ts';
import type { World } from '../contract/world.ts';
import limits from '../limits/limits.json' with { type: 'json' };
import { type Block, blockOf } from './block.ts';
import { holesInCover, piecesTold } from './cover/proof.ts';
import { waysUntold } from './directory/materials.ts';
import { requestsTo } from './directory/reach.ts';
import { type Directory, directoryOn } from './directory/reader.ts';
import { tilePagesOf } from './directory/tiles.ts';
import { heaviestOf, heaviestSight, type Weight } from './directory/weights.ts';
import type { Stands } from './lives/standing.ts';
import { standsOn } from './lives/stands.ts';
import { firstTiles, platesUntold } from './lives/walk.ts';
import { finestOfPicture } from './map/pictures.ts';
import { mapsToCut } from './map/sheets.ts';
import { childrenOn, looksOutOfOrder } from './outside/children.ts';
import { type Shelf, shelfInMemory } from './shelf.ts';
import { bytesInWords, datesInWords, widthsInWords } from './words.ts';
import { gatherCrew } from './work/crew.ts';
import { type Memory, rememberedBy } from './work/record.ts';

/**
 * Proves a cooked release from its directory, and answers with all that is wrong with it, in words. With no answer, it
 * is proved that there is something true to show on every date and at every width, that every way down into matter is
 * told in full, that every page is found with few enough requests, that a globe seen from afar has a look on every date,
 * and that no picture needs more tiles, or heavier ones, than the line can bring. Right after a cook, its memory saves
 * working out again what stands on the ground.
 */
export async function faultsIn(
  world: World,
  shelf: Shelf,
  stands: Stands = standsOn,
  memory: Memory = rememberedBy(gatherCrew(1), shelfInMemory(), undefined),
): Promise<string[]> {
  const block = blockOf(world);
  const directory = directoryOn(shelf, world.release.name);
  return [
    ...(await holesInWords(block, directory)),
    ...(await waysUntold(block, directory)),
    ...(await outOfReach(block, directory, shelf, stands, memory)),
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
  memory: Memory,
): Promise<string[]> {
  const unordered: string[] = [];
  const maps = mapsToCut(block);
  const inside = async (page: PageName) => {
    const children = await childrenOn(shelf, page);
    unordered.push(...looksOutOfOrder(children, maps));
    return children;
  };
  const requests = await requestsTo(directory, block, inside, (of, lives) => {
    return firstTiles(block, stands, memory, of, lives);
  });
  const late = [...requests].filter(([, after]) => after > MOST_REQUESTS);
  return [
    ...unordered,
    ...(await platesUntold(block, directory, stands, memory)),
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

const { tilesInView: IN_VIEW, aboutKB } = limits.content.tile;
const MOST_BYTES = aboutKB * 1000;

async function tooHeavy(block: Block, directory: Directory): Promise<string[]> {
  const { value: calendar } = calendarOf(block.release.calendar);
  const faults: string[] = [];
  for (const { map, finest } of mapsToCut(block)) {
    // The picture of a map can go further down than its layers.
    const deepest = Math.max(finest, finestOfPicture(map.picture?.sheets ?? []));
    const pieces = (await piecesTold(directory, map.of)).get(map.name);
    const pages = await tilePagesOf(directory, {
      of: map.of,
      name: map.name,
      finest: deepest,
      ...(pieces && { pieces }),
    });
    const heaviest = pages
      .flatMap(({ entries = [] }) => heaviestOf(entries) ?? [])
      .reduce<Weight | undefined>((most, tile) => (tile.bytes > (most?.bytes ?? 0) ? tile : most), undefined);
    if (!heaviest || heaviest.bytes <= MOST_BYTES) continue;
    // One tile may take more than its share where those in view beside it take less.
    const sight = heaviestSight(pages, IN_VIEW);
    if (!sight || sight.bytes <= IN_VIEW * MOST_BYTES) continue;
    const { bytes, date, tile, most } = heaviest;
    const all = sight.tiles === 1 ? 'one tile takes' : `the ${sight.tiles} heaviest tiles take`;
    faults.push(
      [
        `A picture of the map "${map.name}" of "${map.of}" can need ${bytesInWords(sight.bytes)} over the line for one level, all its layers together.`,
        `  A steady zoom leaves room for about ${bytesInWords(IN_VIEW * MOST_BYTES)}, which is ${bytesInWords(MOST_BYTES)} for each of ${IN_VIEW} tiles.`,
        `  That is what ${all} at level ${sight.level} on ${calendar?.inWords(sight.date)}.`,
        `  The heaviest tile of all takes ${bytesInWords(bytes)}. It is tile ${tile.x}, ${tile.y} of face ${tile.face} at level ${tile.level},`,
        `  on ${calendar?.inWords(date)}. Its heaviest layer is "${most.layer}", with ${bytesInWords(most.bytes)}.`,
        most.layer === PICTURE
          ? '  Give the map a picture with fewer small things in it, or fewer layers over that.'
          : '  Give the map fewer layers, or simpler outlines there.',
      ].join('\n'),
    );
  }
  return faults;
}

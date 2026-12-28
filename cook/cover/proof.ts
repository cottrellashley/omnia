import type { ThingEntry } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import { NO_PLATE } from '../../contract/places.ts';
import type { Block } from '../block.ts';
import type { Directory } from '../directory/reader.ts';
import { thingEntry } from '../directory/things.ts';
import { type MapToCut, mapsToCut } from '../map/sheets.ts';
import { outsideOf } from '../outside/outside.ts';
import { type Area, coverOf, holesIn, sharedBy } from './areas.ts';
import { type Promised, promisedFor, wholeOf } from './promises.ts';
import { faultsInTiles, type TileFault } from './tiles.ts';

/*
 * The proof that there is always something true to show.
 *
 * For each thing, date and scale are cut wherever anything starts or ends. In every piece the directory has to name a
 * picture, a labelled diagram or a plain "nothing here". It may say "nothing here" only where the recipes promise no
 * picture, and it may say "a picture" only where it holds what gives one. The proof reads the directory, and opens no
 * other page.
 */

/** A piece of date and scale in which the directory shows less than it should, or something that is not so. */
export interface Hole extends Area {
  readonly thing: Id;
  readonly said: string;
}

export async function holesInCover(block: Block, directory: Directory): Promise<Hole[]> {
  const holes: Hole[] = [];
  for (const thing of block.things) {
    holes.push(
      ...(await holesInWay(block, directory, thing)),
      ...(await holesInClaims(block, directory, thing)),
    );
  }
  for (const map of mapsToCut(block)) holes.push(...(await holesInMap(block, directory, map)));
  return holes;
}

/**
 * A ball and a mark are drawn from what the directory says of the things themselves. So the page of a thing has to hold
 * everything on the way to it, and all that can stand in for it, each just as its recipe has it.
 */
async function holesInWay(block: Block, directory: Directory, thing: Id): Promise<Hole[]> {
  const hole = (said: string): Hole => ({ thing, ...wholeOf(block, thing), said });
  const { value, fault } = await directory.read({ holds: 'thing', of: thing });
  if (fault !== undefined) return [hole(fault)];
  const { way = [], standIns = [] }: Partial<ThingEntry> = value[0] ?? {};
  const pages = new Map([...way, ...standIns].map(({ id, inside }) => [id, inside]));
  const truth = thingEntry(block, thing, (id) => outsideOf(block, id, pages.get(id)));
  return (['way', 'standIns'] as const).flatMap((which) => {
    const held = { way, standIns }[which];
    return truth[which].flatMap((outside, at) => {
      if (JSON.stringify(held[at]) === JSON.stringify(outside)) return [];
      const said = `Its page does not hold "${outside.id}" as the recipe of that has it.`;
      return [hole(said)];
    });
  });
}

/** What the index of cover says of a thing: all of it, once, and just as the recipes promise. */
async function holesInClaims(block: Block, directory: Directory, thing: Id): Promise<Hole[]> {
  const whole = wholeOf(block, thing);
  const { value: claims, fault } = await directory.read({ holds: 'cover', of: thing });
  if (fault !== undefined) return [{ thing, ...whole, said: fault }];
  const promised = promisedFor(block, thing);
  const [shown, empty] = [
    claims.filter(({ shows }) => shows !== 'nothing'),
    claims.filter(({ shows }) => shows === 'nothing'),
  ];
  const hole = (area: Area, said: string): Hole => ({
    thing,
    dates: area.dates,
    widths: area.widths,
    said,
  });
  return [
    ...holesIn(whole, claims).map((area) => hole(area, 'The index of cover says nothing of it at all.')),
    ...empty.flatMap((claim) => {
      return coverOf(claim, promised).flatMap(({ isCovered, ...area }) => {
        const picture = isCovered && promised.find((picture) => sharedBy(area, picture));
        return picture
          ? [hole(area, `The index of cover says "nothing", and the recipes promise ${picture.by}.`)]
          : [];
      });
    }),
    ...shown.flatMap((claim) => {
      return holesIn(claim, promised).map((area) => {
        return hole(area, `The index of cover says "${claim.shows}", and no recipe gives one.`);
      });
    }),
  ];
}

/** The faults in the tiles of a map, as the dates and the widths at which somebody would see them. */
async function holesInMap(block: Block, directory: Directory, cut: MapToCut): Promise<Hole[]> {
  const { map } = cut;
  const pictures = promisedFor(block, map.of).filter(({ tiles }) => tiles?.map === map.name);
  const faults = await faultsInTiles(directory, cut);
  const alike = Map.groupBy(faults, ({ sheet, tile, dates, said }) => {
    return JSON.stringify([sheet.layer.name, sheet.carrier, tile.level, dates, said]);
  });
  return [...alike.values()].flatMap((faults) =>
    seenIn(pictures, faults).map((hole) => ({ thing: map.of, ...hole })),
  );
}

/** Where one fault, on however many tiles of a level, would be seen. */
function seenIn(pictures: readonly Promised[], faults: readonly TileFault[]): Omit<Hole, 'thing'>[] {
  const [first] = faults;
  if (!first) return [];
  const { sheet, tile, dates, said } = first;
  const { face, level, x, y } = tile;
  const others = faults.length > 1 ? `, and ${faults.length - 1} more beside it` : '';
  const carried = sheet.carrier === NO_PLATE ? '' : ` on the plate "${sheet.carrier}"`;
  const where = `Tile ${x}, ${y} of face ${face} at level ${level}${others}, layer "${sheet.layer.name}"${carried}`;
  // What is wrong at one level is seen at the widths that are drawn from its tiles.
  return pictures
    .filter(({ tiles }) => tiles?.level === level)
    .flatMap((picture) => sharedBy(picture, { dates, widths: { from: 0 } }) ?? [])
    .map((area) => ({ ...area, said: `${where}: ${said}` }));
}

import type { CoverEntry, ThingEntry } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import type { CatalogueOutside, Outside } from '../../contract/outside.ts';
import { NO_PLATE } from '../../contract/places.ts';
import type { MapPieces } from '../../contract/tiles-by-date.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { Block } from '../block.ts';
import type { Directory } from '../directory/reader.ts';
import { thingEntry } from '../directory/things.ts';
import { type MapToCut, mapsToCut } from '../map/sheets.ts';
import { catalogueOutside } from '../outside/catalogues.ts';
import { areInOrder } from '../outside/children.ts';
import { outlinesIn } from '../outside/outlines.ts';
import { naming, outsideOf, type PagesNamed } from '../outside/outside.ts';
import { rulesOf } from '../outside/typical.ts';
import { type Area, coverOf, holesIn, sharedBy } from './areas.ts';
import { filledFor, type Promised, picturesFrom, promisedFor, wholeOf } from './promises.ts';
import { faultsInTiles, type TileFault } from './tiles.ts';

/*
 * The proof that there is always something true to show.
 *
 * For each thing, date and scale are cut wherever anything starts or ends. In every piece the directory has to name a
 * picture, a labelled diagram, a plain "nothing here" or a plain "not made yet". It may say "a picture" only where it
 * holds what gives one, and "a diagram" only where a diagram is all that there is. One of the two plain answers is only
 * for where the recipes promise neither, and "nothing here" is only for a place where they say that nothing is. The proof
 * reads the directory, and opens no other page.
 */

/** A piece of date and scale in which the directory shows less than it should, or something that is not so. */
export interface Hole extends Area {
  readonly thing: Id;
  readonly said: string;
}

export async function holesInCover(block: Block, directory: Directory): Promise<Hole[]> {
  const holes: Hole[] = [];
  const dues = new Map<Id, Due>();
  for (const id of block.things) dues.set(id, dueOf(block, id, await piecesTold(directory, id)));
  for (const thing of block.things) {
    holes.push(
      ...(await holesInWay(block, directory, thing, dues)),
      ...(await holesInClaims(block, directory, thing)),
    );
  }
  for (const map of mapsToCut(block)) {
    const pieces = dues.get(map.map.of)?.pieces.get(map.map.name);
    holes.push(...(await holesInMap(block, directory, map, pieces)));
  }
  return holes;
}

/**
 * A ball and a mark are drawn from what the directory says of the things themselves. So the page of a thing has to hold
 * everything on the way to it, and all that can stand in for it, each just as its recipe has it.
 */
async function holesInWay(
  block: Block,
  directory: Directory,
  thing: Id,
  dues: ReadonlyMap<Id, Due>,
): Promise<Hole[]> {
  const hole = (said: string): Hole => ({ thing, ...wholeOf(block, thing), said });
  const { value, fault } = await directory.read({ holds: 'thing', of: thing });
  if (fault !== undefined) return [hole(fault)];
  const { way = [], standIns = [] }: Partial<ThingEntry> = value[0] ?? {};
  const held = new Map([...way, ...standIns].map((outside) => [outside.id, outside]));
  const truth = thingEntry(block, thing, (id) => {
    const due = dues.get(id) as Due;
    return naming(due.outside, pagesNamedIn(due, held.get(id)));
  });
  const untrue = (['way', 'standIns'] as const).flatMap((which) => {
    return truth[which].flatMap((outside, at) => {
      if (JSON.stringify({ way, standIns }[which][at]) === JSON.stringify(outside)) return [];
      return [`does not hold "${outside.id}" as the recipe of that has it`];
    });
  });
  const unnamed = [...held.values()].flatMap((outside) => {
    const due = dues.get(outside.id);
    return due ? notNamedIn(due, outside) : [];
  });
  return [...untrue, ...unnamed.map((what) => `names no page with ${what}`)].map((lack) => {
    return hole(`Its page ${lack}.`);
  });
}

/** What the directory has to hold of a thing. */
interface Due {
  /** Its outside, without the pages that it names. */
  readonly outside: Outside;
  readonly hasInside: boolean;
  readonly hasClimate: boolean;
  readonly hasRules: boolean;
  /** The dates on which the pages with the outlines of each of its maps begin, for the maps that have any. */
  readonly outlines: ReadonlyMap<string, readonly ExactDate[]>;
  readonly hasKnown: boolean;
  /** How the lists of the tiles of its maps are cut by date. Its own page says so, and every other has to say the same. */
  readonly pieces: ReadonlyMap<string, MapPieces>;
  /** What is due of its catalogue, but for the page. */
  readonly catalogue?: Omit<CatalogueOutside, 'page'> | undefined;
}

/** How the page of a thing says that the lists of the tiles of its maps are cut by date, by the names of the maps. */
export async function piecesTold(directory: Directory, id: Id): Promise<ReadonlyMap<string, MapPieces>> {
  const { value } = await directory.read({ holds: 'thing', of: id });
  const maps = value?.[0]?.way.at(-1)?.maps ?? [];
  return new Map(maps.flatMap(({ name, pieces }) => (pieces ? [[name, pieces] as const] : [])));
}

function dueOf(block: Block, id: Id, pieces: Due['pieces']): Due {
  const outlines = block.maps(id).flatMap((map) => {
    const pages = outlinesIn(block, map);
    return pages.length === 0 ? [] : [[map.name, pages.map(({ from }) => from)] as const];
  });
  const catalogue = block.catalogue(id);
  return {
    outside: outsideOf(block, id),
    hasInside: block.children(id).length > 0,
    hasClimate: block.climate(id) !== undefined,
    hasRules: rulesOf(block, id) !== undefined,
    outlines: new Map(outlines),
    hasKnown: block.known(id) !== undefined,
    pieces,
    catalogue: catalogue && catalogueOutside(catalogue),
  };
}

/**
 * The pages that an outside in the directory names, each from the date on which it has to begin. Whether they are there
 * is asked elsewhere, and so is whether all that stands on the ground is told of. Where it names none at all, that is
 * told apart.
 */
function pagesNamedIn(
  { outlines, pieces, hasClimate, hasRules, catalogue }: Due,
  held: Outside | undefined,
): PagesNamed {
  const named = [...outlines].flatMap(([map, starts]) => {
    const pages = held?.maps.find(({ name }) => name === map)?.outlines;
    return pages ? [[map, starts.map((from, at) => ({ from, page: pages[at]?.page ?? '' }))] as const] : [];
  });
  const page = held?.catalogue?.page;
  return {
    inside: held?.inside,
    outlines: new Map(named),
    pieces,
    climate: hasClimate ? held?.climate : undefined,
    typical: hasRules ? held?.typical : undefined,
    known: held?.known,
    lives: held?.lives,
    catalogue: catalogue && page !== undefined ? { ...catalogue, page } : undefined,
  };
}

/** What a thing has, and what its outside names no page for. Nobody could ever ask for that. */
function notNamedIn(
  { hasInside, hasClimate, hasRules, outlines, hasKnown, catalogue }: Due,
  held: Outside,
): string[] {
  const { id, inside, climate, typical, known, maps } = held;
  const without = [...outlines.keys()].filter((map) => {
    return !maps.some(({ name, outlines }) => name === map && outlines !== undefined);
  });
  return [
    ...(inside === undefined && hasInside ? [`what lies in "${id}"`] : []),
    ...(climate === undefined && hasClimate ? [`the climate of "${id}"`] : []),
    ...(typical === undefined && hasRules ? [`the rules for the ground of "${id}"`] : []),
    ...without.map((name) => `the outlines of the map "${name}" of "${id}"`),
    ...(known === undefined && hasKnown ? [`the known ground of "${id}"`] : []),
    ...(catalogue && !held.catalogue ? [`the lights in the catalogue of "${id}"`] : []),
  ];
}

/** What the index of cover says of a thing: all of it, once, and just as the recipes have it. */
async function holesInClaims(block: Block, directory: Directory, thing: Id): Promise<Hole[]> {
  const whole = wholeOf(block, thing);
  const { value: claims, fault } = await directory.read({ holds: 'cover', of: thing });
  if (fault !== undefined) return [{ thing, ...whole, said: fault }];
  const [promised, filled] = [promisedFor(block, thing), filledFor(block, thing)];
  const unsaid = holesIn(whole, claims).map((area) => {
    return { ...area, said: 'The index of cover says nothing of it at all.' };
  });
  const untrue = claims.flatMap((claim) => untrueIn(claim, promised, filled));
  return [...unsaid, ...untrue].map((hole) => ({ thing, ...hole }));
}

/** Where a claim is not so, and what is so there. */
function untrueIn(
  { shows, ...claimed }: CoverEntry,
  promised: readonly Promised[],
  filled: readonly Area[],
): Omit<Hole, 'thing'>[] {
  const isPlain = shows === 'nothing' || shows === 'not made yet';
  const wrong = (area: Area, truth: string) => {
    return { ...area, said: `The index of cover says "${shows}", and ${truth}.` };
  };
  const [pictures, diagrams] = [
    promised.filter(({ shows }) => shows === 'picture'),
    promised.filter(({ shows }) => shows === 'diagram'),
  ];
  const promisedIn = (area: Area, by: readonly Promised[]) => by.find((one) => sharedBy(area, one))?.by;
  return coverOf(claimed, pictures).flatMap(({ isCovered, ...area }) => {
    if (isCovered) {
      return shows === 'picture' ? [] : [wrong(area, `the recipes promise ${promisedIn(area, pictures)}`)];
    }
    return coverOf(area, diagrams).flatMap(({ isCovered, ...area }) => {
      if (isCovered) {
        const truth = `the recipes promise a diagram there, on ${promisedIn(area, diagrams)}`;
        return shows === 'diagram' ? [] : [wrong(area, truth)];
      }
      if (!isPlain) return [wrong(area, 'no recipe gives one')];
      return coverOf(area, filled).flatMap(({ isCovered: isFilled, ...area }) => {
        if (isFilled === (shows === 'not made yet')) return [];
        const isDue = isFilled
          ? 'something is there, so "not made yet" is due'
          : 'a recipe says that nothing is there, so "nothing" is due';
        return [wrong(area, isDue)];
      });
    });
  });
}

/** The faults in the tiles of a map, as the dates and the widths at which somebody would see them. */
async function holesInMap(
  block: Block,
  directory: Directory,
  cut: MapToCut,
  pieces: MapPieces | undefined,
): Promise<Hole[]> {
  const { map, lasts } = cut;
  if (pieces && !areFromStart(pieces, lasts.from)) {
    const said = `The dates on which the pieces of the map "${map.name}" begin are not in order from its start.`;
    return [{ thing: map.of, ...wholeOf(block, map.of), said }];
  }
  const pictures = picturesFrom(block, map);
  const faults = await faultsInTiles(directory, cut, { ...(pieces && { pieces }) });
  const alike = Map.groupBy(faults, ({ sheet, tile, dates, said }) => {
    return JSON.stringify([sheet.layer.name, sheet.carrier, tile.level, dates, said]);
  });
  return [...alike.values()].flatMap((faults) =>
    seenIn(pictures, faults).map((hole) => ({ thing: map.of, ...hole })),
  );
}

/** Whether the dates on which some pieces begin go from the start of their map on. Else no search would find a piece. */
function areFromStart({ starts }: MapPieces, start: ExactDate): boolean {
  const [first] = starts;
  return first !== undefined && compareDates(first, start) === 0 && areInOrder(starts);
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

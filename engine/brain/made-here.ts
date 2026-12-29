import type { ClimateHeld } from '../../contract/climate-page.ts';
import { dot } from '../../contract/directions.ts';
import { numberOfSnow } from '../../contract/ground-by-date.ts';
import { datesOfKnown, type KnownOnPage } from '../../contract/known-ground.ts';
import {
  CELL,
  daysOfTowns,
  type GridOver,
  type HereMade,
  type HereToMake,
  type LayerOver,
  nameOfMade,
  type PictureOver,
  type Sheet,
  STEPS_GONE,
  type TileOfPicture,
  type TileOver,
  type Turned,
  whenAt,
} from '../../contract/made.ts';
import type { PageName, TypicalHeader } from '../../contract/pages.ts';
import { reachedBy } from '../../contract/pictures.ts';
import type { Carrier } from '../../contract/places.ts';
import { type Direction, directionIn, type Tile } from '../../contract/tiles.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { dateOfYear } from '../../contract/time/years.ts';
import type { Known } from '../plan/known.ts';
import type { Grid, Need, RestsOn, Shown } from '../plan/plan.ts';
import { heightAt, shareThere } from './by-date.ts';
import { isBeside } from './circles.ts';
import { NOTHING } from './cuts.ts';
import { type Directory, directoryOf, overAt, type Says, saysOfPicture } from './entries.ts';
import type { BallSeen } from './globe.ts';
import { shownIn } from './held.ts';
import { isPicture, type LayerShown, layersShown, pictureShown } from './layers.ts';
import { carriedInSteps } from './over.ts';
import { placeIn, type Sight, tilesUpTo, tileUnder } from './tiles.ts';
import type { Carried } from './turns.ts';
import { eachTurned, UPRIGHT } from './vectors.ts';

/*
 * What is there on the pieces of a globe that a picture shows from close by, for the ground that is made by rules.
 *
 * What the maps show there at the date is put into words, and those name the page that says what is there
 * (`contract/made.ts`). The directory tells which pages the maps are read from, for this as for the globe itself. So all of
 * it follows from the place and the date, and never from the way on which a visitor came.
 */

/** What such a ground goes by. */
export interface GoesBy {
  readonly ball: BallSeen;
  /** The rules of the globe, its climate and its known ground, where it has them. */
  readonly rules: TypicalHeader;
  readonly climate: ClimateHeld | undefined;
  readonly knownGround: KnownOnPage | undefined;
  readonly pages: Pick<HereToMake, 'rules' | 'climate' | 'known'>;
  /** What carries it. Its places are counted along the axes of that. */
  readonly plate: Carrier;
  /** The date that its pages are made for. While time runs fast that is not quite the date of the picture. */
  readonly date: ExactDate;
  /** How many days go by until they are made anew. */
  readonly untilNext: number;
  /** The sine of the highest that its lamp ever stands over its equator, where it goes round one. */
  readonly highest: number | undefined;
}

/** The pieces that a picture shows, with what is known of them. */
export interface PiecesHere {
  /** What is there on the piece that a tile lies in, or nothing while that is not known. */
  over(tile: Tile): HereMade | undefined;
  readonly restsOn: RestsOn;
  readonly needs: readonly Need[];
}

/** A picture of the ground shows one piece, or a few where they meet, and never so many. */
const MOST_PIECES = 16;

/** The sight has to take in all the ground that anything in the picture stands on. */
export function piecesHere(known: Known, by: GoesBy, sight: Sight): PiecesHere {
  const { ball, pages, date, untilNext } = by;
  const pieces = tilesUpTo(sight, CELL, { shareOf: () => 'all', most: MOST_PIECES }) ?? [];
  const { over, directories } = sheetsOver(known, by);
  const when = whenAt(stepsOf(by), date);
  const towns = isSettledBy(by) && { towns: daysOfTowns(date, untilNext) };
  const asked = pieces.map((tile) => {
    const sheets = over(tile);
    const page =
      sheets && nameOfMade({ holds: 'here', of: ball.outside.id, ...pages, when, ...towns, sheets, tile });
    return { tile, page, made: page === undefined ? undefined : known.here(page) };
  });
  const read = directories();
  return {
    over(tile) {
      const { face, x, y } = overAt(tile, CELL);
      return asked.find(({ tile: piece }) => piece.x === x && piece.y === y && piece.face === face)?.made;
    },
    restsOn: {
      directory: read.flatMap((one) => one.asked(true)),
      pages: asked.flatMap(({ page, made }) => (made && page !== undefined ? [page] : [])),
    },
    needs: [
      ...read.flatMap((one) => one.asked(false)).map((directory) => ({ directory })),
      ...asked.flatMap(({ page, made }) => (made || page === undefined ? [] : [{ here: page }])),
    ],
  };
}

/** Whether anybody may live anywhere on the date: from the first map of what people used on, and from the first year of a town. */
function isSettledBy({ rules, knownGround, date }: GoesBy): boolean {
  if (!knownGround || rules.levels.houses.length === 0) return false;
  const [first] = knownGround.used.dates;
  if (first && compareDates(first.date, date) <= 0) return true;
  const [year] = knownGround.towns?.years ?? [];
  return year !== undefined && dateOfYear(year, rules.zero).day <= date.day;
}

type Steps = Pick<GoesBy, 'rules' | 'climate' | 'knownGround'>;

const STEPS = new WeakMap<TypicalHeader, { readonly by: Steps; readonly steps: readonly ExactDate[] }>();

/** The dates on which the rules, the climate or the known ground change, in order. */
function stepsOf(by: Steps): readonly ExactDate[] {
  const { rules, climate, knownGround } = by;
  const known = STEPS.get(rules);
  if (known && known.by.climate === climate && known.by.knownGround === knownGround) return known.steps;
  // The first map of a climate may have no date. It goes for all that comes before the second.
  const dates = [
    ...rules.steps,
    ...(climate?.dates ?? []),
    ...(knownGround ? datesOfKnown(knownGround) : []),
  ];
  const all = dates.flatMap((date) => date ?? []).sort(compareDates);
  const steps = all.filter((date, at) => at === 0 || compareDates(date, all[at - 1] as ExactDate) !== 0);
  STEPS.set(rules, { by: { rules, climate, knownGround }, steps });
  return steps;
}

/** A plate turns for a while until what lies on another one is told anew. By then the ground of a globe has gone this far. */
const WITHIN_DEGREES = 0.001;

/** What the maps show over a piece, and the directories that say so. */
interface SheetsOver {
  /** From the highest down to the first that covers all of the piece. Nothing, while a page is missing that may say more. */
  over(piece: Tile): readonly Sheet[] | undefined;
  directories(): readonly Directory[];
}

/** One layer of a map, or its picture, as the pieces are held against it. */
interface Read {
  readonly shown: LayerShown;
  /** How the ground lies on its tiles, where the two are cut along other axes. */
  readonly turned: Turned | undefined;
  readonly says: Says;
}

function sheetsOver(known: Known, by: GoesBy): SheetsOver {
  const { ball, rules, plate, date } = by;
  const { outside } = ball;
  const directories = new Map<string, Directory>();
  const directoryFor = ({ map }: LayerShown): Directory => {
    const found = directories.get(map.name) ?? directoryOf(known, outside.id, map, date);
    directories.set(map.name, found);
    return found;
  };
  const picture = pictureShown(ball, { date });
  // A picture hides whatever lies beneath it.
  const layers = layersShown(ball, { date, layers: [] }).filter(({ isBeneath, layer }) => {
    return !isBeneath && rules.layers.includes(layer.name);
  });
  const ground = carriedInSteps(plate, outside, date, WITHIN_DEGREES);
  const turns = new Map<Carrier | undefined, Turned | undefined>([[plate, undefined]]);
  const turnedFor = (other: Carrier | undefined): Turned | undefined => {
    if (turns.has(other)) return turns.get(other);
    const turned = turnedOn(ground, carriedInSteps(other, outside, date, WITHIN_DEGREES));
    turns.set(other, turned);
    return turned;
  };
  const all = [...(picture ? [picture] : []), ...layers].reverse().map((shown): Read => {
    const says = directoryFor(shown).tilesOf(shown.layer.name, shown.plate);
    return {
      shown,
      turned: turnedFor(shown.plate),
      says: shown === picture ? saysOfPicture(says, date) : says,
    };
  });

  return {
    directories: () => [...directories.values()],
    over(piece) {
      const middle = directionIn(piece, 0.5, 0.5);
      const sheets: Sheet[] = [];
      let isAll = true;
      for (const { shown, turned, says } of all) {
        if (isBeside(shown.circle, turned ? along(turned, middle) : middle, BESIDE_DEGREES)) continue;
        const said = tilesUnder(piece, shown.map.finest, turned).map((tile) => ({
          tile,
          said: says.ask(tile),
        }));
        if (said.some(({ said: { missing } }) => missing.length > 0)) isAll = false;
        const tiles = said.map(({ tile, said }): TileAt => {
          return { tile: said.from ?? tile, shows: shownIn(said, 0, date) ?? NOTHING };
        });
        const sheet = isPicture(shown) ? pictureSheet(shown, tiles, by) : layerSheet(shown, tiles, turned);
        if (!sheet) continue;
        sheets.push(sheet);
        if ('picture' in sheet || sheet.tiles.every(isWhole)) break;
      }
      return isAll ? sheets : undefined;
    },
  };
}

/** How far from its middle a piece reaches, with a little of what lies beside it, in degrees. */
const BESIDE_DEGREES = 0.4;

/** A tile of a map, with what it shows at the date. */
interface TileAt {
  readonly tile: Tile;
  readonly shows: Shown;
}

/** What a tile shows, in the words of `contract/made.ts`. */
function toldOf({ now, next }: Shown): Omit<TileOver, 'tile'> {
  const gone = next ? Math.round(next.gone * STEPS_GONE) : 0;
  if (!next || gone === 0) return { now: gridOver(now) };
  if (gone === STEPS_GONE) return { now: gridOver(next.grid) };
  return { now: gridOver(now), next: gridOver(next.grid), gone };
}

function gridOver(grid: Grid): GridOver {
  return typeof grid === 'object' ? grid.page : grid;
}

function isWhole({ now, next }: TileOver): boolean {
  return now === 'whole' && next === undefined;
}

/** What a layer shows over a piece, or nothing where that is nothing. What no tile speaks of is empty. */
function layerSheet(
  { layer: { name: layer } }: LayerShown,
  shown: readonly TileAt[],
  turned: Turned | undefined,
): LayerOver | undefined {
  const tiles = shown.map(({ tile, shows }): TileOver => ({ tile, ...toldOf(shows) }));
  const [first] = tiles;
  // One that covers all of the piece does so however it lies.
  if (first && tiles.every(isWhole)) return { layer, tiles: [first] };
  const covered = tiles.filter(({ now, next }) => now !== 'nothing' || next !== undefined);
  return covered.length === 0 ? undefined : { layer, ...(turned && { turned }), tiles: covered };
}

/** The same of a picture. Where it has no page at a date, whatever lies under it shows. */
function pictureSheet(
  { map }: LayerShown,
  shown: readonly TileAt[],
  { date, highest }: Pick<GoesBy, 'date' | 'highest'>,
): PictureOver | undefined {
  // A coarse tile that stands for many finer ones is named once.
  const each = new Map(shown.map((one) => [Object.values(one.tile).join(), one]));
  const picture = [...each.values()].flatMap(({ tile, shows }): TileOfPicture[] => {
    const pages = pagesOfPicture(shows);
    return pages ? [{ tile, ...pages }] : [];
  });
  if (picture.length === 0) return undefined;
  picture.sort((one, other) => other.tile.level - one.tile.level);
  const { ice, sea } = map.picture ?? {};
  return {
    picture,
    ice: ice ? Math.round(255 * shareThere(ice, date)) : 0,
    sea: Math.round(heightAt(sea, date)) + 0,
    ...(highest !== undefined && { snow: numberOfSnow(highest) }),
  };
}

/** The pages that tell what a tile of a picture shows, or nothing where it shows none. */
function pagesOfPicture({ now, next }: Shown): Omit<TileOfPicture, 'tile'> | undefined {
  const [first, second] = [pageOf(now), next && pageOf(next.grid)];
  const { gone = 0, bySpot } = next ?? {};
  if (bySpot && gone < 1 && first !== undefined && second !== undefined) {
    // The usual look alone tells of the ice and of the depth of the sea. The other one says which spots had another shore.
    return {
      page: second,
      before: { page: first, coarser: bySpot.coarser, reached: Math.round(reachedBy(gone)) },
    };
  }
  // What goes over all at once counts as what it shows more of.
  const page = gone > 0.5 ? second : first;
  return page === undefined ? undefined : { page };
}

function pageOf(grid: Grid): PageName | undefined {
  return typeof grid === 'object' ? grid.page : undefined;
}

/** How the ground on one plate lies on another. Nothing, where neither has turned. */
function turnedOn(ground: Carried | undefined, other: Carried | undefined): Turned | undefined {
  if (!ground && !other) return undefined;
  const [own, others] = [ground, other].map((carried) => {
    return carried ? eachTurned(UPRIGHT, carried.pole, carried.degrees) : UPRIGHT;
  }) as [typeof UPRIGHT, typeof UPRIGHT];
  const told = own.flatMap((axis) => others.map((way) => Math.round(dot(axis, way) * STEPS_OF_AXES)));
  return told.map((step) => step / STEPS_OF_AXES + 0) as unknown as Turned;
}

/** An axis is told in steps so fine that a place on the ground of a globe is off by a metre or less. */
const STEPS_OF_AXES = 1e7;

/** A way along the axes of the ground, told along those of another plate. */
function along(turned: Turned, [x, y, z]: Direction): Direction {
  const [a, b, c, d, e, f, g, h, i] = turned;
  return [x * a + y * d + z * g, x * b + y * e + z * h, x * c + y * f + z * i];
}

/** Where two maps are cut along other axes, a piece is held against the tiles at so many places each way. */
const PLACES = 9;

/** The tiles of a map that any part of a piece lies on, at its finest level or at that of the piece, whichever is coarser. */
function tilesUnder(piece: Tile, finest: number, turned: Turned | undefined): readonly Tile[] {
  if (!turned && finest <= CELL) return [overAt(piece, finest)];
  if (!turned) return within(piece, finest);
  const level = Math.min(finest, CELL);
  const found = new Map<string, Tile>();
  // No place of the piece lies further than this from one of those that are looked at, in shares of a tile.
  const beside = 2 ** (level - CELL) / (PLACES - 1);
  for (let place = 0; place < PLACES * PLACES; place += 1) {
    const [right, above] = [(place % PLACES) / (PLACES - 1), Math.floor(place / PLACES) / (PLACES - 1)];
    const way = along(turned, directionIn(piece, right, above));
    const { face, x, y } = tileUnder(level, way);
    const [across, up] = placeIn({ face, level, x, y }, way) ?? [0.5, 0.5];
    for (const column of [x - Number(across < beside), x + Number(across > 1 - beside)]) {
      for (const row of [y - Number(up < beside), y + Number(up > 1 - beside)]) {
        if (Math.min(column, row) < 0 || Math.max(column, row) >= 2 ** level) continue;
        found.set(`${face} ${column} ${row}`, { face, level, x: column, y: row });
      }
    }
  }
  return [...found.values()];
}

/** All tiles of a finer level in a tile. */
function within({ face, level, x, y }: Tile, finer: number): readonly Tile[] {
  const many = 2 ** (finer - level);
  return Array.from({ length: many * many }, (_, at): Tile => {
    return { face, level: finer, x: x * many + (at % many), y: y * many + Math.floor(at / many) };
  });
}

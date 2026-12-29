import { angleOfTangent } from '../../../../contract/angles.ts';
import type { Offset } from '../../../../contract/plane.ts';
import type { Tile } from '../../../../contract/tiles.ts';
import { dateOfYear } from '../../../../contract/time/years.ts';
import type { NetOfTile } from '../covers.ts';
import type { StayMade } from '../placed.ts';
import { placeIn } from '../surfaces.ts';
import type { GroundThere, GroundToMake } from '../there.ts';
import { type Laid, type LandThere, landThere, sideOf, type TownBeside } from './land.ts';

/*
 * What people made of the land, as the pages of a tile hold it: told on the net of the tile, by days and not by years, and
 * only where the ground is good for it. A field lies on no water, on no bare rock and in no town.
 */

/** A piece of it, with its corners in squares of the net. A way has a width, in metres. */
export interface LaidOnNet {
  readonly line: readonly Offset[];
  readonly width?: number;
  /** When it is there, and how much it counts where a page has not room for all. */
  readonly stay: Pick<StayMade, 'from' | 'to' | 'chance'>;
  /** The name of what covers the ground there, and which of the layers of the land it lies in. */
  readonly cover: string;
  readonly over: number;
  /** Which way its rows run, and a number that is its own, each as a byte. */
  readonly rows: number;
  readonly number: number;
}

/** The land of a face, or nothing where nobody works any there. */
export function landOf({ rules, radius, land }: GroundToMake, face: number): LandThere | undefined {
  if (!rules.land || !land) return undefined;
  const towns: readonly TownBeside[] = [];
  return landThere({ rules: rules.land, seed: rules.seed, radius, here: land.here, towns }, face);
}

export function* landOnNet(
  ground: GroundToMake,
  there: GroundThere,
  { tile, squares }: NetOfTile,
): Generator<LaidOnNet> {
  const { radius, land } = ground;
  const on = landOf(ground, tile.face);
  if (!on || !land) return;
  const { left, low, wide } = onFace(tile, radius);
  const inNet = ([x, y]: Offset): Offset => [((x - left) / wide) * squares, ((y - low) / wide) * squares];
  const isGood = goodGround(ground, there, tile);
  const dayOf = (year: number) => dateOfYear(year, land.yearZero).day;
  for (const laid of on.laidOn(tile)) {
    const { line, wide: width, cover, over, way, chance, from, until } = laid;
    const same = {
      cover,
      over,
      rows: wayInByte(way),
      number: 1 + Math.floor(255 * chance),
      stay: {
        ...(from !== undefined && { from: dayOf(from) }),
        ...(until !== undefined && { to: dayOf(until) }),
        ...roomFor(laid),
      },
    };
    if (width === undefined) {
      if (!isGood || laid.restsOn().every(isGood)) yield { ...same, line: line.map(inNet) };
      continue;
    }
    // A way ends where the good ground does, and goes on behind that.
    for (const run of isGood ? runsOf(line, isGood) : [line]) yield { ...same, width, line: run.map(inNet) };
  }
}

/** What of a page's room it may ask for: the lanes and the villages come first, then the fields, and last their bounds. */
function roomFor({ over, chance }: Laid): Pick<StayMade, 'chance'> {
  if (over > 1) return {};
  return { chance: over === 0 ? 0.5 + chance / 2 : chance / 2 };
}

/** Whether a place on the face is ground that can be worked. Nothing, where all of the tile is. */
function goodGround(
  { radius, here, land }: GroundToMake,
  there: GroundThere,
  tile: Tile,
): ((place: Offset) => boolean) | undefined {
  const barren = land?.here.barren ?? [];
  const isAllGood =
    here.surfaces.every(({ is }) => is === 'land') &&
    !there.kinds.some(({ which }) => barren.includes(which));
  if (isAllGood && (there.towns?.all ?? []).every(({ town }) => town.of.isVillage)) return undefined;
  const { left, low, wide } = onFace(tile, radius);
  return ([x, y]) => {
    const place = placeIn(tile, (x - left) / wide, (y - low) / wide);
    there.goTo(place);
    if (!there.isToUse(0) || there.towns?.isInTown(place.way)) return false;
    const kind = there.kinds[there.kind()];
    return kind !== undefined && !barren.includes(kind.which);
  };
}

function runsOf(line: readonly Offset[], isGood: (place: Offset) => boolean): (readonly Offset[])[] {
  const runs: Offset[][] = [];
  let run: Offset[] = [];
  for (const corner of line) {
    if (isGood(corner)) {
      run.push(corner);
      continue;
    }
    if (run.length > 1) runs.push(run);
    run = [];
  }
  if (run.length > 1) runs.push(run);
  return runs;
}

/** Where a tile lies on its face, and how wide it is there, in metres. */
export function onFace(
  { level, x, y }: Tile,
  radius: number,
): { readonly left: number; readonly low: number; readonly wide: number } {
  const wide = sideOf(radius) / 2 ** level;
  return { left: x * wide, low: y * wide, wide };
}

/** Rows run both ways, so half a round has all of them. */
function wayInByte([ahead, up]: Offset): number {
  const degrees = ahead === 0 ? 90 : angleOfTangent(up / ahead);
  return ((Math.round((degrees / 180) * 256) % 256) + 256) % 256;
}

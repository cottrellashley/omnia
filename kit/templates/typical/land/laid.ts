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
 *
 * The last pieces before a town are its green: what covers the ground of a village goes on there up to the first houses, and
 * a little way in between them. Where a field would reach into water or onto bare rock, all of its piece is left as it is by
 * nature, with whatever grows there.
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
  const { rules, radius, land } = ground;
  const on = landOf(ground, tile.face);
  const green = rules.land?.villages[land?.here.villages ?? -1]?.ground;
  if (!on || !land || green === undefined) return;
  const { left, low, wide } = onFace(tile, radius);
  const inNet = ([x, y]: Offset): Offset => [((x - left) / wide) * squares, ((y - low) / wide) * squares];
  const under = groundUnder(ground, there, tile);
  const isGood = under && ((place: Offset) => under(place) === 'good');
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
      const as = laidAs(under, laid.restsOn);
      if (as) yield { ...same, ...(as === 'green' && { cover: green }), line: line.map(inNet) };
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

/** What the ground is to whoever wants to work it. */
type GroundUnder = 'good' | 'in a town' | 'no good';

/** What a piece of land is laid as, by the ground under the places that it rests on, or nothing where it is not laid. */
export function laidAs(
  under: ((place: Offset) => GroundUnder) | undefined,
  restsOn: Laid['restsOn'],
): 'told' | 'green' | undefined {
  if (!under) return 'told';
  const places = restsOn();
  let inTown = 0;
  for (const place of places) {
    const is = under(place);
    if (is === 'no good') return undefined;
    if (is === 'in a town') inTown += 1;
  }
  if (inTown === 0) return 'told';
  return inTown < places.length ? 'green' : undefined;
}

/** What the ground is at a place on the face. Nothing, where all of the tile is good. Asking looks at another place of `there`. */
export function groundUnder(
  { radius, here, land, reserves }: GroundToMake,
  there: GroundThere,
  tile: Tile,
): ((place: Offset) => GroundUnder) | undefined {
  const barren = land?.here.barren ?? [];
  const isAllGood =
    here.surfaces.every(({ is }) => is === 'land') &&
    !there.kinds.some(({ which }) => barren.includes(which));
  if (!reserves && isAllGood && (there.towns?.all ?? []).every(({ town }) => town.of.isVillage))
    return undefined;
  const { left, low, wide } = onFace(tile, radius);
  return ([x, y]) => {
    const place = placeIn(tile, (x - left) / wide, (y - low) / wide);
    there.goTo(place);
    if (!there.isToUse(0)) return 'no good';
    if (there.towns?.isInTown(place.way)) return 'in a town';
    const kind = there.kinds[there.kind()];
    return kind !== undefined && !barren.includes(kind.which) ? 'good' : 'no good';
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

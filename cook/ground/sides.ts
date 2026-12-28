import type { Facing } from '../../contract/tilt.ts';
import type { Face } from '../../kit/templates/building/solid.ts';
import { standsAgainst } from './against.ts';
import { seenFrom } from './hidden.ts';
import { BYTES_A_SIDE, skyOver } from './sky.ts';
import type { Standing } from './standing.ts';

/** What the one angle sees of a building, and how much sky falls on that, as the page of a building holds it. */
export interface Sides {
  /** One for each edge of its plan, counted through the outline and then through the yards. */
  readonly walls: readonly WallSide[];
  /** How much of the sky its roof sees, from 0 to 255. It is left out where the one angle never sees the roof. */
  readonly roof?: number;
}

export interface WallSide {
  /** `bare` is a wall without windows, because a neighbour stands against it. */
  readonly look: 'unseen' | 'seen' | 'bare';
  /** How high what stands opposite rises over the foot of the wall, and how far off it is: see `lengthOf`. */
  readonly rise: number;
  readonly gap: number;
}

const UNSEEN: WallSide = { look: 'unseen', rise: 0, gap: 0 };

/** Looks at some of the buildings of a ground, each among all that stands there. */
export function sidesOf(
  facing: Facing,
  all: readonly Standing[],
  own: readonly number[] = [...all.keys()],
): Sides[] {
  const seen = seenFrom(facing, all, own);
  const against = standsAgainst(all, own);
  const asked = own.map((of, place) => askedOf((all[of] as Standing).faces, seen[place] as Uint8Array));
  const sky = skyOver(all, asked, own);
  return own.map((of, place) => {
    const { faces } = all[of] as Standing;
    const edges = faces.reduce((most, { edge = -1 }) => Math.max(most, edge + 1), 0);
    const walls: WallSide[] = Array(edges).fill(UNSEEN);
    let [light, area] = [0, 0];
    for (const [at, face] of faces.entries()) {
      if (asked[place]?.[at] !== 1) continue;
      const [first, second] = [0, 1].map((byte) => sky[place]?.[at * BYTES_A_SIDE + byte]) as [
        number,
        number,
      ];
      if (face.edge !== undefined) {
        const look = against[place]?.[at] === 1 ? 'bare' : 'seen';
        walls[face.edge] = { look, rise: first, gap: second };
      } else {
        const share = areaOnGround(face) + A_LITTLE;
        light += share * first;
        area += share;
      }
    }
    return area > 0 ? { walls, roof: Math.round(light / area) } : { walls };
  });
}

/**
 * The faces of a building whose sky is asked for, with 1 for each. To find that out takes long, and only two things of it
 * go onto a page.
 *
 * - Each wall is told once. Under a gable it is made of several faces, and the first one that shows speaks for all.
 * - The roof is told as one. That goes by its flats and slopes. The rim round it and what stands on it are more than half
 *   of all faces of a town, and count only where nothing else of the roof shows.
 */
function askedOf(faces: readonly Face[], seen: Uint8Array): Uint8Array {
  const isRoof = ({ sort }: Face) => sort === 'deck' || sort === 'slope';
  const showsRoof = faces.some((face, at) => seen[at] === 1 && isRoof(face));
  const told = new Set<number>();
  return Uint8Array.from(faces, (face, at) => {
    if (seen[at] !== 1) return 0;
    const { edge } = face;
    if (edge === undefined) return isRoof(face) || !showsRoof ? 1 : 0;
    if (told.has(edge)) return 0;
    told.add(edge);
    return 1;
  });
}

/** So that a roof counts of which only upright pieces show, in square metres. */
const A_LITTLE = 0.01;

/** How much ground a face covers, in square metres. */
function areaOnGround({ corners }: Face): number {
  let twice = 0;
  for (const [at, [toE, toN]] of corners.entries()) {
    const [fromE, fromN] = corners.at(at - 1) as Face['corners'][number];
    twice += fromE * toN - toE * fromN;
  }
  return Math.max(0, twice / 2);
}

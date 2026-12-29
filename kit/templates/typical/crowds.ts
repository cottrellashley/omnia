import { stepOfSize } from '../../../contract/lives.ts';
import type { Offset } from '../../../contract/plane.ts';
import { seedIn, thrown } from '../../../contract/seeds.ts';
import type { Tile } from '../../../contract/tiles.ts';
import type { KindOfGround, StandsHere, TypicalThing } from '../../../contract/typical.ts';
import { numberOfCrowd } from '../../looks/crowds.ts';
import { bytesOfTrees, type TreeStood } from '../crowd/packed.ts';
import { patchAt } from './covers.ts';
import { groundUnder, laidAs, landOf, onFace } from './land/laid.ts';
import type { Piece } from './land/shared.ts';
import { noiseAt } from './noise.ts';
import { placedIn, type StayMade } from './placed.ts';
import { levelOfCrowd, MEMBERS_ACROSS, sizeOfCrowd, widthOf } from './sets.ts';
import { barenessOf, reachOf, shoreOf, WIDEST_STRIP } from './shores.ts';
import { placeIn } from './surfaces.ts';
import type { GroundThere, GroundToMake, KindThere } from './there.ts';
import { treesOfTowns } from './town/stays.ts';

/*
 * What stands on made ground by the many.
 *
 * Each has a square of an even net to itself, and stands somewhere in that by chance. So they never stand in each other, and
 * no row shows. It is there where its kind of ground lies, on a cover that it stands on. Which plant or which stone it is
 * goes by the climate, and by chance among those that suit it.
 */

/** Those that stand close together are one stay. A tile has so many times as many of them, both ways. */
const GROVES = 8;

/** How far one strays from the middle of its square at most, as a share of half the width of that. */
const STRAYS = 0.86;

/** Of all that stood on a pasture before, so much was left. */
const LEFT_ON_PASTURE = 1 / 6;

/** The seeds of what stands on a kind lie apart from those of its hills and its patches. */
const CROWDS = 2_000;

/** All that stands in a tile and is kept there. */
export function* crowdsIn(ground: GroundToMake, there: GroundThere, tile: Tile): Generator<StayMade> {
  const { rules, radius } = ground;
  const isLeft = leftBy(ground, there, tile);
  for (const [at, { which, of }] of there.kinds.entries()) {
    // In a town the trees make room for houses and streets, so it has them by a rule of its own.
    if (there.towns?.grounds.some(({ name }) => name === of.name)) continue;
    for (const [nth, stands] of of.stands.entries()) {
      if (levelOfCrowd(radius, stands) !== tile.level) continue;
      const seed = seedIn(seedIn(seedIn(rules.seed, which), CROWDS), nth);
      yield* crowdIn(ground, there, { at, which, of, stands, seed, isLeft }, tile);
    }
  }
  yield* treesOfTowns(ground, there, tile);
}

interface Crowd extends Pick<KindThere, 'which' | 'of'> {
  /** The place of the kind among those that are there. */
  readonly at: number;
  readonly stands: StandsHere;
  readonly seed: number;
  /** Whether people left it there, for a place in shares of the tile and a number by chance. */
  readonly isLeft: ((right: number, up: number, chance: number) => boolean) | undefined;
}

/**
 * Nothing wild stands on a field, on a lane or in a village. On a pasture there is still a tree here and there. A field that
 * its page does not lay is left as it was. Asking looks at another place of `there`.
 */
function leftBy(ground: GroundToMake, there: GroundThere, tile: Tile): Crowd['isLeft'] {
  const land = landOf(ground, tile.face);
  if (!land) return undefined;
  const { left, low, wide } = onFace(tile, ground.radius);
  const under = groundUnder(ground, there, tile);
  const known = new Map<Piece, boolean>();
  const isLaid = (field: Piece, restsOn: () => readonly Offset[]) => {
    const is = known.get(field) ?? laidAs(under, restsOn) !== undefined;
    known.set(field, is);
    return is;
  };
  return (right, up, chance) => {
    const used = land.usedAt([left + right * wide, low + up * wide], under && isLaid);
    return used === undefined || (used === 'pasture' && chance < LEFT_ON_PASTURE);
  };
}

function* crowdIn(
  ground: GroundToMake,
  there: GroundThere,
  { at, which, of, stands, seed, isLeft }: Crowd,
  tile: Tile,
): Generator<StayMade> {
  const { rules, radius } = ground;
  const across = Math.max(
    MEMBERS_ACROSS,
    Math.round(widthOf(radius, tile.level) / stands.apart / GROVES) * GROVES,
  );
  const inGrove = Math.ceil(across / GROVES);
  const standsOn = coverAt(ground, there, { at, which, of }, stands);
  const size = stepOfSize(sizeOfCrowd(rules, stands));
  for (let grove = 0; grove < GROVES * GROVES; grove += 1) {
    const [column, row] = [grove % GROVES, Math.floor(grove / GROVES)];
    const [right, up] = [(column + 0.5) / GROVES, (row + 0.5) / GROVES];
    const { sheet, ...place } = placedIn(tile, [right, up], radius);
    there.goTo(placeIn(tile, right, up));
    const height = there.height();
    /** Those of one look are one stay. */
    const byLook = new Map<number, { trees: TreeStood[]; growth: number }>();
    for (let member = 0; member < inGrove * inGrove; member += 1) {
      const [x, y] = [column * inGrove + (member % inGrove), row * inGrove + Math.floor(member / inGrove)];
      const own = seedIn(seedIn(seed, tile.x * across + x + tile.face * 7), tile.y * across + y);
      const inSquare = (part: number) => 0.5 + STRAYS * (thrown(own, part) - 0.5);
      const [right, up] = [(x + inSquare(0)) / across, (y + inSquare(1)) / across];
      const stood = placeIn(tile, right, up);
      there.goTo(stood);
      if (there.kind() !== at) continue;
      if (isLeft) {
        if (!isLeft(right, up, thrown(own, 6))) continue;
        there.goTo(stood);
      }
      const [east, north, out] = stood.way;
      if (!standsOn(radius * east, radius * north, radius * out)) continue;
      const thing = there.thing(at, stands.sort, thrown(own, 5));
      const one = thing === undefined ? undefined : (rules.things[thing] as TypicalThing);
      const look = one && numberOfCrowd(one.look);
      if (!one || look === undefined) continue;
      // Where crowns overlap, neighbouring trees grow to like heights. Use the place on the plate, so the
      // same stand runs on through the edge of a tile. Sparse plants keep their individual sizes.
      const together = Math.min(1, Math.max(0, one.wide.most / stands.apart - 1));
      const growth = together > 0 ? canopyAt(seed, radius / stands.apart, stood.way) : 0;
      const tall = thrown(own, 2) * (1 - 0.72 * together) + 0.72 * together * growth;
      const broad = thrown(own, 3);
      const wide = one.wide.least + (one.wide.most - one.wide.least) * (0.7 * tall + 0.3 * broad);
      // Its crown stays over its own kind of ground. So none hangs over the water of a shore.
      if ((there.inside[at] as number) < wide / 3) continue;
      const others = byLook.get(look) ?? { trees: [], growth: 0 };
      byLook.set(look, others);
      if (together > 0) others.growth += 128 + 254 * (growth - 0.5) * together;
      others.trees.push({
        at: sheet.offsetOf(stood.way),
        up: there.height() - height,
        high: one.high.least + (one.high.most - one.high.least) * tall,
        wide,
      });
    }
    for (const [look, { trees, growth }] of byLook) {
      yield {
        ...place,
        height,
        size,
        own: Uint8Array.of(look, 0, Math.round(growth / trees.length), 0, 0),
        shape: bytesOfTrees(trees),
        faces: Math.ceil(trees.length / 2),
      };
    }
  }
}

// A broad stand with smaller rises and hollows within it. Height and leaf colour follow the same pattern.
function canopyAt(seed: number, scale: number, [x, y, z]: readonly [number, number, number]) {
  const wide = scale / 25;
  const near = scale / 7;
  return Math.min(
    1,
    Math.max(
      0,
      0.5 +
        1.2 * noiseAt(seed, x * wide, y * wide, z * wide) +
        0.65 * noiseAt(seed + 1, x * near, y * near, z * near),
    ),
  );
}

/** Whether something may stand at the place where `there` is, by the cover that lies highest at it. */
function coverAt(
  { rules, radius }: GroundToMake,
  there: GroundThere,
  kind: { readonly at: number; readonly which: number; readonly of: KindOfGround },
  { on }: StandsHere,
): (x: number, y: number, z: number) => boolean {
  const { covers } = kind.of;
  const { strips = [] } = shoreOf(rules, kind.of) ?? {};
  const widest = WIDEST_STRIP * Math.max(0, ...strips.map(({ wide }) => wide));
  const bareness = strips.length > 0 ? barenessOf(rules, 0) : undefined;
  const patches = covers.map((_, nth) => (nth === 0 ? undefined : patchAt(rules, radius, kind, nth, 0)));
  return (x, y, z) => {
    const far = bareness ? there.fromShore(kind.at) : widest;
    if (bareness && far < widest) {
      const bare = bareness(x, y, z);
      const strip = strips.findLast((strip) => reachOf(strip, bare) > far);
      if (strip) return on?.includes(strip.cover) ?? false;
    }
    if (!on) return true;
    let top = 0;
    for (const [nth, patch] of patches.entries()) if (patch && patch(x, y, z) > 0) top = nth;
    return on.includes(covers[top]?.cover ?? '');
  };
}

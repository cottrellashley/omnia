import type { Evidence, Sureness } from '../../contract/evidence.ts';
import { hasGround, largestGround } from '../../contract/fit/ground.ts';
import { type Ground, heightAt } from '../../contract/ground.ts';
import { SURENESS } from '../../contract/lives.ts';
import type { Id } from '../../contract/names.ts';
import { type Carrier, NO_PLATE } from '../../contract/places.ts';
import { compassAt, type Offset, wayTo } from '../../contract/plane.ts';
import { type Facing, TILT } from '../../contract/tilt.ts';
import type { Stretch } from '../../contract/time/dates.ts';
import { dressOf } from '../../kit/templates/building/dress.ts';
import { facesOf } from '../../kit/templates/building/faces.ts';
import { solidOf } from '../../kit/templates/building/from-recipe.ts';
import { bytesOf } from '../../kit/templates/building/packed.ts';
import { boxRound } from '../../kit/templates/building/polygon.ts';
import type { Corner, Solid } from '../../kit/templates/building/solid.ts';
import { type Block, ballUnder } from '../block.ts';
import type { Shape, Stands, Standing as Stay } from '../lives/standing.ts';
import { stretchOf } from '../map/keys.ts';
import { calledPart, fieldsIn } from '../pieces.ts';
import type { Memory } from '../work/record.ts';
import { heightsRestOn, reliefOf } from './heights.ts';
import { sidesOf } from './sides.ts';
import { squaresOf } from './squares.ts';
import { type Standing, standingOf } from './standing.ts';

/*
 * The buildings of a piece of ground, as something that stands there for some years.
 *
 * A page holds what a map tells of a building: its plan, its height, its roof and its colours, with which of its sides the
 * one angle ever sees and how much sky falls on them. Its walls, its windows and its roof are made out of that by the
 * visitor's machine. So a building takes few bytes, and a town of any size is made by the same few rules.
 */

/** So wide are the squares of ground whose buildings are looked at in one go, in metres. */
const SQUARE = 500;

/** A building with its solid, where it stands on its piece of ground, and when. */
interface Built extends Stretch {
  readonly solid: Solid;
  readonly at: Corner;
}

/** All that is built on one piece of ground. */
interface Town {
  readonly plate: Carrier;
  readonly facing: Facing;
  readonly built: readonly Built[];
  /** The same buildings in the same order, as the pages have them, but for their shapes. */
  readonly stays: readonly Stay[];
  readonly from: readonly string[];
}

/** The buildings that stand on a ball, by the plates that carry them. */
export const buildingsOn: Stands = (block, of) => {
  const ball = block.ball(of);
  if (!ball || !hasGround(ball.phases)) return [];
  const radius = largestGround(ball.phases);
  return [...Map.groupBy(townsOn(block, of, radius), ({ plate }) => plate)].map(([plate, towns]) => ({
    value: {
      of,
      radius,
      plate,
      standing: towns.flatMap(({ stays }) => stays),
      shapes: async (memory) => {
        const shapes = await Promise.all(towns.map((town) => shapesOf(town, memory)));
        return shapes.flat();
      },
      join: joined,
    },
    from: [...new Set(towns.flatMap(({ from }) => from))],
  }));
};

/** The towns of each block. To make the solids of a city takes seconds, and the cook and its proof ask again and again. */
const TOWNS = new WeakMap<Block, Map<Id, readonly Town[]>>();

function townsOn(block: Block, of: Id, radius: number): readonly Town[] {
  const known = TOWNS.get(block) ?? new Map<Id, readonly Town[]>();
  TOWNS.set(block, known);
  const towns =
    known.get(of) ??
    block.things.flatMap((id) => {
      const ground = block.ground(id);
      if (!ground || ground.buildings.length === 0 || ballUnder(block, id)?.of !== of) return [];
      return [townOn(block, ground, radius)];
    });
  known.set(of, towns);
  return towns;
}

function townOn(block: Block, ground: Ground, radius: number): Town {
  const { place, life } = block.thing(ground.of);
  if (!place || !('ground' in place)) {
    throw new Error(`"${ground.of}" has a ground and lies on none. The check of the recipes refuses that.`);
  }
  const compass = compassAt(place.ground);
  const relief = reliefOf(block, ground);
  const groundAt = (at: Offset) => (relief ? heightAt(relief, at) : 0);
  const styles = new Map(ground.styles.map((style) => [style.name, style]));
  const sure = surenessOf(ground.evidence, 'buildings');
  const [built, stays]: [Built[], Stay[]] = [[], []];
  for (const building of ground.buildings) {
    const style = styles.get(building.style);
    const placed = style && solidOf(building, style, groundAt);
    if (!placed) continue;
    const { solid, place: at, ground: height } = placed;
    const lasts = building.life ?? ground.life ?? life;
    built.push({ solid, at: [...at, height], ...stretchOf(lasts, block.release.present) });
    stays.push({
      way: wayTo(compass, at, radius),
      facing: compass.north,
      height,
      life: lasts,
      size: sizeOf(solid),
      sure,
      ...(building.whole && { whole: building.whole }),
      own: dressOf(building, style),
    });
  }
  return {
    plate: place.plate ?? NO_PLATE,
    facing: { heading: ground.heading, tilt: TILT },
    built,
    stays,
    from: [
      ...heightsRestOn(block, ground),
      ...fieldsIn<Ground>(calledPart(ground), 'heading', 'styles', 'buildings', 'evidence'),
    ],
  };
}

/** How sure the least sure of those lines is that speak for a fact. */
function surenessOf(evidence: readonly Evidence[], fact: string): Sureness {
  const own = evidence.filter(({ facts }) => facts?.includes(fact));
  const lines = own.length > 0 ? own : evidence.filter(({ facts }) => facts === undefined);
  const least = Math.max(...lines.map(({ sure }) => SURENESS.indexOf(sure)));
  return SURENESS[least] ?? 'untested';
}

/** The height of a building with its roof, or how long it is, whichever is more. */
function sizeOf({ plan, height, roof }: Solid): number {
  return Math.max(height + roof.height, 2 * boxRound(plan.outline).long);
}

/** The shapes of a town, in the order of its buildings. */
async function shapesOf({ facing, built }: Town, memory: Memory): Promise<Shape[]> {
  // Where a building stands and what it hides is all that the cut goes by, so its faces are not kept.
  const standing = built.map((one) => ({ ...standingBy(one), faces: [] }));
  const shapes: Shape[] = Array(built.length);
  await Promise.all(
    squaresOf(facing, standing, SQUARE).map(async ({ near, own }) => {
      const given = { facing, near: near.map((of) => built[of] as Built), own };
      const { bytes, lengths, faces } = await memory.work('look at buildings', given);
      const all = Buffer.from(bytes, 'base64');
      let from = 0;
      for (const [at, length] of lengths.entries()) {
        const shape = {
          bytes: Uint8Array.from(all.subarray(from, from + length)),
          faces: faces[at] as number,
        };
        shapes[near[own[at] as number] as number] = shape;
        from += length;
      }
    }),
  );
  return shapes;
}

/** A square of ground, whose buildings are looked at from the one angle. */
export interface BuildingsToLookAt {
  readonly facing: Facing;
  /** The buildings of the square, and all that may hide something of them or take sky away from them. */
  readonly near: readonly Built[];
  /** Those of the square, as places in that list. */
  readonly own: readonly number[];
}

/** What was found of the buildings of a square, each with what is seen of it. */
export interface LookedAt {
  /** Their bytes, one building after another, as text in base 64. */
  readonly bytes: string;
  /** How many of those bytes each building takes, and how many faces are made out of them. */
  readonly lengths: readonly number[];
  readonly faces: readonly number[];
}

export function lookAt({ facing, near, own }: BuildingsToLookAt): LookedAt {
  const standing = near.map(standingBy);
  const sides = sidesOf(facing, standing, own);
  const all = own.map((of, at) => bytesOf((near[of] as Built).solid, sides[at] as (typeof sides)[number]));
  return {
    bytes: Buffer.from(joined(all)).toString('base64'),
    lengths: all.map(({ length }) => length),
    faces: own.map((of) => (standing[of] as Standing).faces.length),
  };
}

function standingBy({ solid, at, from, to }: Built): Standing {
  return standingOf(solid, facesOf(solid), at, { from, to });
}

/** The bytes of a building say how many they are, so they need nothing between one and the next. */
function joined(all: readonly Uint8Array[]): Uint8Array {
  const whole = new Uint8Array(all.reduce((sum, { length }) => sum + length, 0));
  let from = 0;
  for (const bytes of all) {
    whole.set(bytes, from);
    from += bytes.length;
  }
  return whole;
}

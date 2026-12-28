import type { Ground } from '../../contract/ground.ts';
import { wayTo } from '../../contract/plane.ts';
import { type Facing, TILT } from '../../contract/tilt.ts';
import type { Stretch } from '../../contract/time/dates.ts';
import { dressOf } from '../../kit/templates/building/dress.ts';
import { facesOf } from '../../kit/templates/building/faces.ts';
import { solidOf } from '../../kit/templates/building/from-recipe.ts';
import { bytesOf } from '../../kit/templates/building/packed.ts';
import { boxRound } from '../../kit/templates/building/polygon.ts';
import type { Corner, Solid } from '../../kit/templates/building/solid.ts';
import { mostStandingOn } from '../../kit/templates/building/standing.ts';
import type { Block } from '../block.ts';
import { joined, type Shape, type Stands, type Standing as Stay } from '../lives/standing.ts';
import { stretchOf } from '../map/keys.ts';
import { calledPart, fieldsIn } from '../pieces.ts';
import type { Memory } from '../work/record.ts';
import { heightsRestOn } from './heights.ts';
import { groundsOn, type Lying, surenessOf } from './lying.ts';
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
  readonly facing: Facing;
  readonly built: readonly Built[];
  /** The same buildings in the same order, as the pages have them, but for their shapes. */
  readonly stays: readonly Stay[];
  readonly from: readonly string[];
}

/** The buildings that stand on a ball, by the plates that carry them. */
export const buildingsOn: Stands = (block, of) => {
  const towns = groundsOn(block, of).filter(({ ground }) => ground.buildings.length > 0);
  return [...Map.groupBy(towns, ({ plate }) => plate)].map(([plate, lying]) => {
    const towns = lying.map((one) => townOn(block, one));
    return {
      value: {
        of,
        radius: (lying[0] as Lying).radius,
        plate,
        standing: towns.flatMap(({ stays }) => stays),
        shapes: async (memory) => {
          const shapes = await Promise.all(towns.map((town) => shapesOf(town, memory)));
          return shapes.flat();
        },
        join: joined,
      },
      from: [...new Set(towns.flatMap(({ from }) => from))],
    };
  });
};

/** The town of each ground. To make the solids of a city takes seconds, and the cook and its proof ask again and again. */
const TOWNS = new WeakMap<Lying, Town>();

function townOn(block: Block, lying: Lying): Town {
  const known = TOWNS.get(lying);
  if (known) return known;
  const { ground, compass, radius } = lying;
  const styles = new Map(ground.styles.map((style) => [style.name, style]));
  const usually = surenessOf(ground.evidence, 'buildings');
  const [built, stays]: [Built[], Stay[]] = [[], []];
  for (const building of ground.buildings) {
    const style = styles.get(building.style);
    const placed = style && solidOf(building, style, lying.heightAt);
    if (!placed) continue;
    const { solid, place: at, ground: height } = placed;
    const life = building.life ?? lying.life;
    built.push({ solid, at: [...at, height], ...stretchOf(life, block.release.present) });
    stays.push({
      way: wayTo(compass, at, radius),
      facing: compass.north,
      height,
      life,
      size: sizeOf(solid),
      reach: reachOf(solid),
      sure: building.sure ?? usually,
      ...(building.whole && { whole: building.whole }),
      own: dressOf(building, style),
    });
  }
  const town = {
    facing: { heading: ground.heading, tilt: TILT },
    built,
    stays,
    from: [
      ...heightsRestOn(block, ground),
      ...fieldsIn<Ground>(calledPart(ground), 'heading', 'styles', 'buildings', 'evidence'),
    ],
  };
  TOWNS.set(lying, town);
  return town;
}

/** The height of a building with its roof, or how long it is, whichever is more. */
function sizeOf({ plan, height, roof }: Solid): number {
  return Math.max(height + roof.height, 2 * boxRound(plan.outline).long);
}

/** How far the furthest corner of its outline lies from its place, at the height of the highest thing on its roof. */
function reachOf({ plan, height, roof }: Solid): number {
  const high = height + roof.height + mostStandingOn(roof);
  const far = plan.outline.reduce((far, [east, north]) => Math.max(far, east * east + north * north), 0);
  return Math.sqrt(far + high * high);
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

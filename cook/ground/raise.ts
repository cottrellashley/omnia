import type { Facing } from '../../contract/tilt.ts';
import type { Stretch } from '../../contract/time/dates.ts';
import { manyForChip } from '../../kit/templates/building/chip.ts';
import { facesOf } from '../../kit/templates/building/faces.ts';
import { type Shaped, type ShapedStyle, solidOf } from '../../kit/templates/building/from-recipe.ts';
import { bytesOf } from '../../kit/templates/building/packed.ts';
import { boxRound } from '../../kit/templates/building/polygon.ts';
import type { Solid } from '../../kit/templates/building/solid.ts';
import { mostStandingOn } from '../../kit/templates/building/standing.ts';
import { joined } from '../lives/standing.ts';
import { heightIn, type PieceOfRelief } from './relief.ts';
import { sidesOf } from './sides.ts';
import { type Standing, standingOf } from './standing.ts';

/*
 * The buildings of one square of ground, made out of their recipes and looked at from the one angle.
 *
 * This is where a city takes its time, so any processor does it for any square, from nothing but what is in here.
 */

/** A new colour changes nothing in here, so it makes nobody look at a town again. */
export interface BuildingsToRaise {
  readonly facing: Facing;
  /** The buildings of the square, and all that may hide something of them or take sky away from them. */
  readonly near: readonly Shaped[];
  /** Places in that list whose buildings change height during their lives. */
  readonly changing?: readonly number[];
  /** The style of each, as a place in the list of styles. */
  readonly styled: readonly number[];
  readonly styles: readonly ShapedStyle[];
  /** When each is there, as a place in the list of stretches. Many houses of a town are as old as each other. */
  readonly lasting: readonly number[];
  readonly stretches: readonly Stretch[];
  /** Those of the square, as places in the list of all that is near. */
  readonly own: readonly number[];
  /** The heights under all of them. Without any, the ground lies as low as the ball does. */
  readonly relief?: PieceOfRelief;
}

/** What came of the buildings of a square, one after another. */
export interface Raised {
  /** Their shapes as a page holds them, one behind the other, as text in base 64. */
  readonly bytes: string;
  /** How many of those bytes each takes, and how many faces the chip gets out of them. One too small to be seen has none. */
  readonly lengths: readonly number[];
  readonly faces: readonly number[];
  /** The size and the reach of each in metres, 8 bytes for a number, as text in base 64. */
  readonly sizes: string;
}

export function raise(given: BuildingsToRaise): Raised {
  const { facing, near, styled, styles, lasting, stretches, own, relief } = given;
  const groundAt = heightIn(relief);
  const isOwn = new Set(own);
  const changing = new Set(given.changing);
  const standing: Standing[] = [];
  /** For each building of the square, its place among those that stand, and its solid. */
  const its = new Map<number, { readonly of: number; readonly solid: Solid }>();
  for (const [at, building] of near.entries()) {
    const placed = solidOf(building, styles[styled[at] as number] as ShapedStyle, groundAt);
    if (!placed) continue;
    const { solid, place, ground } = placed;
    if (isOwn.has(at)) its.set(at, { of: standing.length, solid });
    const lasts = stretches[lasting[at] as number] as Stretch;
    standing.push(standingOf(solid, facesOf(solid), [...place, ground], lasts, changing.has(at)));
  }
  const raised = own.flatMap((at) => its.get(at) ?? []);
  const sides = sidesOf(
    facing,
    standing,
    raised.map(({ of }) => of),
  );
  const told = new Map(
    raised.map(({ of, solid }, at) => {
      const [side, { faces }] = [sides[at] as Side, standing[of] as Standing];
      return [of, { bytes: bytesOf(solid, side), many: manyForChip(faces, side, facing) }];
    }),
  );
  const sizes = new Float64Array(2 * own.length);
  const [all, lengths, faces]: [Uint8Array[], number[], number[]] = [[], [], []];
  for (const [place, at] of own.entries()) {
    const { of, solid } = its.get(at) ?? {};
    const { bytes, many = 0 } = (of !== undefined && told.get(of)) || {};
    lengths.push(bytes?.length ?? 0);
    faces.push(many);
    if (!bytes || !solid) continue;
    all.push(bytes);
    sizes.set([sizeOf(solid), reachOf(solid)], 2 * place);
  }
  return { bytes: inText(joined(all)), lengths, faces, sizes: inText(new Uint8Array(sizes.buffer)) };
}

type Side = ReturnType<typeof sidesOf>[number];

function inText(bytes: Uint8Array): string {
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length).toString('base64');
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

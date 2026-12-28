import type { Sureness } from '../../contract/evidence.ts';
import type { Id } from '../../contract/names.ts';
import type { PageLink } from '../../contract/pages.ts';
import type { Carrier } from '../../contract/places.ts';
import type { Direction } from '../../contract/tiles.ts';
import type { Life } from '../../contract/time/life.ts';
import type { Block } from '../block.ts';
import type { Made } from '../made.ts';
import type { Memory } from '../work/record.ts';

/**
 * Something that stands at one place on the ground, from its start to its end. Whoever knows a kind makes this out of
 * its recipe: a house, a tree, a ship at anchor. From here on nobody asks what it is.
 */
export interface Standing {
  /** The thing of the tree that it is, where it is one. So whoever is shown it can choose it. Most have none. */
  readonly id?: Id;
  /** The direction from the middle of the body to its place, along the axes of the body. */
  readonly way: Direction;
  /** The direction along the ground that it faces, along the same axes. What this has toward the sky does not count. */
  readonly facing: Direction;
  /** How high the ground lies under it, in metres above the ball of the body. */
  readonly height: number;
  readonly life: Life;
  /** Its size in metres, which says from which width on it is drawn. What stands is as large as it is high or wide. */
  readonly size: number;
  /** No part of it lies further from its place than this, in metres. */
  readonly reach: number;
  readonly sure: Sureness;
  /** Five bytes that only whoever draws it understands. */
  readonly own: Uint8Array;
  /**
   * The life of the whole thing, where that is told in several of these, one after another, because it changes now and
   * then. What it has by chance follows from this, and so does whether it lasts long enough to be watched at speed.
   */
  readonly whole?: Life;
  /** The page of the model that it is a copy of. Without one it has a shape of its own. */
  readonly model?: PageLink;
  readonly shape?: Shape;
}

/** The shape of one thing, in the form of whoever draws it, and how many faces are made out of it. */
export interface Shape {
  readonly bytes: Uint8Array;
  readonly faces: number;
}

/** All that stands on one plate of a body, or on none of its plates. */
export interface Carried {
  readonly of: Id;
  /** The radius of the body in metres. */
  readonly radius: number;
  readonly plate: Carrier;
  readonly standing: readonly Standing[];
  /**
   * Makes the shapes of all that stands there, one for each of them in their order. That may take long, so whoever only
   * asks what stands where and when does without. Left out where nothing has a shape of its own, or has it already.
   */
  readonly shapes?: (memory: Memory) => Promise<readonly (Shape | undefined)[]>;
  /** Puts the shapes of a page together, in the order in which their stays lie in the page. */
  readonly join?: (shapes: readonly Uint8Array[]) => Uint8Array;
}

/** Gives what stands on the ground of a thing, by the plates that carry it, with the pieces of the recipes that say so. */
export type Stands = (block: Block, of: Id) => readonly Made<Carried>[];

/** The same, with the shape of each. */
export async function withShapes({ shapes, ...carried }: Carried, memory: Memory): Promise<Carried> {
  if (!shapes) return carried;
  const made = await shapes(memory);
  const standing = carried.standing.map((one, at): Standing => {
    const shape = made[at];
    return shape ? { ...one, shape } : one;
  });
  return { ...carried, standing };
}

/** Puts shapes together that say themselves how many bytes they are, so they need nothing between one and the next. */
export function joined(all: readonly Uint8Array[]): Uint8Array {
  const whole = new Uint8Array(all.reduce((sum, { length }) => sum + length, 0));
  let from = 0;
  for (const bytes of all) {
    whole.set(bytes, from);
    from += bytes.length;
  }
  return whole;
}

/** Makes one of all that several kinds have put on one plate. Their shapes have to be in a form that `joined` can put together. */
export function together(all: readonly Made<Carried>[]): Made<Carried> {
  const [first, ...others] = all as readonly [Made<Carried>, ...Made<Carried>[]];
  if (others.length === 0) return first;
  const { of, radius, plate } = first.value;
  return {
    value: {
      of,
      radius,
      plate,
      standing: all.flatMap(({ value }) => value.standing),
      shapes: async (memory) => {
        const shapes = await Promise.all(
          all.map(({ value }) => value.shapes?.(memory) ?? value.standing.map(({ shape }) => shape)),
        );
        return shapes.flat();
      },
      join: joined,
    },
    from: [...new Set(all.flatMap(({ from }) => from))],
  };
}

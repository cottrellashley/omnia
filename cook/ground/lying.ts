import type { Evidence, Sureness } from '../../contract/evidence.ts';
import { hasGround, largestGround } from '../../contract/fit/ground.ts';
import { type Ground, type Heights, heightAt } from '../../contract/ground.ts';
import { SURENESS } from '../../contract/lives.ts';
import type { Id } from '../../contract/names.ts';
import { type Carrier, NO_PLATE } from '../../contract/places.ts';
import { type Compass, compassAt, type Offset } from '../../contract/plane.ts';
import type { Life } from '../../contract/time/life.ts';
import { type Block, ballUnder } from '../block.ts';
import { reliefOf } from './heights.ts';

/** A piece of ground where it lies on a ball, with all that whoever puts something on it has to know. */
export interface Lying {
  readonly ground: Ground;
  /** The radius of the ball in metres. */
  readonly radius: number;
  readonly compass: Compass;
  readonly plate: Carrier;
  /** How long something is there of which the recipe does not say it. */
  readonly life: Life;
  /** Its heights as its tiles show them. Without them it lies as low as the ball does. */
  readonly relief: Heights | undefined;
  /** How high it lies at a place, in metres over the ball. */
  readonly heightAt: (at: Offset) => number;
}

/** The grounds of each block. The relief of a city takes a second, and the cook and its proof ask again and again. */
const KNOWN = new WeakMap<Block, Map<Id, readonly Lying[]>>();

/** The pieces of ground that lie on a ball, in the order of the ids of their things. */
export function groundsOn(block: Block, of: Id): readonly Lying[] {
  const ball = block.ball(of);
  if (!ball || !hasGround(ball.phases)) return [];
  const known = KNOWN.get(block) ?? new Map<Id, readonly Lying[]>();
  KNOWN.set(block, known);
  const radius = largestGround(ball.phases);
  const grounds =
    known.get(of) ??
    block.things.flatMap((id) => {
      const ground = block.ground(id);
      return ground && ballUnder(block, id)?.of === of ? [lying(block, ground, radius)] : [];
    });
  known.set(of, grounds);
  return grounds;
}

function lying(block: Block, ground: Ground, radius: number): Lying {
  const { place, life } = block.thing(ground.of);
  if (!place || !('ground' in place)) {
    throw new Error(`"${ground.of}" has a ground and lies on none. The check of the recipes refuses that.`);
  }
  const relief = reliefOf(block, ground);
  return {
    ground,
    radius,
    compass: compassAt(place.ground),
    plate: place.plate ?? NO_PLATE,
    life: ground.life ?? life,
    relief,
    heightAt: (at) => (relief ? heightAt(relief, at) : 0),
  };
}

/** How sure the least sure of those lines is that speak for a fact. */
export function surenessOf(evidence: readonly Evidence[], fact: string): Sureness {
  const own = evidence.filter(({ facts }) => facts?.includes(fact));
  const lines = own.length > 0 ? own : evidence.filter(({ facts }) => facts === undefined);
  const least = Math.max(...lines.map(({ sure }) => SURENESS.indexOf(sure)));
  return SURENESS[least] ?? 'untested';
}

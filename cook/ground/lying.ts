import { dot } from '../../contract/directions.ts';
import type { Evidence, Sureness } from '../../contract/evidence.ts';
import { hasGround, largestGround } from '../../contract/fit/ground.ts';
import { type Ground, type Heights, heightAt } from '../../contract/ground.ts';
import { SURENESS } from '../../contract/lives.ts';
import type { Id } from '../../contract/names.ts';
import { type Carrier, NO_PLATE } from '../../contract/places.ts';
import { type Compass, compassAt, type Offset, offsetOf, wayTo } from '../../contract/plane.ts';
import type { Direction } from '../../contract/tiles.ts';
import type { Life } from '../../contract/time/life.ts';
import { type Block, ballUnder } from '../block.ts';
import { levelKept, standKept } from '../lives/place.ts';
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

/** A place on a piece of ground as a page keeps it, and how everything round it is told from there. */
export interface PlaceKept {
  readonly way: Direction;
  readonly facing: Direction;
  /** How far a place on the ground lies to the right of the way that this faces, and how far ahead, in metres. */
  readonly seen: (at: Offset) => Offset;
}

/**
 * Where something stands by the word of a page, for something of this size and this reach. A page rounds a place and the
 * way that something faces there, so all else is told from what comes of that.
 */
export function placeOn({ compass, radius }: Lying, at: Offset, size: number, reach: number): PlaceKept {
  const stand = standKept(wayTo(compass, at, radius), compass.north, levelKept(radius, size, reach));
  const [east, north] = offsetOf(compass, stand.way, radius);
  const along = (axis: Direction) => [dot(axis, compass.east), dot(axis, compass.north)] as const;
  const [[rightEast, rightNorth], [aheadEast, aheadNorth]] = [along(stand.right), along(stand.facing)];
  return {
    way: stand.way,
    facing: stand.facing,
    seen: ([e, n]) => {
      const [x, y] = [e - east, n - north];
      return [x * rightEast + y * rightNorth, x * aheadEast + y * aheadNorth];
    },
  };
}

/** How sure the least sure of those lines is that speak for a fact. */
export function surenessOf(evidence: readonly Evidence[], fact: string): Sureness {
  const own = evidence.filter(({ facts }) => facts?.includes(fact));
  const lines = own.length > 0 ? own : evidence.filter(({ facts }) => facts === undefined);
  return leastSure(lines.map(({ sure }) => sure));
}

/** The least sure of some. */
export function leastSure(all: readonly Sureness[]): Sureness {
  const least = Math.max(...all.map((sure) => SURENESS.indexOf(sure)));
  return SURENESS[least] ?? 'untested';
}

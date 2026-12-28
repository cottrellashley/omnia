import { dot } from '../../contract/directions.ts';
import type { Light } from '../../contract/parts.ts';
import type { Lamp, Shadow } from '../plan/plan.ts';
import { type BallAt, lightOf } from './balls.ts';
import type { Here } from './round.ts';
import { inShares } from './shares.ts';
import { lengthOf, minus, type Vector } from './vectors.ts';

/* Which bodies light a picture, and which of them stand in each other's light. Nothing here assumes one lamp. */

/** So many lamps light a picture at most, the brightest at its middle. */
const LAMPS = 4;

/** A ball that is there at the date. Lengths are in metres. */
interface BallHere extends Pick<BallAt, 'radius' | 'light'> {
  readonly thing: string;
  readonly at: Vector;
  /** How far it has come out of the mark of what it lies in. */
  readonly out: number;
  /** How much of it still shows where it stands in front. */
  readonly shown: number;
  /** How far it has become its ring. */
  readonly whirl: number;
}

type LampHere = BallHere & { readonly light: Light };

function ballsAmong(things: readonly Here[]): readonly BallHere[] {
  return things.flatMap(({ outside, at, ball, out, shown, whirl }): BallHere[] => {
    if (!ball) return [];
    const light = lightOf(ball);
    return [{ thing: outside.id, at, radius: ball.radius, out, shown, whirl, ...(light && { light }) }];
  });
}

/** The lamps of a picture, and the shadows that fall on the balls in it. */
export function lightIn(
  things: readonly Here[],
  width: number,
  isDrawn: (thing: string) => boolean,
): { readonly lamps: readonly Lamp[]; readonly shadows: readonly Shadow[] } {
  const balls = ballsAmong(things);
  const lit = balls.filter((ball): ball is LampHere => ball.light !== undefined);
  const lamps = lit
    .map((lamp) => ({ lamp, bright: brightAtMiddle(lamp) }))
    .sort((a, b) => b.bright - a.bright)
    .slice(0, LAMPS)
    .map(({ lamp }) => lamp);
  const inPicture = balls.filter(({ thing }) => isDrawn(thing));
  return {
    lamps: lamps.map(({ thing, light, at, radius, out, shown }) => {
      return { thing, ...light, at: inShares(at, width), radius: radius / width, shows: out * shown };
    }),
    shadows: lamps.flatMap((lamp) => {
      return inPicture.flatMap((on) => {
        const between = balls.filter((ball) => ball.whirl < 1 && isBetween(ball, on, lamp));
        return between.map(({ thing, at, radius, out, whirl }): Shadow => {
          return {
            on: on.thing,
            of: thing,
            lamp: lamp.thing,
            at: inShares(at, width),
            radius: radius / width,
            // A ring throws no shadow.
            strength: out * (1 - whirl),
          };
        });
      });
    }),
  };
}

/** How much of its light reaches the middle of the picture. Inside the lamp it counts as on its ground. */
function brightAtMiddle({ light, at, radius }: LampHere): number {
  return light.watts / Math.max(lengthOf(at), radius) ** 2;
}

/**
 * Whether a ball takes any light of a lamp from another ball. Everything between the two is filled by balls that go from
 * the one to the other and grow or shrink evenly on the way. So it does where it touches any of those.
 */
function isBetween(ball: BallHere, on: BallHere, lamp: BallHere): boolean {
  if (ball.thing === on.thing || ball.thing === lamp.thing || on.thing === lamp.thing) return false;
  const [toLamp, toBall] = [minus(lamp.at, on.at), minus(ball.at, on.at)];
  const far = lengthOf(toLamp);
  /** How much wider the light is with each metre toward the lamp. */
  const widens = (lamp.radius - on.radius) / far;
  // Of a lamp that is inside the other ball, or holds it, nothing can be between the two.
  if (!(Math.abs(widens) < 1)) return false;
  const along = dot(toLamp, toBall) / far;
  const aside = Math.sqrt(Math.max(0, lengthOf(toBall) ** 2 - along ** 2));
  // Where on the way to the lamp the ball reaches deepest into the light. That is a little toward the wider end.
  const deepest = Math.min(far, Math.max(0, along + (aside * widens) / Math.sqrt(1 - widens * widens)));
  return Math.hypot(deepest - along, aside) <= on.radius + deepest * widens + ball.radius;
}

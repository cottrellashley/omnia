import { dot } from '../directions.ts';
import { type Ground, heightShownAt } from '../ground.ts';
import type { Id } from '../names.ts';
import { type Carrier, NO_PLATE } from '../places.ts';
import { type Compass, compassAt, type Offset, offsetOf } from '../plane.ts';
import type { Direction } from '../tiles.ts';
import { compareDates } from '../time/dates.ts';
import type { Life } from '../time/life.ts';
import { groundsIn, largestGround } from './ground.ts';
import { type Held, type Records, thingsById } from './records.ts';

/** A piece of ground as it lies on its body, with all that has to be known to hold something else against it. */
export interface Laid {
  readonly held: Held<Ground>;
  /** The body, the radius of its ground, and the plate that carries the piece. */
  readonly body: Id;
  readonly radius: number;
  readonly plate: Carrier;
  readonly compass: Compass;
  readonly life: Life;
  /** The height of the thing that it belongs to. Without heights of its own it lies there. */
  readonly ofThing: number;
}

/** Every piece of ground that has a middle and a body under it. What lacks one of them is told of elsewhere. */
export function piecesLaid(records: Records): Laid[] {
  const byId = thingsById(records);
  const { under, ballOf } = groundsIn(records);
  return records.parts.flatMap((held) => {
    if (held.value.kind !== 'ground') return [];
    const thing = byId.get(held.value.of);
    const [body, place] = [under(held.value.of), thing?.place];
    const ball = ballOf(body);
    if (!thing || !body || !ball || !place || !('ground' in place)) return [];
    const { ground, plate = NO_PLATE, height: ofThing = 0 } = place;
    return {
      held: held as Held<Ground>,
      body,
      radius: largestGround(ball.phases),
      plate,
      compass: compassAt(ground),
      life: held.value.life ?? thing.life,
      ofThing,
    };
  });
}

/** Where the way from the middle of the ball to a place comes through the sheet of a piece, if it lies on that piece. */
export function within({ held, compass, radius }: Laid, way: Direction): Offset | undefined {
  // The far side of the ball has no place on the sheet.
  if (dot(way, compass.up) <= 0) return undefined;
  const [east, north] = offsetOf(compass, way, radius);
  const reach = held.value.across / 2;
  return east * east + north * north <= reach * reach ? [east, north] : undefined;
}

/** How high a piece lies at a place of its sheet, in metres above the ball. */
export function heightOf({ held, ofThing }: Laid, at: Offset): number {
  return heightShownAt(held.value, ofThing, at);
}

/** Whether two things are there at one date. What ends as the other starts never meets it. */
export function areThereTogether(one: Life, other: Life): boolean {
  const startsBefore = ({ start }: Life, { end }: Life) => !end || compareDates(start.date, end.date) < 0;
  return startsBefore(one, other) && startsBefore(other, one);
}

/** So many metres off, a thing still counts as standing on its ground, and two grounds as lying equally high. */
export const NEAR = 1;

/** A number as a recipe would give it, to a tenth. */
export function inTenths(number: number): number {
  return Math.round(number * 10) / 10 + 0;
}

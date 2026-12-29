import type { Ground } from '../../../contract/ground.ts';
import type { Id } from '../../../contract/names.ts';
import { compassAt, type Offset, offsetOf, pairOf, wayTo } from '../../../contract/plane.ts';
import type { View } from '../../../contract/view.ts';
import type { World } from '../../../contract/world.ts';
import { ballAt } from '../../oracles/ground.ts';
import { heightOf } from '../../oracles/heights.ts';
import { risenAt } from '../../oracles/picture.ts';
import { lineOfSight, spotAsHigh } from '../../oracles/under-middle.ts';

/** Views over a place in the town of the giants, so many metres east and north of its middle. */
export interface OverTown {
  /** How high the land lies there. */
  high(place: Offset): number;
  /** A view that may say how high its place lies. Without that it lies at the level of the ball. */
  told(place: Offset, width: number, height?: number): Partial<View>;
  /** A view that says nothing of a height, and whose line of sight comes to that place as high as it has risen by then. */
  untold(place: Offset, width: number): Partial<View>;
}

const BALL: Id = 'block:giants/ball';

export function overTown(world: World): OverTown {
  const { present, firstView } = world.release;
  const ground = world.parts.find((part) => part.kind === 'ground') as Ground;
  const radius = ballAt(world, BALL, present)?.radius ?? 0;
  const compass = compassAt([0, 0]);
  const high = (place: Offset) => heightOf(ground, 0, place);
  const told = (place: Offset, width: number, height?: number) => {
    const pair = pairOf(wayTo(compass, place, radius));
    const angles = { stars: pair, ground: pair, ...(height !== undefined && { height }) };
    return { chosen: BALL, pin: { follows: 'body' }, angles, width } as const;
  };
  return {
    high,
    told,
    untold(place, width) {
      let aim = place;
      for (let round = 0; round < 4; round += 1) {
        const line = lineOfSight(world, { ...firstView, ...told(aim, width) }, ground);
        const there = offsetOf(compass, spotAsHigh(line, radius, risenAt(width) * high(place)), radius);
        aim = [aim[0] + place[0] - there[0], aim[1] + place[1] - there[1]];
      }
      return told(aim, width);
    },
  };
}

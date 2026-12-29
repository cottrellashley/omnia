import { HOLDERS } from '../../../contract/bridges.ts';
import type { Offset } from '../../../contract/plane.ts';
import type { StretchOfBridge } from '../../../kit/templates/bridge/stretch.ts';
import type { randomWholes } from '../../random.ts';

/* Stretches of bridges, on the steps that a page has, so that they come back as they are. */

type Random = ReturnType<typeof randomWholes>;

/** A stretch of a bridge by chance. Nobody would build it, and a page has to hold it all the same. */
export function someBridge(random: Random): StretchOfBridge {
  const length = (from: number, to: number) => random(from * 32, to * 32) / 32;
  const count = random(3, 30);
  let at: Offset = [length(-200, 200), length(-200, 200)];
  const corners = Array.from({ length: count }, () => {
    at = [at[0] + length(-40, 40), at[1] + length(1, 40)];
    return { at, up: length(-5, 90), ground: length(-9, 40) };
  });
  const first = random(0, 2);
  return {
    corners,
    own: [first, random(first + 1, count)],
    begins: length(0, 2000),
    width: length(1, 60),
    deep: length(1, 12),
    standsOn: random(0, 2) ? 'posts' : 'walls',
    apart: length(5, 60),
    towers: random(0, 2) ? 'frames' : 'gates',
    isRoad: random(0, 2) === 1,
    isLit: random(0, 2) === 1,
    aside: Array.from({ length: random(0, 5) }, () => length(-30, 30)),
    stood: Array.from({ length: random(0, 4) }, () => ({ along: length(0, 2000), top: length(10, 300) })),
    held: Array.from({ length: random(0, 5) }, () => ({
      by: HOLDERS[random(0, HOLDERS.length)] as (typeof HOLDERS)[number],
      from: length(0, 900),
      to: length(900, 2000),
      highs: [length(-30, 300), length(-30, 300), length(-30, 300)],
    })),
    chance: random(0, 256),
  };
}

/** A straight bridge toward the north, 600 m long and level. Its two towers stand 100 m from either end. */
export function levelBridge(own: Partial<StretchOfBridge> = {}): StretchOfBridge {
  const corners = Array.from({ length: 16 }, (_, at) => ({ at: [0, 40 * at] as Offset, up: 40, ground: 0 }));
  return {
    corners,
    own: [0, 15],
    begins: 0,
    width: 24,
    deep: 2,
    standsOn: 'posts',
    apart: 25,
    towers: 'frames',
    isRoad: true,
    isLit: false,
    aside: [-12, 12],
    stood: [
      { along: 100, top: 90 },
      { along: 500, top: 90 },
    ],
    held: [
      { by: 'cables', from: 0, to: 100, highs: [40, 63, 90] },
      { by: 'cables', from: 100, to: 500, highs: [90, 42, 90] },
      { by: 'cables', from: 500, to: 600, highs: [90, 63, 40] },
    ],
    chance: 7,
    ...own,
  };
}

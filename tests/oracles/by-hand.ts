import { expect } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import { worldIn } from '../worlds/worlds.ts';
import { pictureOf } from './picture.ts';
import { middleOf, onGround } from './pin.ts';
import { toNumber } from './precise.ts';
import { dot, subtract } from './vectors.ts';

/*
 * A world whose pictures can be worked out by hand. The star stands 1,000 m from the middle of all, and the planet
 * 100 m to the right of the star. The planet is tipped over by a quarter turn, so that its up points to the right too.
 * Its ground comes in front at a width of 4.5 m, but there is no ball before the second of January. The ground goes
 * round once in four days. A plate carries land from 30 west to 60 east, and goes 10 degrees further round on the ground
 * each day. The village lies on that plate, and the town lies on none.
 *
 * The others show ways in that begin at different widths. The core lies in the very middle of all and leans, with a
 * globe in it. The outer lies further from the near than the near from the middle of all. The rolled lies in the
 * tilted, and the ups of those two and of all point all round the picture. The meteor comes down on the planet at six in
 * the morning of the second of January, and is a stone from then on.
 */
export const HAND = worldIn([
  {
    path: 'by-hand.yaml',
    text: [
      `
release: hand
calendar: { name: gregorian, day zero: 2000-01-01 }
present: 2001-01-01
ruler: { smallest: 1e-3, largest: 1e6 }
account: made up
first view: { chosen: block:hand/star, angles: { stars: [-90, 0] }, width: 100 }
`,
      `
source: block:hand/source
title: Worked by hand
licence: made for a test
credit: Nobody
`,
      thing('all', ''),
      thing('star', 'parent: block:hand/all\nplace: { point: [1000, 0, 0] }'),
      thing(
        'planet',
        'parent: block:hand/star\nplace: { point: [100, 0, 0] }\nframe:\n  lean: { by: 90, toward: 0 }\n  turn: { period: 4 days, zero: 2000-01-02 00:00 }',
      ),
      thing('behind', 'parent: block:hand/star\nplace: { point: [20, 5000, 0] }'),
      thing('town', 'parent: block:hand/planet\nplace: { ground: [40, 20] }', 'start: 2000-01-02 00:00'),
      thing(
        'village',
        'parent: block:hand/planet\nplace: { ground: [10, 15], plate: lid }',
        'start: 2000-01-02 00:00',
      ),
      thing('core', 'parent: block:hand/all\nframe: { lean: { by: 60, toward: 0 } }'),
      thing('globe', 'parent: block:hand/core\nplace: { point: [0, 0, 100] }'),
      thing('near', 'parent: block:hand/all\nplace: { point: [300, 0, 0] }'),
      thing('outer', 'parent: block:hand/near\nplace: { point: [0, 0, 1000] }'),
      thing(
        'tilted',
        'parent: block:hand/all\nplace: { point: [300, 0, 0] }\nframe: { lean: { by: 20, toward: 0 } }',
      ),
      thing(
        'rolled',
        'parent: block:hand/tilted\nplace: { point: [200, 0, 0] }\nframe: { lean: { by: 170, toward: 0 } }',
      ),
      thing(
        'meteor',
        'parent: block:hand/planet\nplace: { point: [0, 0, 50] }\nbecomes: block:hand/stone',
        'start: 1999-01-01 00:00, end: 2000-01-02 06:00',
      ),
      thing('stone', 'parent: block:hand/planet\nplace: { ground: [10, 50] }', 'start: 2000-01-02 06:00'),
      `
descent: block:hand/stone
from: [{ thing: block:hand/meteor }]
evidence: [{ source: block:hand/source, sure: made up }]
`,
      `
part: body
of: block:hand/planet
life: { start: 2000-01-02 00:00 }
phases: [{ radius: 0.1, look: plain, material: rock }]
evidence: [{ source: block:hand/source, sure: made up }]
`,
      `
part: map on a globe
of: block:hand/planet
life: { start: 2000-01-02 00:00 }
detail: 0.01
plates:
  - name: lid
    pole: [0, 90]
    turns: [{ date: 2000-01-02 00:00, by: 0 }, { date: 2000-01-12 00:00, by: 100 }]
layers:
  - name: land
    look: plain
    change: moves
    keys: [{ shapes: [{ plate: lid, outline: [[-30, -40], [60, -40], [60, 60], [-30, 60]] }] }]
evidence: [{ source: block:hand/source, sure: made up }]
`,
      `
part: body
of: block:hand/globe
phases: [{ radius: 0.1, look: plain, material: rock }]
evidence: [{ source: block:hand/source, sure: made up }]
`,
    ].join('---'),
  },
]);

function thing(name: string, rest: string, life = 'start: 1999-01-01 00:00'): string {
  return `
thing: block:hand/${name}
names: [{ name: ${name}, language: en }]
life: { ${life} }
${rest}
rank: 1
evidence: [{ source: block:hand/source, sure: made up }]
`;
}

/** The eye looks along y, with x to the right and z at the top. The planet has the same pair, and x at the top. */
export const ALONG_Y: Pair = [-90, 0];
/** Midnight on 2 January. The ground of the planet then lies along its axes. */
export const DAY = { day: 1, nanoseconds: 0 };
export const midnight = (day: number) => ({ day, nanoseconds: 0 });
export const noon = (day: number) => ({ day, nanoseconds: 43_200_000_000_000 });

/** The eye of a view stands straight over a place on the ground of the planet. */
export function expectOver(view: View, ground: Pair): void {
  const picture = pictureOf(HAND, view);
  const above = subtract(
    onGround(HAND, 'block:hand/planet', { ground }, view.date),
    middleOf(HAND, 'block:hand/planet', view.date),
  );
  // The planet has a radius of 0.1 m.
  expect(picture.eye.map((axis) => toNumber(dot(above, axis)))).toEqual(near([0, 0, 0.1]));
}

/** The same thing, with every number in it only as near as ordinary numbers come. */
export function near(thing: unknown): unknown {
  if (typeof thing === 'number') return expect.closeTo(thing, 10);
  if (Array.isArray(thing)) return thing.map(near);
  if (typeof thing !== 'object' || thing === null) return thing;
  return Object.fromEntries(Object.entries(thing).map(([field, held]) => [field, near(held)]));
}

export function viewOf(
  name: string,
  width: number,
  angles: View['angles'] = { stars: ALONG_Y },
  rest: Partial<View> = {},
): View {
  return {
    release: 'made up',
    chosen: `block:hand/${name}`,
    pin: { follows: 'body' },
    angles,
    width,
    date: DAY,
    pace: STILL,
    layers: [],
    marks: [],
    ...rest,
  };
}

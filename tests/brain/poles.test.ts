import { expect, test } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import type { View } from '../../contract/view.ts';
import { type Stand, standOf } from '../../engine/brain/stand.ts';
import { pictureOf } from '../oracles/picture.ts';
import { toNumber } from '../oracles/precise.ts';
import { worldIn } from '../worlds/worlds.ts';
import { blockOf, knownIn } from './known.ts';

/*
 * An eye close by a pole of something that stands upside down in what lies round it. The two ups point exactly opposite
 * ways in any picture, so both ways round from the one to the other are as long. Close by the pole both ups are short in
 * the picture, and more and more of that angle is rounded off.
 */

const thing = (name: string, rest: string) => `
thing: block:poles/${name}
names: [{ name: ${name}, language: en }]
life: { start: 1999-01-01 00:00 }
${rest}
rank: 1
evidence: [{ source: block:poles/source, sure: made up }]
`;

const WORLD = worldIn([
  {
    path: 'poles.yaml',
    text: [
      `
release: poles
calendar: { name: gregorian, day zero: 2000-01-01 }
present: 2001-01-01
ruler: { smallest: 1e-3, largest: 1e6 }
account: made up
first view: { chosen: block:poles/all, angles: { stars: [0, 0] }, width: 100 }
`,
      `
source: block:poles/source
title: Worked by hand
licence: made for a test
credit: Nobody
`,
      thing('all', 'frame: { lean: { by: 41, toward: 17 } }'),
      thing(
        'upside-down',
        'parent: block:poles/all\nplace: { point: [100, 0, 0] }\nframe: { lean: { by: 180, toward: 33 } }',
      ),
      thing(
        'upright',
        'parent: block:poles/upside-down\nplace: { point: [0, 100, 0] }\nframe: { lean: { by: 180, toward: -71 } }',
      ),
    ].join('---'),
  },
]);

test('by a pole of something upside down, the picture turns the way round that it turns anywhere else', () => {
  const known = knownIn(blockOf(WORLD));
  let count = 0;
  for (const chosen of ['block:poles/upside-down', 'block:poles/upright']) {
    for (let digits = 0; digits <= 10; digits += 1) {
      for (let longitude = -179; longitude < 180; longitude += 7) {
        for (const latitude of [90 - 10 ** -digits, 10 ** -digits - 90]) {
          const stars: Pair = [longitude, latitude];
          const view: View = { ...WORLD.release.firstView, chosen, angles: { stars }, width: 150 };
          const { eye } = standOf(known, view) as Stand;
          const exact = pictureOf(WORLD, view).eye.flatMap((axis) => axis.map(toNumber));
          const off = Math.hypot(...eye.flat().map((share, at) => share - (exact[at] ?? 9)));
          // The last of some 16 digits is rounded off, and that counts for more the shorter the ups are in the picture.
          const seen = Math.cos((latitude * Math.PI) / 180);
          expect(off, JSON.stringify(view)).toBeLessThan(1e-9 + 1e-15 / seen);
          count += 1;
        }
      }
    }
  }
  expect(count).toBeGreaterThan(2000);
});

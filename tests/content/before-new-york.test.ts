import { expect, test } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import type { Offset } from '../../contract/plane.ts';
import { inOne } from '../oracles/time.ts';
import { randomWholes } from '../random.ts';
import { coverAt, groundOf, isIn, lasts, placeOn, thingOf } from './covers.ts';
import { dateOf } from './sky.ts';

/*
 * The land where New York was built later, held against what is known of it: how high the sea stood, and what grew there.
 */

const LAND = 'block:new-york/before-the-town';

const thing = thingOf(LAND);
const ground = groundOf(LAND);

type Told = 'water' | 'dry';

/* The floor of the harbour is known, and so is how high the sea stood off New York. */
const PLACES: readonly (readonly [string, Pair, Readonly<Record<string, Told>>])[] = [
  ['the middle of the Hudson', [-74.0165, 40.752], { '-11000': 'water', '-3000': 'water', '1600': 'water' }],
  ['the river in the Narrows', [-74.046, 40.606], { '-11000': 'water', '-3000': 'water', '1600': 'water' }],
  [
    'the bay before the Statue of Liberty',
    [-74.05, 40.683],
    { '-7500': 'dry', '-3000': 'dry', '1600': 'water' },
  ],
  ['Newark Bay', [-74.128, 40.67], { '-7500': 'dry', '-3000': 'dry', '1600': 'water' }],
  ['Flushing Bay', [-73.855, 40.775], { '-7500': 'dry', '-3000': 'dry', '1600': 'water' }],
  ['Jamaica Bay', [-73.83, 40.612], { '-7500': 'dry', '-1000': 'dry', '1600': 'water' }],
  // The same point as on the pictures in new-york-from-above.test.ts.
  ['the site of Battery Park City', [-74.0168, 40.712], { '1609': 'water' }],
  ['the Collect Pond', [-74.0015, 40.7153], { '1600': 'water' }],
  ['the hill of Central Park', [-73.968, 40.779], { '-11000': 'dry', '-3000': 'dry', '1600': 'dry' }],
];

test.each(PLACES)('%s is wet and dry when it was', (_, at, told) => {
  const here = placeOn(LAND, at);
  const found = Object.keys(told).map((year) => [
    year,
    coverAt(ground, here, dateOf(`${year}-07-01`)) === 'water' ? 'water' : 'dry',
  ]);
  expect(Object.fromEntries(found)).toEqual(told);
});

const YEARS = [-11000, -9000, -7500, -5500, -4500, -2300, -1000, 300, 800, 1200, 1600];

test('no tree stands in the water or in a marsh', () => {
  const metres = randomWholes(7n);
  let many = 0;
  let wet = 0;
  for (const year of YEARS) {
    const date = dateOf(`${year}-07-01`);
    const woods = ground.crowds.flatMap(({ groups }) => groups.filter(({ life }) => lasts(life, date)));
    for (let turn = 0; turn < 150; turn += 1) {
      const at: Offset = [metres(-6000, 6000), metres(-6000, 6000)];
      if (!woods.some((wood) => 'within' in wood && isIn(wood.within, at))) continue;
      many += 1;
      if (['water', 'marshes'].includes(coverAt(ground, at, date) ?? '')) wet += 1;
    }
  }
  expect(many).toBeGreaterThan(300);
  // The lines round a wood and round the water are drawn with fewer corners than the shore has.
  expect(wet / many).toBeLessThan(0.02);
});

test('spruce grows after the ice, then pine with birch and oak, and then oak and chestnut', () => {
  const shareOf = (name: string, year: number): number => {
    const crowd = ground.crowds.find((crowd) => crowd.name === name);
    const now = inOne(dateOf(`${year}-07-02`));
    const isThere = crowd?.groups.some(({ life }) => lasts(life, dateOf(`${year}-07-02`)));
    const keys = crowd?.there ?? [];
    const before = keys.findLast(({ date }) => !date || inOne(date.date) <= now) ?? keys[0];
    return isThere ? (before?.share ?? 1) : 0;
  };
  const names = ['spruce', 'pine', 'oak and chestnut'];
  expect(names.map((name) => shareOf(name, -10500))).toEqual([1, 0, 0]);
  expect(names.map((name) => shareOf(name, -9000))).toEqual([0, 1, 0]);
  for (const year of [-7000, -3000, 1600])
    expect(names.map((name) => shareOf(name, year))).toEqual([0, 0, 1]);
});

test('the land lasts until the town is founded', () => {
  expect(thing.life.end?.date).toEqual(dateOf('1624-07-02 12:00'));
});

import { expect, test } from 'vitest';
import { directionOf } from '../../contract/directions.ts';
import type { Ground } from '../../contract/ground.ts';
import type { Pair, Place } from '../../contract/places.ts';
import { compassAt, type Offset, offsetOf } from '../../contract/plane.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Life } from '../../contract/time/life.ts';
import { inOne } from '../oracles/time.ts';
import { randomWholes } from '../random.ts';
import { cosmos, dateOf } from './sky.ts';

/*
 * The land where New York was built later, held against what is known of it: how high the sea stood, and what grew there.
 */

const LAND = 'block:new-york/before-the-town';
const RADIUS = 6.371e6;

const thing = cosmos.things.find(({ id }) => id === LAND);
const place = thing?.place as Extract<Place, { readonly ground: unknown }>;
const ground = cosmos.parts.find(
  (part): part is Ground => part.kind === 'ground' && part.of === LAND,
) as Ground;

function lasts(life: Life | undefined, date: ExactDate): boolean {
  if (!life) return true;
  return inOne(life.start.date) <= inOne(date) && (!life.end || inOne(date) < inOne(life.end.date));
}

function isIn(outline: readonly Offset[], [east, north]: Offset): boolean {
  return outline.reduce((isInside, [x, y], at) => {
    const [toX, toY] = outline[(at + 1) % outline.length] as Offset;
    const crosses = y > north !== toY > north && east < x + ((north - y) / (toY - y)) * (toX - x);
    return crosses ? !isInside : isInside;
  }, false);
}

/** What lies on top at a place on a date, by the name of its layer. */
function coverAt(at: Offset, date: ExactDate): string | undefined {
  return ground.layers.findLast((layer) => {
    return layer.shapes.some(
      (shape) => 'outline' in shape && lasts(shape.life, date) && isIn(shape.outline, at),
    );
  })?.name;
}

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
  ['the Collect Pond', [-74.0015, 40.7153], { '1600': 'water' }],
  ['the hill of Central Park', [-73.968, 40.779], { '-11000': 'dry', '-3000': 'dry', '1600': 'dry' }],
];

test.each(PLACES)('%s is wet and dry when it was', (_, at, told) => {
  const here = offsetOf(compassAt(place.ground), directionOf(at), RADIUS);
  const found = Object.keys(told).map((year) => [
    year,
    coverAt(here, dateOf(`${year}-07-01`)) === 'water' ? 'water' : 'dry',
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
      if (['water', 'marshes'].includes(coverAt(at, date) ?? '')) wet += 1;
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
  expect(thing?.life.end?.date).toEqual(dateOf('1624-07-02 12:00'));
});

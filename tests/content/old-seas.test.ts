import { expect, test } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import { toDirection } from '../oracles/distances.ts';
import { carried } from '../oracles/plates.ts';
import { inDegrees, side } from '../oracles/sides.ts';
import { covers, EARTH, layersOn } from './covered.ts';
import { cosmos, dateOf } from './sky.ts';

/*
 * The seas that have lain over the lands, held against what geologists tell of places that anybody can find on a map of
 * today. Each place goes along with the piece of crust that carries it.
 */

type Told = 'sea' | 'land';

/** What lies at a place of today on a date in millions of years before now, where the map is drawn from old heights. */
function there(place: Pair, plate: string, ago: number): Told {
  const date = dateOf(`${-ago * 1_000_000}`);
  const then = toDirection(inDegrees(carried(cosmos, EARTH, side(place), plate, date)));
  const isOver = covers(
    layersOn(date, (_, { name }) => name === 'new seas over the lands'),
    then,
    date,
  );
  return isOver ? 'sea' : 'land';
}

const PLACES: readonly (readonly [string, Pair, string, Readonly<Record<number, Told>>])[] = [
  // Limestone, then beds of salt, and then the chalk under the wheat. Between the salt and the chalk nothing was laid down.
  ['Kansas', [-100, 38.8], 'great plains', { 450: 'sea', 270: 'sea', 200: 'land', 90: 'sea', 30: 'land' }],
  // A sea came up from the Gulf of Guinea and down from the Tethys, and the two met in the Sahara of today.
  ['the north of Niger', [11, 18], 'africa', { 200: 'land', 80: 'sea', 30: 'land' }],
  // The white rocks in the desert west of the Nile are chalk.
  ['the north of Egypt', [28, 29.5], 'africa', { 90: 'sea', 70: 'sea', 30: 'land' }],
  // The white stone that old Moscow was built of was laid down in a warm and shallow sea.
  ['Moscow', [38, 55.5], 'baltica', { 310: 'sea', 200: 'land', 10: 'land' }],
  // Long before it was a desert, a sea reached right across it.
  ['the middle of Australia', [135, -26], 'australia', { 490: 'sea', 250: 'land', 30: 'land' }],
  // The city stands on old reefs.
  ['Chicago', [-88, 41.5], 'north america', { 450: 'sea', 430: 'sea', 150: 'land', 50: 'land' }],
  // It is old rock, and none of these seas has come over it.
  ['the east of Canada', [-72, 53], 'north america', { 200: 'land', 100: 'land', 20: 'land' }],
];

test.each(PLACES)(
  '%s lies under the sea when its rocks say so, and dry when they say that',
  (_, place, plate, told) => {
    const found = Object.fromEntries(Object.keys(told).map((ago) => [ago, there(place, plate, Number(ago))]));
    expect(found).toEqual(told);
  },
);

test('no old sea lies over the lands in the ice ages, whose coasts have a map of their own', () => {
  const date = dateOf('-3000000');
  expect(layersOn(date, (_, { name }) => name === 'new seas over the lands')).toEqual([]);
});

import { describe, expect, test } from 'vitest';
import type { MapLayer } from '../../contract/parts.ts';
import type { Pair } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { randomWholes } from '../random.ts';
import { materialsOf, tinyWorld, WORLDS, worldIn } from '../worlds/worlds.ts';
import { midnight, near, noon } from './by-hand.ts';
import { between, layersOver, outlinesAt } from './layers.ts';
import { side } from './sides.ts';
import { dateIn, inOne } from './time.ts';

/*
 * A ball with a raft that goes 10 degrees eastward each day for ten days, from 1 to 11 January 2000. The ice on it
 * grows eastward in the first four of them, and the same ice further south, on no plate, does not. The camp stands on the
 * raft from 3 to 7 January. The cloud lies on no plate, and has another shape from the third.
 */
const HAND = worldIn([
  {
    path: 'by-hand.yaml',
    text: `
release: hand
calendar: { name: gregorian, day zero: 2000-01-01 }
present: 2001-01-01
ruler: { smallest: 1, largest: 1e6 }
account: made up
first view: { chosen: block:hand/ball, angles: { stars: [0, 0] }, width: 100, date: 2000-01-20 }
---
source: block:hand/source
title: Worked by hand
licence: made for a test
credit: Nobody
---
thing: block:hand/ball
names: [{ name: ball, language: en }]
life: { start: 2000-01-01 00:00, end: 2000-02-01 00:00 }
rank: 1
evidence: [{ source: block:hand/source, sure: made up }]
---
part: body
of: block:hand/ball
phases: [{ radius: 10, look: plain, material: rock }]
evidence: [{ source: block:hand/source, sure: made up }]
---
part: map on a globe
of: block:hand/ball
detail: 1
plates:
  - { name: raft, pole: [0, 90], turns: [{ date: 2000-01-01 00:00, by: 0 }, { date: 2000-01-11 00:00, by: 100 }] }
layers:
  - name: ice
    look: ice
    change: grows
    keys:
      - shapes:
          - { plate: raft, outline: [[0, 0], [20, 0], [20, 10], [0, 10]] }
          - { plate: none, outline: [[0, -20], [20, -20], [20, -10], [0, -10]] }
      - date: 2000-01-05 00:00
        shapes:
          - { plate: raft, outline: [[0, 0], [40, 0], [40, 10], [0, 10]] }
          - { plate: none, outline: [[0, -20], [20, -20], [20, -10], [0, -10]] }
  - name: camp
    look: camp
    change: jumps
    keys:
      - { date: 2000-01-03 00:00, shapes: [{ plate: raft, outline: [[0, 0], [10, 0], [10, 10], [0, 10]] }] }
      - { date: 2000-01-07 00:00, shapes: [] }
evidence: [{ source: block:hand/source, sure: made up }]
---
part: map on a globe
name: weather
of: block:hand/ball
life: { start: 2000-01-02 00:00, end: 2000-01-09 00:00 }
detail: 1
layers:
  - name: cloud
    look: cloud
    change: jumps
    keys:
      - shapes: [{ plate: none, outline: [[40, 0], [60, 0], [60, 10], [40, 10]] }]
      - { date: 2000-01-03 00:00, shapes: [{ plate: none, outline: [[40, 0], [50, 0], [50, 10], [40, 10]] }] }
evidence: [{ source: block:hand/source, sure: made up }]
`,
  },
  materialsOf('block:hand/source', 'rock'),
]);
const layersIn = ({ parts }: typeof HAND) => {
  return parts.flatMap((part) => (part.kind === 'map on a globe' ? part.layers : []));
};
const layerIn = (name: string) => layersIn(HAND).find((layer) => layer.name === name) as MapLayer;

test('in a layer that grows, each point goes the shortest way to its place in the next key', () => {
  const at = (day: number) => {
    return outlinesAt(layerIn('ice'), midnight(0), midnight(day)).map(({ outline }) => outline);
  };
  const still = [
    [0, -20],
    [20, -20],
    [20, -10],
    [0, -10],
  ];
  const until = (east: number, north = 10) => [
    [0, 0],
    [east, 0],
    [east, north],
    [0, 10],
  ];
  // Half of the way from one place to another at the same latitude lies nearer to the pole than the two.
  const over = (Math.atan(Math.tan(Math.PI / 18) / Math.cos(Math.PI / 18)) * 180) / Math.PI;
  expect(over).toBeGreaterThan(10.15);
  // Its first key has no date, so it sets out from the start of the map, and there was nothing before.
  expect(at(-1)).toEqual([]);
  expect(at(0)).toEqual(near([until(20), still]));
  expect(at(2)).toEqual(near([until(30, over), still]));
  expect(at(4)).toEqual(near([until(40), still]));
  expect(at(300)).toEqual(near([until(40), still]));
});

test('in a layer that jumps, every outline keeps still until the next key', () => {
  const at = (date: ExactDate) => outlinesAt(layerIn('cloud'), midnight(1), date)[0]?.outline[1];
  const east = [midnight(0), midnight(1), noon(1), midnight(2), midnight(7)].map(at);
  expect(east).toEqual([undefined, [60, 0], [60, 0], [50, 0], [50, 0]]);
});

test.for<[place: Pair, day: number, layers: string, why: string]>([
  [[5, 5], -1, '', 'nothing is there yet'],
  [[5, 5], 0, 'ice', 'the camp comes later'],
  [[45, 5], 0, '', 'the ice does not reach so far'],
  [[45, 5], 2, 'ice cloud', 'the raft has gone 20 degrees, and the ice has grown by 10'],
  [[55, 5], 1, 'cloud', 'the cloud has its first shape'],
  [[55, 5], 2, '', 'the cloud has its second'],
  [[25, 5], 1, 'ice', 'the camp is not there yet'],
  [[25, 5], 2, 'ice camp', 'the raft has carried the camp there'],
  [[5, 5], 2, '', 'the raft has gone away'],
  [[45, 5], 4, 'ice camp cloud', 'the two maps lie one over the other'],
  [[65, 5], 6, 'ice', 'the camp is gone'],
  [[45, 5], 8, '', 'the raft and the weather are gone'],
  [[10, -15], 0, 'ice', 'no plate carries this ice'],
  [[10, -15], 30, 'ice', 'and so it stays'],
  [[10, -15], 31, '', 'until the ball itself is gone'],
])('at %j on day %i lies: %s, because %s', ([place, day, layers]) => {
  const over = layersOver(HAND, 'block:hand/ball', side(place), midnight(day));
  expect(over.map(({ layer }) => layer.name).join(' ')).toBe(layers);
});

test('a place on its way goes at one speed, and neither aside nor back', () => {
  const random = randomWholes(49n);
  const place = (): Pair => [random(-180_000, 180_000) / 1000, random(-90_000, 90_001) / 1000];
  for (let round = 0; round < 500; round += 1) {
    const [from, to, share] = [place(), place(), random(0, 1001) / 1000];
    const [on, whole] = [between(from, to, share), angleBetween(from, to)];
    expect(angleBetween(from, on)).toBeCloseTo(share * whole, 6);
    expect(angleBetween(on, to)).toBeCloseTo((1 - share) * whole, 6);
  }
});

describe.for(WORLDS)('tiny world %s', (name) => {
  const { parts } = tinyWorld(name);

  test('ice and dust grow without a jump, on a plate and on none', () => {
    const random = randomWholes(50n);
    const carriers = new Set<string>();
    for (const part of parts) {
      if (part.kind !== 'map on a globe') continue;
      for (const layer of part.layers.filter(({ change }) => change === 'grows')) {
        for (const [at, { date, shapes }] of layer.keys.entries()) {
          const next = layer.keys[at + 1];
          if (!date || !next?.date) continue;
          const [first, last] = [inOne(date.date), inOne(next.date.date)];
          const start = part.life?.start.date ?? date.date;
          const outlines = (time: bigint) => outlinesAt(layer, start, dateIn(time));
          expect(outlines(first)).toEqual(near(shapes));
          expect(outlines(last - 1n)).toEqual(near(next.shapes));
          const between = first + ((last - first) * BigInt(random(1, 1000))) / 1000n;
          expect(outlines(between)).not.toEqual(near(shapes));
          for (const { plate = '' } of outlines(between)) carriers.add(plate);
        }
      }
    }
    expect(carriers).toEqual(new Set(name === 'one' ? ['none'] : ['none', 'крыша']));
  });
});

/** How far two places lie from each other, in degrees round the middle of the globe. */
function angleBetween(...places: readonly [Pair, Pair]): number {
  const [one, other] = places.map(([longitude, latitude]) => {
    const [east, north] = [(longitude * Math.PI) / 180, (latitude * Math.PI) / 180];
    return [Math.cos(north) * Math.cos(east), Math.cos(north) * Math.sin(east), Math.sin(north)];
  }) as [number[], number[]];
  // Half of the straight line between the two is the sine of half of the angle.
  const line = Math.hypot(...one.map((along, axis) => along - (other[axis] ?? 0)));
  return (2 * Math.asin(Math.min(1, line / 2)) * 180) / Math.PI;
}

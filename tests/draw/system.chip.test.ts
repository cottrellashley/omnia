import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { LINE_ENDS, type Plan, SIGN, type Spot } from '../../engine/plan/plan.ts';
import type { OpenPage, PinnedBrowser } from '../../tools/browser/browser.ts';
import { randomWholes } from '../random.ts';
import { ballAt, ballWith, lampAt, markAt, onOrbit, orbitOf, planByHand, SIDE } from './by-hand.ts';
import { startBrowser } from './kept.ts';

/*
 * What is thin in space, drawn on the software chip from plans that are written by hand: the lines of orbits, the marks,
 * and the glare of lamps.
 */

const REPOSITORY = resolve(import.meta.dirname, '../..');
/** How long the software chip may take to build all that draws, on a busy machine, in milliseconds. */
const PATIENCE = 60_000;

let browser: PinnedBrowser;
beforeAll(async () => {
  browser = await startBrowser(REPOSITORY);
}, PATIENCE);
afterAll(() => browser?.close());

let opened: Promise<OpenPage> | undefined;
async function openPage(): Promise<OpenPage> {
  const open = await browser.open('tests/draw/page/index.html', { width: SIDE, height: SIDE });
  await open.page.waitForFunction(() => 'drawing' in globalThis);
  return open;
}

/** Tells how bright a place is on the screen, from 0 to 255. Places are counted to the right and up, in widths. */
type Bright = (place: Place) => number;
type Place = readonly [right: number, up: number];

async function drawn(plan: Plan, perspective = 0): Promise<Bright> {
  opened ??= openPage();
  const { page, faults } = await opened;
  const eye = { frame: 'stars', from: [0, 0], turned: 0, tilt: 0, perspective } as const;
  await page.evaluate((plan) => globalThis.drawing.draw(plan), { ...plan, eye });
  const { data } = PNG.sync.read(await page.screenshot());
  expect(faults).toEqual([]);
  return ([right, up]) => {
    const [x, y] = [Math.floor((right + 0.5) * SIDE), Math.floor((0.5 - up) * SIDE)];
    const first = 4 * (y * SIDE + x);
    return Math.max(...data.subarray(first, first + 3));
  };
}

/** Where a place in space lands in the picture. */
function lands([right, up, toward]: Spot, perspective = 0): Place {
  const away = 1 - perspective * toward;
  return [right / away, up / away];
}

const PIXEL = 1 / SIDE;

/** The brightest of the pixels that touch a place. */
function round(bright: Bright, [right, up]: Place): number {
  const steps = [-0.5, 0.5].flatMap((x) => [-0.5, 0.5].map((y) => [x * PIXEL, y * PIXEL] as const));
  return Math.max(...steps.map(([x, y]) => bright([right + x, up + y])));
}

function apart([right, up]: Place, [otherRight, otherUp]: Place): number {
  return Math.hypot(right - otherRight, up - otherUp);
}

describe('what is thin in space', { timeout: PATIENCE }, () => {
  const wholes = randomWholes(1301n);
  const lot = (from: number, to: number) => from + ((to - from) * wholes(0, 1000)) / 1000;

  test.for([0, 0.5])(
    'the line of an orbit runs where its thing was, with a perspective of %d',
    async (sees) => {
      for (let time = 0; time < 6; time += 1) {
        const out: Spot = [lot(0.12, 0.35), lot(-0.2, 0.2), lot(-0.2, 0.2)];
        const along: Spot = [lot(-0.1, 0.1), lot(0.12, 0.3), lot(-0.2, 0.2)];
        const orbit = orbitOf('it', out, [out, along]);
        const bright = await drawn(planByHand({ orbits: [orbit] }), sees);
        const line = Array.from({ length: 960 }, (_, at) => {
          const ago = (at + 0.5) / 960;
          return { ago, place: lands(onOrbit(orbit, ago), sees) };
        });
        const seen = line.filter(({ place }, at) => {
          return at % 20 === 0 && Math.max(Math.abs(place[0]), Math.abs(place[1])) < 0.48;
        });
        expect(seen.length).toBeGreaterThan(20);
        for (const { ago, place } of seen) {
          expect(round(bright, place)).toBeGreaterThan(ago < 0.5 ? 60 : 25);
          // Beside the line there is nothing, but where another part of it runs.
          const beside = [
            place[0] * (1 - (6 * PIXEL) / Math.hypot(...place)),
            place[1] * (1 - (6 * PIXEL) / Math.hypot(...place)),
          ] as const;
          if (line.every((other) => apart(other.place, beside) > 3 * PIXEL)) {
            expect(round(bright, beside)).toBe(0);
          }
        }
        // It is the trail of the thing: brightest where that is, and always fainter the longer ago it was there.
        const trail = seen.map(({ place }) => round(bright, place));
        expect(trail[0]).toBeGreaterThan(1.5 * (trail.at(-1) ?? 255));
      }
    },
  );

  test('the line of an orbit ends close beside the eye, and nothing of it shows from behind the eye', async () => {
    const sees = 0.8;
    // The thing went from behind the eye, close under it, to where it is now. Its circle is 15 widths in radius.
    const [aside, deep] = [15 * Math.cos(0.2), 15 * Math.sin(0.2)];
    const orbit = orbitOf(
      'it',
      [aside - 15, -0.01, 1 / sees - deep],
      [
        [aside, 0, -deep],
        [-deep, 0, -aside],
      ],
    );
    const bright = await drawn(planByHand({ orbits: [orbit] }), sees);
    const count = { shown: 0, ended: 0, behind: 0 };
    for (let ago = 0.002; ago < 0.06; ago += 0.00005) {
      const at = onOrbit(orbit, ago);
      const away = 1 - sees * at[2];
      const place = lands(at, sees);
      if (Math.max(Math.abs(place[0]), Math.abs(place[1])) > 0.48) continue;
      if (away > 2 * LINE_ENDS) {
        expect(round(bright, place)).toBeGreaterThan(20);
        count.shown += 1;
      } else if (away < LINE_ENDS) {
        expect(round(bright, place)).toBe(0);
        count[away < 0 ? 'behind' : 'ended'] += 1;
      }
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(5);
  });

  test('a mark is a point in a ring that keeps its size, and the line of its orbit stays out of the ring', async () => {
    const out: Spot = [0.3, 0, 0];
    const orbit = orbitOf('it', [0.3, 0, 0], [out, [0, 0.2, 0]]);
    // In so small a picture the ring is one pixel wide, and as soft on either side as every line.
    const ring = SIGN - PIXEL;
    for (const [toward, sees] of [
      [0, 0],
      [-0.8, 0.5],
    ] as const) {
      const at: Spot = [0.1, -0.15, toward];
      const [right, up] = lands(at, sees);
      const things = [markAt('it', [0.3, 0, 0]), markAt('other', at)];
      const bright = await drawn(planByHand({ things, orbits: [orbit] }), sees);
      expect(round(bright, [right, up])).toBeGreaterThan(200);
      for (let turn = 0; turn < 12; turn += 1) {
        const way = [Math.cos((turn * Math.PI) / 6), Math.sin((turn * Math.PI) / 6)] as const;
        const beside = (far: number): Place => [right + far * way[0], up + far * way[1]];
        expect(round(bright, beside(ring))).toBeGreaterThan(80);
        expect(round(bright, beside(0.6 * ring))).toBeLessThan(8);
        // The plan says how far a sign reaches, and what lies further out of the picture than that is left out of it.
        expect(bright(beside(SIGN + PIXEL))).toBeLessThan(2);
      }
      // The line comes from below, as far as the ring and no further.
      expect(round(bright, lands(onOrbit(orbit, 0.02), sees))).toBeGreaterThan(60);
      expect(round(bright, lands(onOrbit(orbit, 0.007), sees))).toBeLessThan(8);
    }
  });

  test('the mark of something as far away as a galaxy keeps the whole of its ring', async () => {
    const sees = 0.8;
    const ring = SIGN - PIXEL;
    // From close beside a planet, another galaxy lies this many widths of the picture away.
    for (const far of [1e6, 3e14, 1e18]) {
      const away = 1 + sees * far;
      const [right, up]: Place = [0.21, -0.17];
      const bright = await drawn(
        planByHand({ things: [markAt('it', [right * away, up * away, -far])] }),
        sees,
      );
      expect(round(bright, [right, up]), `the point, ${far} widths away`).toBeGreaterThan(200);
      for (let turn = 0; turn < 12; turn += 1) {
        const way = [Math.cos((turn * Math.PI) / 6), Math.sin((turn * Math.PI) / 6)] as const;
        const beside = (out: number): Place => [right + out * way[0], up + out * way[1]];
        expect(round(bright, beside(ring)), `the ring, ${far} widths away`).toBeGreaterThan(80);
        expect(round(bright, beside(0.6 * ring))).toBeLessThan(8);
        expect(bright(beside(SIGN + PIXEL))).toBeLessThan(2);
      }
    }
  });

  test('a ball hides the lines and the marks behind it, and none before it', async () => {
    // A circle seen from its side: half of it lies behind the ball, and half before it.
    const orbit = orbitOf(
      'it',
      [0.4, 0.02, 0],
      [
        [0.4, 0, 0],
        [0, 0.02, 0.4],
      ],
    );
    const things = [
      ballAt('ball', [0, 0, 0], 0.2),
      markAt('behind', [0, 0.1, -0.3]),
      markAt('before', [0, -0.1, 0.3]),
    ];
    // No lamp shines on it, so it is dark.
    const [with_, without] = [
      await drawn(planByHand({ things, orbits: [orbit] })),
      await drawn(planByHand({ things: things.slice(0, 1) })),
    ];
    for (let ago = 0.05; ago < 1; ago += 0.02) {
      const place = onOrbit(orbit, ago);
      if (Math.abs(place[0]) > 0.18) continue;
      const adds = round(with_, lands(place)) - round(without, lands(place));
      if (place[2] > 0) expect(adds).toBeGreaterThan(20);
      else expect(adds).toBe(0);
    }
    expect(with_([0, 0.1 + SIGN])).toBe(without([0, 0.1 + SIGN]));
    expect(round(with_, [0, -0.1 + SIGN])).toBeGreaterThan(round(without, [0, -0.1 + SIGN]) + 20);
  });

  test('the ring of a place on the ground is whole over the house before it, and goes behind a moon', async () => {
    const at: Spot = [0.05, 0.02, -0.15];
    const ring = SIGN - PIXEL;
    const house = ballAt('house', [0, 0, 0], 0.2);
    const moon = ballAt('moon', [0, 0, 3], 0.2);
    /** How much light the ring adds, all the way round. */
    const ringOver = async (over: number, before = house) => {
      const [with_, without] = [
        await drawn(planByHand({ things: [before, markAt('place', at, { over })] })),
        await drawn(planByHand({ things: [before] })),
      ];
      return Array.from({ length: 12 }, (_, turn) => {
        const way = (turn * Math.PI) / 6;
        const place = [at[0] + ring * Math.cos(way), at[1] + ring * Math.sin(way)] as const;
        return round(with_, place) - round(without, place);
      });
    };
    // Close to a ground a mark may lie so far over it that the picture tells no such depth.
    for (const over of [0.5, 400]) expect(Math.min(...(await ringOver(over))), `${over}`).toBeGreaterThan(60);
    expect(await ringOver(0)).toEqual(Array(12).fill(0));
    expect(await ringOver(0.5, moon)).toEqual(Array(12).fill(0));
  });

  test('the glare of a lamp goes as much as something hides the lamp', async () => {
    const lamp = lampAt('lamp', [0, 0, -5], 0.05);
    // A body that has gone so far over the lamp from the right.
    const glareWith = async (over: number) => {
      const things = [ballAt('lamp', lamp.at, lamp.radius), ballAt('moon', [0.35 - over, 0, 0], 0.3)];
      const bright = await drawn(planByHand({ things, lamps: [lamp] }));
      return bright([-0.09, 0.02]);
    };
    const all = await Promise.all([await glareWith(0), await glareWith(0.05), await glareWith(0.1)]);
    const [open = 0, half = 0, none = 0] = all;
    expect(open).toBeGreaterThan(70);
    expect(half).toBeGreaterThan(20);
    expect(half).toBeLessThan(open - 15);
    expect(none).toBeLessThan(3);
    // A lamp behind the eye has none in the picture either.
    const behind = await drawn(planByHand({ lamps: [lampAt('lamp', [0, 0, 5], 0.05)] }), 0.5);
    expect(behind([0.01, 0])).toBe(0);
  });

  test('the glare of a flat lamp begins right at its edge, along its poles and across', async () => {
    const [radius, flat] = [0.2, 0.35];
    // Its poles lie up and down in the picture.
    const axes = [
      [1, 0, 0],
      [0, 0, -1],
      [0, 1, 0],
    ] as const;
    for (const [at, perspective] of [
      [[0, 0, 0], 0],
      [[0.1, -0.05, -0.5], 0.8],
    ] as const) {
      const star = ballWith(ballAt('lamp', at, radius), { axes, flat });
      const bright = await drawn(
        planByHand({ things: [star], lamps: [lampAt('lamp', at, radius)] }),
        perspective,
      );
      const [right, up] = lands(at, perspective);
      const wide = radius / (1 - perspective * at[2]);
      for (let turn = 0; turn < 360; turn += 30) {
        const [cos, sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
        const edge = wide / Math.hypot(cos, sin / (1 - flat));
        const [inside, outside, further] = [0.9, 1.06, 1.4].map((far) => {
          return bright([right + far * edge * cos, up + far * edge * sin]);
        }) as [number, number, number];
        const words = `${turn} degrees round, with a perspective of ${perspective}`;
        expect(outside, words).toBeGreaterThan(further);
        expect(outside, words).toBeGreaterThan(1.5 * inside);
      }
    }
  });

  test('lines are as sharp where the light below them is worked in fewer pixels', async () => {
    const orbit = orbitOf(
      'it',
      [0.3, 0, 0],
      [
        [0.3, 0, 0],
        [0, 0.3, 0],
      ],
    );
    const shows = { things: [markAt('it', [0.3, 0, 0])], orbits: [orbit] };
    const [full, less] = [await drawn(planByHand(shows)), await drawn(planByHand(shows, SIDE / 3))];
    let most = 0;
    for (let right = -0.49; right < 0.49; right += PIXEL) {
      for (let up = -0.49; up < 0.49; up += PIXEL) {
        most = Math.max(most, Math.abs(full([right, up]) - less([right, up])));
      }
    }
    expect(most).toBeLessThanOrEqual(1);
  });
});

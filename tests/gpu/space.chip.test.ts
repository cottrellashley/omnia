import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { asPlanes, lightsIn as listedIn } from '../../contract/catalogue-page.ts';
import type { Catalogue, ListedLight } from '../../contract/catalogues.ts';
import { type BallLaw, lawOf } from '../../contract/laws.ts';
import type { CloudOutside, SwarmOutside } from '../../contract/outside.ts';
import { VERSION } from '../../contract/pages.ts';
import type { Point as Place } from '../../contract/places.ts';
import type { Window } from '../../contract/view.ts';
import { AGAIN } from '../../contract/webs.ts';
import { catalogueOutside } from '../../cook/outside/catalogues.ts';
import { depthOf, type Sight, sightOf } from '../../engine/plan/eye.ts';
import type { AxesSeen, Plan, PointSeen } from '../../engine/plan/plan.ts';
import { coreOf, TOGETHER } from '../../engine/plan/space.ts';
import { POINT_BYTES } from '../../engine/stages/space/points.ts';
import { THREADS } from '../../engine/stages/space/threads.ts';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import {
  type Looking,
  lights,
  lookAt,
  lookAtAll,
  PERSPECTIVE,
  type SpaceSeen,
  type Strewn,
} from '../brain/strewn.ts';
import { everyMember, type PointShown, pointsNamed } from '../oracles/strewn.ts';
import { meetingNear } from '../oracles/webs.ts';
import { randomWholes } from '../random.ts';
import type { How } from './space/page.ts';
import type { LaidOut } from './space/told.ts';

/* Deep space on the chip: each star that it lays out is held against the rule, and its light against what there is. */

let browser: PinnedBrowser;
let shown: OpenPage;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  shown = await browser.open('tests/gpu/space/index.html', { width: 64, height: 64 });
  await shown.page.waitForFunction(() => 'space' in globalThis);
}, 60_000);
afterAll(() => browser?.close());

const HIGH = 720;
const windowOf = (across: number, down: number): Window => {
  return { across, down, quality: { across, down, pictures: 60 }, beat: 0 };
};
const WINDOW = windowOf(1280, HIGH);
const sightIn = (window: Window): Sight => {
  const { across, down } = window.quality;
  const plan = { window, eye: { perspective: PERSPECTIVE }, things: [], lands: [] };
  return sightOf(plan as unknown as Plan, [across, down]);
};

const YEAR = 365;
const ARMS = {
  number: 2,
  pitch: 15,
  strength: 0.9,
  turn: { period: { days: 9 * YEAR, nanoseconds: 0 }, zero: { day: 40, nanoseconds: 0 } },
};

type Row<S = SwarmOutside> = readonly [name: string, swarm: S, views: readonly Looking[]];

const SWARMS: readonly Row<SwarmOutside | SwarmOutside[]>[] = [
  [
    'a ball',
    lights({ seed: 1, count: 1e9, spread: { ball: { radius: 1e20, half: 2e19 } } }),
    [
      { width: 1e20, from: [10, 20] },
      { width: 3e15, from: [200, -40], at: [2e19, 1e19, -5e18] },
      // From more than its radius away, on every side.
      { width: 1.5e20, from: [35, 35] },
      { width: 1.5e20, from: [-120, -80] },
      { width: 6e20, from: [-120, 5] },
    ],
  ],
  [
    'a disc with arms that goes round',
    lights({
      seed: 2,
      count: 1e11,
      greatest: 2000,
      spread: { disc: { radius: 5e20, half: 1.5e20, hole: 3e19, thick: 8e18, arms: ARMS } },
      rounds: { way: 'at one speed', period: { days: 7 * YEAR, nanoseconds: 0 }, radius: 2e20 },
    }),
    [
      { width: 7e19, from: [-70, 50], at: [1e20, 1.4e20, 0], date: { day: 5000, nanoseconds: 0 } },
      { width: 4e16, from: [62, 0], at: [1.2e20, 2e20, 1e17], date: { day: -90_000, nanoseconds: 5 } },
    ],
  ],
  [
    'a web of galaxies',
    lights({
      look: 'galaxies',
      seed: 3,
      count: 2e12,
      greatest: 1e10,
      each: {
        radius: { least: 3e20, most: 1.5e21 },
        light: { watts: { least: 3e36, most: 3e41 }, kelvin: { least: 3900, most: 11_000 } },
      },
      spread: { web: { radius: 4.4e26, voids: 2e24 } },
    }),
    [
      { width: 1.2e25, from: [30, 30] },
      { width: 2e24, from: [120, -10], at: [3e25, 0, 1e25] },
    ],
  ],
  [
    'a web of crowds that melt away as they come near',
    lights({
      look: 'crowds',
      seed: 5,
      count: 4e8,
      greatest: 100,
      each: {
        is: 'crowd',
        radius: { least: 2.5e22, most: 1e23 },
        light: { watts: { least: 3e38, most: 3e40 }, kelvin: { least: 3900, most: 8000 } },
      },
      spread: { web: { radius: 4.4e26, voids: 8.8e24 } },
    }),
    [
      { width: 5e25, from: [30, 30] },
      { width: 2e25, from: [120, -10], at: [3e25, 0, 1e25] },
    ],
  ],
  [
    'a web gathering before its knots have formed',
    lights({
      seed: 13,
      count: 4e8,
      greatest: 100,
      each: {
        radius: { least: 2.5e22, most: 1e23 },
        light: { watts: { least: 3e38, most: 3e40 }, kelvin: { least: 3900, most: 8000 } },
      },
      spread: {
        web: {
          radius: 4.4e26,
          voids: 8.8e24,
          gathering: [0, 1].map((share) => ({
            share,
            date: { date: { day: share * 100, nanoseconds: 0 }, doubt: { days: 0, nanoseconds: 0 } },
          })),
        },
      },
    }),
    [
      { width: 5e25, from: [30, 30], date: { day: 39, nanoseconds: 0 } },
      { width: 2e25, from: [120, -10], at: [3e25, 0, 1e25], date: { day: 0, nanoseconds: 0 } },
    ],
  ],
  [
    'a disc of crowds round one thing, which stay points until all of them melt away together,',
    [
      lights({
        look: 'ice',
        seed: 6,
        count: 4e5,
        greatest: 2500,
        each: {
          is: 'crowd',
          radius: { least: 1.8e12, most: 4e12 },
          light: { watts: { least: 5.6e19, most: 2.5e22 }, kelvin: { least: 8500, most: 16_000 } },
        },
        spread: { disc: { radius: 1.5e15, hole: 1.2e14, half: 5.5e14, thick: 6e13, arms: ARMS } },
        rounds: { way: 'as planets do', period: { days: 7 * YEAR, nanoseconds: 0 }, radius: 5.5e14 },
      }),
      // They have no say in how bright a picture is. The stars behind them say it.
      lights({ seed: 7, count: 1e7, spread: { ball: { radius: 1.5e18 } } }),
    ],
    [
      { width: 1.6e15, from: [30, 40], date: { day: 5000, nanoseconds: 0 } },
      { width: 6e14, from: [-70, 50], at: [3e14, 1e14, 0] },
    ],
  ],
];

describe('the members of', { timeout: 60_000 }, () => {
  test.each(SWARMS)('%s are laid out as the rule says', async (_, strewn, views) => {
    const swarms = [strewn].flat();
    for (const looking of views) {
      const moved = aPictureLater(looking);
      const [first, next] = [
        await laidOut(lookAt({ swarms }, looking, WINDOW)),
        await laidOut(lookAt({ swarms }, moved, WINDOW)),
      ];
      for (const { all, missing, strange } of [first, next]) {
        expect(all).toBeGreaterThan(50);
        // Where two empty places of a web are as near as each other, a last digit says to which a galaxy belongs.
        const few = swarms.some(({ spread }) => 'web' in spread) ? Math.max(2, all / 1000) : 0;
        expect(missing).toBeLessThanOrEqual(few);
        expect(strange).toBeLessThanOrEqual(few);
      }
      expectStill(first, next);
    }
  });
});

test('a star gives a sixteenth of its light halfway through coming on, in either direction', async () => {
  const rule = lights({ seed: 1, count: 2, spread: { ball: { radius: 1e20 } } });
  const full = lookAt({ swarms: [rule] }, { width: 4e20, from: [10, 20] }, WINDOW);
  const [first] = everyMember(rule);
  const [bright] = pointsNamed(full, PERSPECTIVE);
  if (!first || !bright) throw new Error('The brightest star must be in view.');
  // Only the first star is bright enough. Hold exposure still while it comes on over a hundredth of the share.
  for (const step of [-0.5, 0.5, 1.5, 0.5, -0.5]) {
    const there = (first.comes + step / 100) / 1.01;
    const strewn = full.strewn.map((thing) => ({
      ...thing,
      swarms: thing.swarms.map((swarm) => ({ ...swarm, there })),
    }));
    const seen = { ...full, strewn };
    const expected = step < 0 ? 0 : step < 1 ? bright.light / 16 : bright.light;
    expect(pointsNamed(seen, PERSPECTIVE)[0]?.light).toBeCloseTo(expected, 8);
    const { all, missing, strange } = await laidOut(seen);
    expect([all, missing, strange]).toEqual([step < 0 ? 0 : 1, 0, 0]);
  }
});

test('a generated star is dimmed only on the far side of a dust layer', async () => {
  const star = lights({ seed: 1, count: 2, spread: { ball: { radius: 1e20 } } });
  const dust = {
    name: 'screen',
    look: 'dust',
    material: 'dust',
    seed: 9,
    dims: 0.5,
    rags: 0,
    spread: { disc: { radius: 1.2e20, thick: 1e15 } },
  } as CloudOutside;
  const sight = sightIn(WINDOW);
  const brightness = async (seen: SpaceSeen) => {
    const told = await shown.page.evaluate(([plan, sight]) => space.layOut(plan, sight, []), [
      seen,
      sight,
    ] as const);
    expect(shown.faults).toEqual([]);
    return Math.max(
      ...pointsIn(told, sight)
        .flat()
        .map((point) => point.light),
    );
  };
  const [first] = everyMember(star);
  if (!first) throw new Error('No star');
  const side = Math.sign(first.place[2]);
  for (const above of [side, -side]) {
    const seen = lookAt({ swarms: [star], clouds: [dust] }, { width: 4e20, from: [0, 90 * above] }, WINDOW);
    const clear = { ...seen, strewn: seen.strewn.map((thing) => ({ ...thing, clouds: [] })) };
    const full = await brightness(clear);
    expect(full).toBeGreaterThan(0);
    const through = (await brightness(seen)) / full;
    if (above === side) expect(through).toBe(1);
    else {
      // Green at normal incidence is halved. The other wavelengths and the inclination change the total.
      expect(through).toBeGreaterThan(0.35);
      expect(through).toBeLessThan(0.62);
    }
  }
});

/** The same view with everything in it some pixels further on. */
function aPictureLater(looking: Looking): Looking {
  const { width, at = [0, 0, 0] } = looking;
  return { ...looking, at: [at[0] + 0.004 * width, at[1], at[2] + 0.002 * width] };
}

/** However far off the rule each star is drawn, by less than the chip can count: it keeps that place, and never trembles. */
function expectStill(first: Compared, next: Compared): void {
  let trembles = 0;
  let both = 0;
  for (const [name, [right, up, away]] of next.off) {
    const before = first.off.get(name);
    if (!before) continue;
    both += 1;
    // What lies off its place moves with that place, as anything does that is as far away.
    const nearer = before[2] / away;
    const moved = Math.hypot(right - nearer * before[0], up - nearer * before[1]);
    const slant = (0.02 / away) * Math.hypot(right, up);
    trembles = Math.max(trembles, HIGH * (moved - slant));
  }
  expect(both).toBeGreaterThan(50);
  expect(trembles).toBeLessThan(0.05);
}

describe('the lights of a catalogue', { timeout: 60_000 }, () => {
  const STARS = lights({ seed: 1, count: 1e9, spread: { ball: { radius: 1e20, half: 2e19 } } });
  /** Where the thing with the catalogue lies among those stars, in metres. */
  const AT = [2e19, 1e19, -5e18] as const;
  /** The furthest of its lights stands so far from there, in metres. */
  const FAR = 6e18;
  const thrown = randomWholes(7n);
  const share = () => thrown(0, 1e9) / 1e9;
  const listed = Array.from({ length: 700 }, (): ListedLight => {
    const way = () => [2 * share() - 1, 2 * share() - 1, 2 * share() - 1] as const;
    const [[x, y, z], [alongX, alongY, alongZ]] = [way(), way()];
    // Many stand near to the middle, and most are faint.
    const [out, fast] = [(FAR * share() ** 2) / Math.hypot(x, y, z), 2e5];
    const watts = 1e27 * 10 ** (4 * share() ** 3);
    return [
      x * out,
      y * out,
      z * out,
      alongX * fast,
      alongY * fast,
      alongZ * fast,
      watts,
      3000 + 9000 * share(),
    ];
  });
  const outside = {
    ...catalogueOutside({
      look: 'stars',
      zero: { day: 0, nanoseconds: 0 },
      lights: listed,
    } as unknown as Catalogue),
    page: 'a page of lights',
  };
  const planes = asPlanes(listed, outside);
  const { value: onPage = new Float32Array() } = listedIn(
    { contract: VERSION, holds: 'catalogue', of: 'block:found', entries: listed.length },
    planes,
  );
  /** Each light as its page tells of it, in metres and in watts again. */
  const asTold = listed.map((_, one): ListedLight => {
    const told = [...onPage.subarray(8 * one, 8 * one + 8)];
    const wholes = [...Array(6).fill(outside.radius), outside.watts, 1];
    return told.map((number, which) => number * wholes[which]) as unknown as ListedLight;
  });
  const seenAt = (looking: Looking, catalogue = outside) => {
    const all = [
      { id: 'block:stars', at: [0, 0, 0], strewn: { swarms: [STARS] } },
      { id: 'block:found', at: AT, strewn: { catalogue } },
    ] as const;
    return lookAtAll(all, looking, WINDOW);
  };
  const VIEWS: readonly Looking[] = [
    { width: 1.2e19, from: [30, 20], at: AT },
    { width: 4e17, from: [200, -40], at: AT },
    // Long before and long after they stood where they were found.
    { width: 1.2e19, from: [30, 20], at: AT, date: { day: -40_000_000, nanoseconds: 0 } },
    { width: 3e18, from: [-70, 60], at: [2.2e19, 1e19, -5e18], date: { day: 40_000_000, nanoseconds: 0 } },
  ];

  test('stand where they were found and go straight on, and the stars that they stand for make way', async () => {
    for (const looking of VIEWS) {
      const seen = seenAt(looking);
      const [first, next] = [
        await laidOut(seen, [...onPage], asTold),
        await laidOut(seenAt(aPictureLater(looking)), [...onPage], asTold),
      ];
      for (const { all, missing, strange } of [first, next]) {
        expect(all).toBeGreaterThan(50);
        expect([missing, strange]).toEqual([0, 0]);
      }
      expectStill(first, next);
      const lit = (points: readonly PointShown[]) => points.filter(({ light }) => light > 0.05).length;
      const { catalogue, ...bare } = seen;
      const [beside, alone] = [pointsNamed(seen, PERSPECTIVE), pointsNamed(bare, PERSPECTIVE)].map(lit);
      expect(catalogue?.count).toBe(listed.length);
      expect(beside).toBeLessThan((alone as number) - 5);
    }
  });

  test('keep their order on either side of the halfway mark, even after an empty group', async () => {
    const [looking] = VIEWS as [Looking];
    const { catalogue, ...bare } = seenAt(looking);
    if (!catalogue) throw new Error('This view shows its catalogue.');
    const edges = [0, 31, 32, 63];
    // Four at the ends of the two words, none, all, then one in a group with no other entries.
    const count = 3 * TOGETHER + 1;
    const list = Array.from({ length: count }, (_, at) => {
      const light = edges.includes(at) || at >= 2 * TOGETHER;
      return [(at % TOGETHER) / 256, 0, 0, 0, 0, 0, light ? 1 : 0, 6000];
    }).flat();
    const seen = { ...bare, strewn: [], catalogue: { ...catalogue, count, page: 'ends of each word' } };
    const sight = sightIn(WINDOW);
    const told = await shown.page.evaluate(([seen, sight, list]) => space.layOut(seen, sight, list), [
      seen,
      sight,
      list,
    ] as const);
    expect(shown.faults).toEqual([]);
    expect(told.before).toEqual([0, 4, 4, 68]);
    expect(told.squares).toEqual([4, 69, 0, 0]);
    const [some, , all, last] = pointsIn(told, sight);
    if (!all) throw new Error('A full group is missing.');
    expect(new Set(all.map(({ on }) => on[0])).size).toBe(TOGETHER);
    expect(some).toEqual(edges.map((at) => all[at]));
    expect(last).toEqual([all[0]]);
  });

  test('come out evenly, while as much of the stars goes that they stand for', async () => {
    const [looking] = VIEWS as [Looking];
    const { catalogue, ...bare } = seenAt(looking);
    if (!catalogue) throw new Error('This view shows its catalogue.');
    const some = [0.25, 0.5].map((strength) => ({ ...bare, catalogue: { ...catalogue, strength } }));
    for (const seen of some) {
      const { all, missing, strange } = await laidOut(seen, [...onPage], asTold);
      expect(all).toBeGreaterThan(50);
      expect([missing, strange]).toEqual([0, 0]);
    }
  });
});

interface Compared {
  /** How many the rule shows, how many of them the chip does not, and how many the chip shows besides. */
  readonly all: number;
  readonly missing: number;
  readonly strange: number;
  /** How far off its place each of them is drawn, in widths, and how far from the eye that is, by its name. */
  readonly off: ReadonlyMap<string, readonly [right: number, up: number, away: number]>;
}

/** About so many cells of a swarm are held against the rule, thrown out of all that a picture shows. */
const HELD = 400;

/**
 * Has the chip lay out the swarms of a plan, and the lights of its catalogue as its page tells of them. It holds the points
 * of all those against the rule, and against the list.
 */
async function laidOut(
  seen: SpaceSeen,
  onPage: readonly number[] = [],
  listed: readonly ListedLight[] = [],
): Promise<Compared> {
  const sight = sightIn(WINDOW);
  const told = await shown.page.evaluate(([seen, sight, onPage]) => space.layOut(seen, sight, onPage), [
    seen,
    sight,
    onPage,
  ] as const);
  expect(shown.faults).toEqual([]);
  const eighths = byEighths(seen, told.eighths, listed);
  const off = new Map<string, readonly [number, number, number]>();
  let [all, missing, strange] = [0, 0, 0];
  const radius = Math.max(seen.strewn[0]?.swarms[0]?.radius ?? 0, seen.catalogue?.radius ?? 0);
  const isSeen = ({ on: [right, up], light }: PointShown) => {
    return light > 0.002 && Math.abs(right) < 1.09 * sight.reach[0] && Math.abs(up) < 1.09 * sight.reach[1];
  };
  for (const [at, points] of pointsIn(told, sight).entries()) {
    const inOrder = eighths.get(at);
    if (!inOrder) continue;
    all += inOrder.filter(isSeen).length;
    let next = 0;
    for (const { on, light } of points) {
      const same = inOrder.findIndex((one, place) => {
        const [right, up] = [on[0] - one.on[0], on[1] - one.on[1]];
        // The numbers of a chip have seven digits, so the nearest ones may stand a little off the rule.
        const near = 0.01 / HIGH + (2e-6 * radius) / (PERSPECTIVE * one.away);
        return (
          place >= next &&
          Math.hypot(right, up) < near &&
          Math.abs(light - one.light) < 0.04 * one.light + 0.0005
        );
      });
      if (same < 0) {
        strange += 1;
        continue;
      }
      const one = inOrder[same] as PointShown;
      off.set(one.name, [on[0] - one.on[0], on[1] - one.on[1], one.away]);
      missing += inOrder.slice(next, same).filter(isSeen).length;
      next = same + 1;
    }
    missing += inOrder.slice(next).filter(isSeen).length;
  }
  return { all, missing, strange, off };
}

/** The members that a plan names of some cells, and all of its lights, by the eighth of a cell that each is laid out in. */
function byEighths(
  seen: SpaceSeen,
  many: number,
  listed: readonly ListedLight[],
): ReadonlyMap<number, PointShown[]> {
  const firstOf = new Map<string, number>();
  const all = new Map<number, PointShown[]>();
  const cells = seen.strewn.reduce(
    (sum, { swarms }) => sum + swarms.reduce((a, b) => a + b.cells.length, 0),
    0,
  );
  // By the seeds of the cells, so that the next picture holds the same ones.
  const every = 2 ** Math.max(0, Math.round(Math.log2(cells / HELD)));
  let eighths = 0;
  const strewn = seen.strewn.map((thing) => {
    const swarms = thing.swarms.map((swarm) => {
      const cells = swarm.cells.filter(({ cell, members }) => {
        const first = eighths;
        eighths += Math.ceil(members / TOGETHER);
        if (cell.seed % every !== 0) return false;
        firstOf.set(`${thing.of} ${swarm.part} ${cell.band} ${cell.level} ${cell.seed}`, first);
        for (let eighth = first; eighth < eighths; eighth += 1) all.set(eighth, []);
        return true;
      });
      return { ...swarm, cells };
    });
    return { ...thing, swarms };
  });
  if (seen.catalogue) {
    firstOf.set(`${seen.catalogue.of} listed`, eighths);
    for (let first = 0; first < listed.length; first += TOGETHER) {
      all.set(eighths, []);
      eighths += 1;
    }
  }
  expect(many).toBe(eighths);
  for (const point of pointsNamed({ ...seen, strewn }, PERSPECTIVE, listed)) {
    const end = point.name.lastIndexOf(' ');
    const first = firstOf.get(point.name.slice(0, end)) as number;
    all.get(first + Math.floor(Number(point.name.slice(end)) / TOGETHER))?.push(point);
  }
  return all;
}

interface Point {
  readonly on: readonly [right: number, up: number];
  readonly light: number;
}

/** The points that the chip has seen in each eighth, which are the first ones of its 64. */
function pointsIn({ eighths, points, before, squares }: LaidOut, { reach }: Sight): readonly Point[][] {
  const { buffer } = Uint8Array.from(Buffer.from(points, 'base64'));
  const [real, whole] = [new Float32Array(buffer), new Uint32Array(buffer)];
  const words = POINT_BYTES / 4;
  expect(squares.slice(0, 1).concat(squares.slice(2))).toEqual([4, 0, 0]);
  return Array.from({ length: eighths }, (_, eighth) => {
    const first = before[eighth] as number;
    const last = before[eighth + 1] ?? (squares[1] as number);
    expect(last - first).toBeGreaterThanOrEqual(0);
    return Array.from({ length: last - first }, (_, at) => {
      const start = (eighth * TOGETHER + at) * words;
      const [right, up] = [real[start] as number, real[start + 1] as number];
      return { on: [right * reach[0], up * reach[1]], light: brightnessOf(whole[start + 3] as number) };
    });
  });
}

/** How bright an eye sees three amounts of light that are packed into 32 bits. */
function brightnessOf(bits: number): number {
  const size = 2 ** ((bits >>> 26) - 20);
  const [red, green, blue] = [(bits & 511) / 512, ((bits >>> 9) & 511) / 512, ((bits >>> 18) & 255) / 256];
  return size * (0.2126 * red + 0.7152 * green + 0.0722 * blue);
}

const SMALL = windowOf(256, 144);

/** How bright each pixel is that the stage draws of a plan into the dark. */
async function lightsOf(seen: SpaceSeen, how?: How, window = SMALL): Promise<readonly number[]> {
  return lightsIn(await textOf(seen, how, window));
}

async function textOf(seen: SpaceSeen, how?: How, window = SMALL): Promise<string> {
  const text = await shown.page.evaluate(([seen, sight, how]) => space.draw(seen, sight, how), [
    seen,
    sightIn(window),
    how,
  ] as const);
  expect(shown.faults).toEqual([]);
  return text;
}

/** All the light that the stage draws of a plan into the dark, and all that the pixels of a white glow stand for. */
async function drawn(seen: SpaceSeen, wall?: number): Promise<{ all: number; glow: number; text: string }> {
  const text = await textOf(seen, wall === undefined ? {} : { wall });
  const lights = lightsIn(text);
  return { all: sumOf(lights), glow: sumOf(lights.map(unstretched)), text };
}

/** The red, the green and the blue of each pixel, one after another. */
function coloursIn(text: string): readonly number[] {
  return [...numbersIn(text)].filter((_, at) => at % 4 !== 3);
}

function numbersIn(text: string): Float32Array {
  return new Float32Array(Uint8Array.from(Buffer.from(text, 'base64')).buffer);
}

function lightsIn(text: string): readonly number[] {
  const numbers = numbersIn(text);
  return Array.from({ length: numbers.length / 4 }, (_, pixel) => {
    const [red, green, blue] = numbers.subarray(4 * pixel, 4 * pixel + 3) as unknown as [
      number,
      number,
      number,
    ];
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  });
}

/** A gas of one share of the light of a small galaxy. */
function glowing(name: string, share: number, spread: CloudOutside['spread']): CloudOutside {
  const light = { watts: share * 1e36, kelvin: 6500 };
  return { name, look: 'gas', material: 'gas', seed: 4, rags: 0.05, light, spread } as CloudOutside;
}

/**
 * A ball of glowing fog. It is so many times as large as at first and gives as much light from each side as then, and this
 * share of it is still hot and blue.
 */
function fog(times: number, blue = 1): Strewn {
  const spread = { ball: { radius: 5e20 * times, half: 1.6e20 * times } };
  const parts = [
    { share: blue, kelvin: 20_000 },
    { share: 1 - blue, kelvin: 3400 },
  ];
  const clouds = parts.map(({ share, kelvin }) => {
    const light = { watts: 3e35 * share * times ** 2, kelvin };
    return { ...glowing(`fog of ${kelvin} K`, share, spread), rags: 1, light } as CloudOutside;
  });
  return { clouds };
}

function sumOf(lights: readonly number[]): number {
  return lights.reduce((sum, light) => sum + light, 0);
}

/** How much of a ball a straight line meets that passes its middle at a distance. It is added up shell by shell. */
function throughBall({ core }: BallLaw, out: number): number {
  const [shells, half] = [4000, Math.sqrt(1 - out * out)];
  /** The share of the ball that lies within a distance from the middle, as `contract/laws.ts` gives it. */
  const within = (from: number) => 1 - (1 - ((from * (1 + core)) / (from + core)) ** 2) ** 2;
  let sum = 0;
  for (let at = 0; at < shells; at += 1) {
    const from = Math.hypot(out, (half * (at + 0.5)) / shells);
    const [inner, outer] = [from - 1e-4, Math.min(1, from + 1e-4)];
    const shell = (4 / 3) * Math.PI * (outer ** 3 - inner ** 3);
    sum += (within(outer) - within(inner)) / shell;
  }
  return (2 * half * sum) / shells;
}

/** How bright a white glow was before the stage lifted what is faint in it and held back what is bright. */
function unstretched(light: number): number {
  const lifted = Math.sinh(-2.6 * Math.log(1 - Math.min(0.999, light / 0.6))) / 8;
  return (lifted + Math.sqrt(lifted * lifted + 4 * 0.05 * lifted)) / 2;
}

/**
 * How the light of a disc in the middle of a picture goes up and down round it, on rings from half as far out as half of its
 * light lies to 1.6 times. Each ring counts from its own mean.
 */
function wavesIn(lights: readonly number[], [x, y]: AxesSeen, half: number): readonly number[] {
  const { across, down } = SMALL;
  const lightAt = (out: number, round: number) => {
    const [right, up, toward] = [0, 1, 2].map((side) => {
      return out * (Math.cos(round) * (x[side] as number) + Math.sin(round) * (y[side] as number));
    }) as [number, number, number];
    const away = 1 - PERSPECTIVE * toward;
    const column = Math.floor(across / 2 + (right / away) * down);
    const row = Math.floor(down / 2 - (up / away) * down);
    // A few pixels together, so that no star stands out.
    const near = [-1, 0, 1].flatMap((by) => {
      const start = (row + by) * across + column;
      return lights.slice(start - 1, start + 2);
    });
    return sumOf(near) / near.length;
  };
  return [0.5, 0.65, 0.8, 1, 1.25, 1.6].flatMap((times) => {
    const ring = Array.from({ length: 48 }, (_, at) => lightAt(times * half, (at / 48) * 2 * Math.PI));
    const mean = sumOf(ring) / ring.length;
    return ring.map((light) => light / mean - 1);
  });
}

/** 1 where two rows of numbers go up and down together, 0 where they have nothing to do with each other. */
function likeness(one: readonly number[], other: readonly number[]): number {
  const together = sumOf(one.map((part, at) => part * (other[at] as number)));
  return together / Math.sqrt(sumOf(one.map((part) => part ** 2)) * sumOf(other.map((part) => part ** 2)));
}

const NOTHING: SpaceSeen = { strewn: [], points: [], exposure: 1, width: 1e12 };

/** A body a little beside the middle of the picture, as bright as a white star. */
function bodyAt(right: number, up: number, toward = 0): SpaceSeen {
  const point = { of: 'block:body', at: [right, up, toward], radius: 1e-5, kelvin: 6500 };
  const watts = 4 * Math.PI * (1e12 / PERSPECTIVE) ** 2;
  return { ...NOTHING, points: [{ ...point, watts, isLamp: true, strength: 1 } as unknown as PointSeen] };
}

describe('the gas of a web', { timeout: 60_000 }, () => {
  /** The gas between galaxies whose empty places are so wide. */
  const gasOf = (seed: number, voids: number): CloudOutside => {
    const light = { watts: 1e40, kelvin: 6500 };
    const spread = { web: { radius: 4.4e26, voids } };
    return { name: 'gas', look: 'gas', material: 'gas', seed, rags: 1, light, spread } as CloudOutside;
  };
  /** How bright the gas is at each pixel of a picture, before the stage has lifted what is faint. */
  const gasIn = async (gas: CloudOutside, looking: Looking) => {
    return (await lightsOf(lookAt({ clouds: [gas] }, looking, SMALL))).map(unstretched);
  };

  test('has its threads and knots where the slow oracle finds them', async () => {
    const chance = randomWholes(3n);
    const places = Array.from({ length: 400 }, () => {
      return [chance(0, THREADS.side), chance(0, THREADS.side), chance(0, THREADS.side)] as const;
    });
    const told = await shown.page.evaluate((places) => space.threads(places, 1), places);
    expect(shown.faults).toEqual([]);
    const near = (way: readonly number[], reach: number) =>
      Math.exp(-(Math.hypot(...way) ** 2) / (2 * reach ** 2));
    const off = {
      ways: [] as number[],
      threads: [] as number[],
      knots: [] as number[],
      sheets: [] as number[],
    };
    for (const [at, [thread, knot]] of told.entries()) {
      const place = (places[at] as readonly number[]).map((step) => {
        return ((step + 0.5) / THREADS.side) * AGAIN;
      }) as unknown as Place;
      const [toSheet, toThread, toKnot] = ([2, 3, 4] as const).map((many) => meetingNear(place, many));
      if (toThread && Math.hypot(...toThread.way) < 0.2) {
        off.ways.push(Math.hypot(...toThread.way.map((along, axis) => along - (thread[axis] as number) / 2)));
      }
      off.threads.push(thread[3] - (toThread ? toThread.full * near(toThread.way, 0.16) : 0));
      off.knots.push(knot[0] - (toKnot ? toKnot.full * near(toKnot.way, 0.09) : 0));
      off.sheets.push(knot[1] - (toSheet ? toSheet.full * near(toSheet.way, 0.06) : 0));
    }
    const shareWithin = (all: readonly number[], least: number) => {
      return all.filter((one) => Math.abs(one) < least).length / all.length;
    };
    expect(off.ways.length).toBeGreaterThan(100);
    // Some spots lie between more empty places than the chip tries.
    expect(shareWithin(off.ways, 0.008)).toBeGreaterThan(0.97);
    for (const all of [off.threads, off.knots, off.sheets])
      expect(shareWithin(all, 0.02)).toBeGreaterThan(0.96);
  });

  test('lies along the threads that the galaxies of the same seed lie in, and of no other', async () => {
    const [, galaxies] = SWARMS[2] as Row;
    const { seed, spread } = galaxies;
    const { voids } = (spread as { web: { voids: number } }).web;
    const looking = { width: 5 * voids, from: [30, 30] } as const;
    const { across, down } = SMALL;
    // Which pixels the galaxies lie in that are about as far away as the middle of the picture.
    const pixels = pointsNamed(lookAt({ swarms: [galaxies] }, looking, SMALL), PERSPECTIVE).flatMap(
      ({ on: [right, up], away, light }) => {
        const [column, row] = [Math.floor(across / 2 + right * down), Math.floor(down / 2 - up * down)];
        const isIn = column >= 0 && row >= 0 && column < across && row < down;
        const isSeen = light > 0.01 && Math.abs(away - 1 / PERSPECTIVE) < 0.1;
        return isIn && isSeen ? [row * across + column] : [];
      },
    );
    expect(pixels.length).toBeGreaterThan(200);
    const brighterThere = async (gas: CloudOutside) => {
      const lights = await gasIn(gas, looking);
      const there = sumOf(pixels.map((pixel) => lights[pixel] as number)) / pixels.length;
      return there / (sumOf(lights) / lights.length);
    };
    const [same, other] = [
      await brighterThere(gasOf(seed, voids)),
      await brighterThere(gasOf(seed + 1, voids)),
    ];
    expect(same).toBeGreaterThan(1.3);
    expect(other).toBeLessThan(1.15);
  });

  test('is about as bright from close by as from far off', async () => {
    const means: number[] = [];
    const { across, down } = SMALL;
    // A pixel far from the middle covers less of the sky.
    const covers = Array.from({ length: across * down }, (_, pixel) => {
      const [right, up] = [(pixel % across) + 0.5 - across / 2, Math.floor(pixel / across) + 0.5 - down / 2];
      return (1 + (Math.hypot(right, up) * (PERSPECTIVE / down)) ** 2) ** -1.5;
    });
    for (const empty of [2.5, 4, 7, 12]) {
      let mean = 0;
      for (const at of [
        [0, 0, 0],
        [9e25, 0, 3e25],
        [0, -8e25, 6e25],
        [-7e25, 5e25, 0],
      ] as const) {
        const lights = await gasIn(gasOf(5, 2e25), { width: empty * 2e25, from: [30, 30], at });
        mean += sumOf(lights) / sumOf(covers) / 4;
      }
      means.push(mean);
    }
    expect(Math.min(...means)).toBeGreaterThan(0.022);
    expect(Math.max(...means)).toBeLessThan(0.03);
  });

  test('is as sharp in a picture that follows others as in one that stands alone', async () => {
    const seen = (step: number) => {
      return lookAt(
        { clouds: [gasOf(5, 2e25)] },
        { width: 8e25 * 1.02 ** step, from: [30 + step, 50] },
        SMALL,
      );
    };
    const sight = sightIn(SMALL);
    const before = [0, 1, 2].map((step) => ({ seen: seen(step), sight }));
    expect(await textOf(seen(3), { before, leansBack: false })).toBe(await textOf(seen(3)));
  });

  test('is made ready by the pictures before the first that shows it, and never by one alone', async () => {
    const gas = [gasOf(5, 2e25)];
    const sight = sightIn(SMALL);
    // From so close by none of it shows.
    const near = { seen: lookAt({ clouds: gas }, { width: 1e24, from: [30, 50] }, SMALL), sight };
    const far = lookAt({ clouds: gas }, { width: 8e25, from: [30, 50] }, SMALL);
    const following = async (pictures: number, last: SpaceSeen) => {
      const before = Array.from({ length: pictures }, () => near);
      return await textOf(last, { before, leansBack: false, anew: true });
    };
    const whole = await textOf(far, { anew: true });
    expect(sumOf(lightsIn(await following(0, near.seen)))).toBe(0);
    expect(sumOf(lightsIn(whole))).toBeGreaterThan(1);
    // Each of these but the first makes a piece ready, and the one that shows the gas a few more.
    expect(await following(THREADS.pieces, far)).toBe(whole);
    expect(sumOf(lightsIn(await following(THREADS.pieces / 2, far)))).toBe(0);
  });

  test('is hidden by a wall that stands before it', async () => {
    const seen = lookAt({ clouds: [gasOf(5, 2e25)] }, { width: 8e25, from: [30, 50] }, SMALL);
    const { across } = SMALL;
    // The wall stands over the left half. The glow has half as many pixels, so by the edge it may reach over one of them.
    const beside = (lights: readonly number[]) =>
      sumOf(lights.filter((_, pixel) => pixel % across < across / 2 - 2));
    expect(beside(await lightsOf(seen))).toBeGreaterThan(1);
    expect(beside(await lightsOf(seen, { wall: 0.99 }))).toBeLessThan(0.01);
  });
});

describe('the picture of space', { timeout: 60_000 }, () => {
  test('keeps the light of a star as it moves over the pixels', async () => {
    const step = 1 / SMALL.down;
    const lights: number[] = [];
    for (const [right, up] of [
      [0, 0],
      [0.25, 0.1],
      [0.5, 0.5],
      [0.7, 0.35],
      [0.95, 0.8],
    ] as const) {
      lights.push((await drawn(bodyAt(right * step, up * step))).all);
    }
    expect(Math.min(...lights)).toBeGreaterThan(0);
    expect(Math.max(...lights) / Math.min(...lights)).toBeLessThan(1.1);
  });

  test('draws a star finer on a sharp screen, and with all of its light', async () => {
    const starIn = async (window: Window) => {
      const { down } = window;
      const lights = await lightsOf(bodyAt(0.5 / down, 0.5 / down), undefined, window);
      const brightest = lights.reduce((most, light) => Math.max(most, light), 0);
      return { brightest, all: sumOf(lights) / coreOf(down) ** 2 };
    };
    const soft = await starIn(SMALL);
    const sharp = await starIn(windowOf(1000, 1000));
    expect(sharp.all / soft.all).toBeCloseTo(1, 1);
    // Its middle has the light that is gone from round it.
    expect(sharp.brightest / soft.brightest).toBeCloseTo(1000 / 720, 1);
  });

  test('hides behind a wall what lies behind it, and shows what lies before it', async () => {
    const sight = sightIn(SMALL);
    const wall = depthOf(0, sight);
    const [behind, before] = [bodyAt(-0.3, 0, -0.5), bodyAt(-0.3, 0, 0.5)];
    expect((await drawn(behind)).all).toBeGreaterThan(0);
    expect((await drawn(behind, wall)).all).toBe(0);
    expect((await drawn(before, wall)).all).toBeCloseTo((await drawn(before)).all, 3);
  });

  test('a dated field interpolates on the chip and clears its slot between visits', async () => {
    const cloud = {
      name: 'field',
      look: 'gas',
      material: 'gas',
      seed: 14,
      rags: 0,
      light: { watts: 1e36, kelvin: 6500 },
      spread: { ball: { radius: 1e20, half: 4e19 } },
    } as CloudOutside;
    const field = ['A', '_', 'A'].map((letter, i) => ({
      date: { date: { day: 100 * i, nanoseconds: 0 }, doubt: { days: 0, nanoseconds: 0 } },
      grid: letter.repeat(4096),
      kelvin: 6500,
    }));
    const at = (day: number, plain = false) => {
      const clouds = plain ? [cloud] : [{ ...cloud, field }];
      const seen = lookAt({ clouds }, { width: 4e20, from: [27, 39], date: { day, nanoseconds: 0 } }, SMALL);
      return drawn({ ...seen, exposure: 4e8 });
    };
    const half = await at(50);
    expect(half.glow).toBeGreaterThan(0);
    expect((await at(100)).glow / half.glow).toBeCloseTo(2, 1);
    expect((await at(200)).glow).toBe(0);
    expect((await at(200, true)).glow / half.glow).toBeCloseTo(1, 2);
    expect((await at(50)).text === half.text).toBe(true);
  });

  test('gives as much of the light of a cloud from every side', async () => {
    const cloud = {
      name: 'gas',
      look: 'gas',
      material: 'gas',
      seed: 4,
      light: { watts: 1e36, kelvin: 6500 },
      spread: { disc: { radius: 1e20, half: 4e19, thick: 6e18 } },
    } as CloudOutside;
    const seen = (
      [
        [0, 90],
        [40, 30],
        [170, 4],
        [-60, -55],
      ] as const
    ).map((from) => ({ ...lookAt({ clouds: [cloud] }, { width: 4e20, from }, SMALL), exposure: 4e8 }));
    const lights: number[] = [];
    for (const one of seen) lights.push((await drawn(one)).glow);
    expect(Math.min(...lights)).toBeGreaterThan(0);
    expect(Math.max(...lights) / Math.min(...lights)).toBeLessThan(1.08);
  });

  test('infall changes the image and keeps the light of a disc when seen from either side', async () => {
    const spread = { disc: { radius: 1e20, half: 4e19, thick: 8e18 } };
    const at = (from: Looking['from'], share: number) => {
      const cloud = { ...glowing('disc', 1, spread), seed: 17, rags: 0, assembly: [{ share }] };
      const seen = lookAt({ clouds: [cloud] }, { width: 4e20, from }, SMALL);
      return drawn({ ...seen, exposure: 4e8 });
    };
    for (const from of [
      [0, 90],
      [75, -40],
    ] as const) {
      const first = await at(from, 0.34);
      const settled = await at(from, 1);
      const total = first.glow / settled.glow;
      expect(total).toBeGreaterThan(0.85);
      expect(total).toBeLessThan(1.15);
      const gas = lightsIn(settled.text);
      const change = sumOf(lightsIn(first.text).map((value, i) => Math.abs(value - (gas[i] ?? 0))));
      expect(change / settled.all).toBeGreaterThan(0.05);
      expect((await at(from, 0.34)).text === first.text).toBe(true);
    }
  });

  test('winds a small disc as it does the arms of the whole galaxy, from above and from below', async () => {
    const [half, width, far] = [2e20, 9e20, 2e23];
    const arms = { ...ARMS, pitch: 21 };
    const spread = { disc: { radius: 5e20, half, thick: 4e18, arms } };
    const galaxy = { swarms: [lights({ seed: 3, count: 1e11, greatest: 100, spread })] };
    for (const [from, day] of [
      [[0, 90], 0],
      [[75, 48], 700],
      [[200, -50], -3000],
      [[-40, -85], 1200],
    ] as const) {
      const looking = { from, date: { day, nanoseconds: 0 } };
      const whole = lookAt(galaxy, { ...looking, width }, SMALL);
      const [small] = lookAt(galaxy, { ...looking, width: far }, SMALL).points;
      if (!small || !whole.strewn[0]) throw new Error('It is not there.');
      // The same small disc, from as near as the whole galaxy.
      const point = { ...small, radius: (small.radius * far) / width };
      const alone = { ...whole, strewn: [], points: [point] };
      const { axes } = whole.strewn[0];
      const [one, other] = [
        wavesIn(await lightsOf(whole), axes, half / width),
        wavesIn(await lightsOf(alone), axes, half / width),
      ];
      expect(likeness(one, other), `${from}`).toBeGreaterThan(0.6);
      // Wound the other way, it would lie across them.
      const mirrored = wavesIn(
        await lightsOf(alone),
        [axes[0], axes[1].map((part) => -part) as never, axes[2]],
        half / width,
      );
      expect(likeness(one, mirrored), `${from}`).toBeLessThan(0.3);
    }
  });

  test('leaves the sky dark above an eye that stands within a disc of gas, and shows the band of it', async () => {
    const light = { watts: 1e36, kelvin: 6500 };
    const spread = { disc: { radius: 1e20, half: 4e19, thick: 2e18 } };
    const gas = { name: 'gas', look: 'gas', material: 'gas', seed: 4, light, spread } as CloudOutside;
    const all = async (from: Looking['from']) => {
      const seen = lookAt({ clouds: [gas] }, { width: 1e15, from, at: [4e19, 0, 0] }, SMALL);
      return (await drawn({ ...seen, exposure: 1e9 })).glow;
    };
    const [band, sky] = [await all([180, 0]), await all([180, 90])];
    expect(sky).toBeGreaterThan(0);
    // Where the gas right round the eye counts in full, it comes to no more than 3.5 times.
    expect(band / sky).toBeGreaterThan(9);
  });

  test('draws the rags of a thin disc without arms out along the way round', async () => {
    const [radius, width] = [7e12, 1.2e13];
    const spread = { disc: { radius, hole: 3e10, half: 1.8e12, thick: 1e11 } };
    const cloud = { ...glowing('disc', 1, spread), rags: 0.6 } as CloudOutside;
    const look = (from: Looking['from'], wide: number) => {
      return lightsOf({ ...lookAt({ clouds: [cloud] }, { width: wide, from }, SMALL), exposure: 3e-4 });
    };
    const { across, down } = SMALL;
    const above = await look([0, 90], width);
    const at = (right: number, up: number) => {
      return above[Math.round(down / 2 - up - 0.5) * across + Math.round(across / 2 + right - 0.5)] ?? 0;
    };
    let [round, outward] = [0, 0];
    for (let turn = 0; turn < 90; turn += 1) {
      const angle = (turn / 90) * 2 * Math.PI;
      const way = [Math.cos(angle), Math.sin(angle)] as const;
      const [right, up] = way.map((share) => 0.32 * down * share) as [number, number];
      // Straight outward it gets darker anyway, so the slope of the law is taken off by the point on the other side.
      const steps = [
        [-4 * way[1], 4 * way[0]],
        [4 * way[0], 4 * way[1]],
      ] as const;
      const [aside, out] = steps.map(([x, y]) => {
        return Math.abs(2 * at(right, up) - at(right + x, up + y) - at(right - x, up - y));
      });
      round += aside ?? 0;
      outward += out ?? 0;
    }
    expect(outward).toBeGreaterThan(1.3 * round);
  });

  test('thins out toward the edge of a ball as its law says, however evenly that is', async () => {
    const [radius, width] = [1e20, 2.4e20];
    const lights: number[] = [];
    for (const half of [0.08, 0.3, 0.52]) {
      const spread = { ball: { radius, half: half * radius } };
      const light = { watts: 1e36, kelvin: 6500 };
      const cloud = { name: 'gas', look: 'gas', material: 'gas', seed: 4, light, spread } as CloudOutside;
      const seen = lookAt({ clouds: [cloud] }, { width, from: [20, 10] }, SMALL);
      for (const out of [0.2, 0.5, 0.8, 0.9]) {
        // The line of sight to this pixel passes the middle so far out. The picture is the brighter the less that meets.
        const right = out / Math.sqrt((width / radius) ** 2 - (out * PERSPECTIVE) ** 2);
        const slant = 1 / Math.sqrt(1 + (right * PERSPECTIVE) ** 2);
        const exposure = 1e9 / slant ** 3 / throughBall(lawOf(spread) as BallLaw, out);
        const glow = (await lightsOf({ ...seen, exposure })).map(unstretched);
        const { across, down } = SMALL;
        const at = across / 2 + right * down - 0.5;
        const [before = 0, after = 0] = glow.slice((down / 2) * across + Math.floor(at));
        lights.push(before + (at % 1) * (after - before));
      }
    }
    expect(Math.min(...lights)).toBeGreaterThan(0.1);
    expect(Math.max(...lights) / Math.min(...lights)).toBeLessThan(1.1);
  });

  test.each([
    [60, { mean: 0.05, worst: 0.15, late: 0.07 }],
    [120, { mean: 0.05, worst: 0.2, late: 0.1 }],
  ])(
    'looks the same where most of its glow comes from the picture before, at %i pictures a second',
    async (pictures, most) => {
      const galaxy = {
        clouds: [
          glowing('disc', 1, { disc: { radius: 5e20, half: 1.5e20, hole: 3e19, thick: 8e18, arms: ARMS } }),
          glowing('middle', 0.1, { ball: { radius: 1e20, half: 3e19 } }),
        ],
      };
      const at = [2.5e20, 0, 0] as const;
      /** From one tenth of a second to the next. */
      const views: Readonly<Record<string, (time: number) => Looking>> = {
        'on the way out': (time: number) => ({ width: 6e20 * 1.13 ** time, from: [30, 50], at }),
        'as it is turned': (time: number) => ({ width: 9e20, from: [30 + 6 * time, 50 - 6 * time], at }),
        'from inside': (time: number) => ({ width: 2e18 * 1.13 ** time, from: [100, 10], at }),
      };
      const sight = sightIn(SMALL);
      const many = pictures / 10;
      for (const [name, lookingAt] of Object.entries(views)) {
        const seen = (step: number) => ({
          ...lookAt(galaxy, lookingAt(step / many), SMALL),
          exposure: 3e10,
        });
        const before = Array.from({ length: many }, (_, step) => ({ seen: seen(step), sight }));
        const last = seen(many);
        const [whole, joined] = [await lightsOf(last), await lightsOf(last, { before, aSecond: pictures })];
        const brightest = Math.max(...whole);
        expect(brightest, name).toBeGreaterThan(0.05);
        const off = whole.map((light, pixel) => Math.abs(light - (joined[pixel] as number)));
        const [mean, worst] = [sumOf(off) / sumOf(whole), Math.max(...off) / brightest];
        expect(mean, name).toBeLessThan(most.mean);
        expect(worst, name).toBeLessThan(most.worst);
        // Where a wall has just gone, the glow behind it is there at once.
        const hidden = before.map((one) => ({ ...one, wall: depthOf(0, sight) }));
        const shown = await lightsOf(last, { before: hidden, aSecond: pictures });
        const late = whole.map((light, pixel) => Math.abs(light - (shown[pixel] as number)));
        expect(sumOf(late) / sumOf(whole), name).toBeLessThan(most.late);
      }
    },
  );

  test.each([60, 120])('changes in all its pixels at once, at %i pictures a second', async (pictures) => {
    const from = [30, 50] as const;
    /** From one tenth of a second to the next, and how much of its light may be off. */
    const changes: Readonly<
      Record<string, readonly [most: number, (time: number) => readonly [Strewn, Looking]]>
    > = {
      'as it swells': [0.05, (time) => [fog(1.1 ** time), { width: 2e21, from }]],
      'as the picture goes along with it': [
        1e-3,
        (time) => [fog(1.13 ** time), { width: 1.4e21 * 1.13 ** time, from }],
      ],
      'as it cools': [0.02, (time) => [fog(1, 0.7 - 0.2 * time), { width: 1.4e21, from }]],
    };
    const [sight, many] = [sightIn(SMALL), pictures / 10];
    for (const [name, [most, at]] of Object.entries(changes)) {
      const seen = (step: number) => ({ ...lookAt(...at(step / many), SMALL), exposure: 3e10 });
      const before = Array.from({ length: many }, (_, step) => ({ seen: seen(step), sight }));
      const whole = coloursIn(await textOf(seen(many)));
      const joined = coloursIn(await textOf(seen(many), { before, aSecond: pictures }));
      // A full colour image can hold more channels than the engine allows arguments in a call.
      const brightest = whole.reduce((most, light) => Math.max(most, light), -Infinity);
      expect(brightest, name).toBeGreaterThan(0.2);
      const off = whole.map((light, one) => Math.abs(light - (joined[one] as number)));
      expect(sumOf(off) / sumOf(whole), name).toBeLessThan(most);
    }
  });

  test('is the same for the same plan, to the last bit', async () => {
    const [, swarm, [looking]] = SWARMS[0] as Row;
    const seen = lookAt({ swarms: [swarm] }, looking as Looking, SMALL);
    const once = await drawn(seen);
    expect(once.all).toBeGreaterThan(0);
    await drawn(bodyAt(0, 0));
    expect((await drawn(seen)).text).toBe(once.text);
  });
});

import { expect, test } from 'vitest';
import type { CloudOutside, SwarmOutside } from '../../contract/outside.ts';
import type { Window } from '../../contract/view.ts';
import { sightOf } from '../../engine/plan/eye.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import { ROOM } from '../../engine/plan/space.ts';
import { infallAt } from '../../engine/stages/space/infall.ts';
import { Laying } from '../../engine/stages/space/laying.ts';
import { lensOf } from '../../engine/stages/space/lens.ts';
import { Matters } from '../../engine/stages/space/matters.ts';
import { lights, lookAt, PERSPECTIVE } from '../brain/strewn.ts';

/* What the chip is told of the gas and the dust of a galaxy. */

const WINDOW: Window = {
  across: 1280,
  down: 720,
  quality: { across: 1280, down: 720, pictures: 60 },
  beat: 0,
};
const LOOKING = { width: 6e20, from: [-70, 40] as const };

const YEAR = 365;
const ARMS = {
  number: 2,
  pitch: 15,
  strength: 0.9,
  turn: { period: { days: 9 * YEAR, nanoseconds: 0 }, zero: { day: 40, nanoseconds: 0 } },
};
const gas = (name: string, seed: number, rest: Partial<CloudOutside>) => {
  return { name, look: 'gas', material: 'gas', seed, rags: 0.8, ...rest } as CloudOutside;
};
const DUST = gas('dust', 7, {
  dims: 0.6,
  spread: { disc: { radius: 5e20, half: 2e20, thick: 3e18, arms: ARMS } },
});
const GLOW = gas('glow', 8, {
  light: { watts: 1e36, kelvin: 9000 },
  spread: { disc: { radius: 4.6e20, half: 2.1e20, thick: 2e18, arms: ARMS } },
});
const ROUND = gas('round', 9, {
  light: { watts: 1e36, kelvin: 6000 },
  spread: { ball: { radius: 3e20, half: 1e20 } },
});

const STARS = lights({
  seed: 1,
  count: 1e9,
  spread: { disc: { radius: 5.2e20, half: 1.5e20, thick: 9e18 } },
});
const ARMED = lights({
  seed: 2,
  count: 1e8,
  spread: { disc: { radius: 4.9e20, half: 2e20, thick: 5e18, arms: { ...ARMS, pitch: 25 } } },
});
const FAR = lights({ seed: 3, count: 1e5, spread: { ball: { radius: 8e21, half: 3e21 } } });

test('rewinding restores each group and its billows after a different galaxy used the same storage', () => {
  const first = gas('infall', 17, {
    light: { watts: 1e36, kelvin: 9000 },
    spread: { disc: { radius: 5e20, half: 2e20, thick: 3e19 } },
    assembly: [{ share: 0.34 }],
  });
  const second = { ...first, seed: 18 };
  const initial = told([], [first, second]);
  const groups = [...infallAt(first.seed, 0.34), ...infallAt(second.seed, 0.34)];
  const bytes = initial.written.matters;
  expect(bytes.byteLength).toBe(ROOM.matters * 96 + groups.length * 48);
  const rows = new Uint32Array(bytes.buffer);
  const n = infallAt(first.seed, 0.34).length;
  expect(rows[23]).toBe(n);
  expect(rows[24 + 23]).toBe(8 * n + groups.length - n);
  for (const [i, group] of groups.entries()) {
    const [x, y, z] = new Float32Array(bytes.buffer, ROOM.matters * 96 + i * 48, 3);
    expect([x, y, z]).toEqual(group.centre.map(Math.fround));
  }
  const reused = told([], [DUST, GLOW, ROUND]);
  told([], [first, second], undefined, reused);
  expect(reused.written).toEqual(initial.written);
  told([], [DUST], undefined, reused);
  expect(reused.written).toEqual(told([], [DUST]).written);
});

test('both dust columns follow stars in their own rotating bands and clear on leaving the disc', () => {
  const broad = gas('broad', 11, { dims: 0.3, spread: { disc: { radius: 5e20, half: 2e20, thick: 6e18 } } });
  const laid = new Laying();
  const use = (clouds: CloudOutside[]) => {
    const seen = lookAt({ swarms: [STARS], clouds }, LOOKING, WINDOW);
    const eye = {
      pixels: [1280, 720],
      perspective: PERSPECTIVE,
      reach: [8 / 9, 0.5],
      drawn: 0,
      inked: 0,
    } as const;
    laid.take(seen.strewn, seen.width, lensOf(eye, seen.exposure));
  };
  use([broad, DUST]);
  const data = laid.swarms.real;
  expect(data[46]).toBeCloseTo(5.2 / 5);
  expect(data[45]).toBeCloseTo(ARMS.strength);
  expect(data[19]).toBeGreaterThan(0);
  expect((data[27] as number) / (data[19] as number)).toBeCloseTo(Math.log(0.4) / Math.log(0.7));
  expect((data[23] as number) / (data[31] as number)).toBeCloseTo(2);
  expect(laid.bands.real[7]).toBe(ARMS.number);
  use([]);
  expect([data[19], data[23], data[27], data[31], data[45], data[46], data[47]]).toEqual(Array(7).fill(0));
  expect(laid.bands.real[7]).toBe(0);
});

test('the billows of gas stay as they are, whatever stars and other gas there are beside it', () => {
  const alone = billowsOf([], [DUST, GLOW], 'dust');
  expect(alone.torn).toBeGreaterThan(0);
  for (const swarms of [[STARS], [STARS, ARMED], [ARMED, STARS, FAR], [FAR]]) {
    for (const clouds of [
      [DUST, GLOW],
      [DUST, GLOW, ROUND],
      [ROUND, DUST, GLOW],
    ]) {
      const beside = billowsOf(swarms, clouds, 'dust');
      expect(beside.pattern).toEqual(alone.pattern);
      expect(beside.torn).toBe(alone.torn);
      // How the billows are laid along the arms: how fast those wind, how far they have gone round, where they start, and
      // how far out an arm crosses longitude 0.
      expect(beside.wound).toEqual(alone.wound.map((part) => expect.closeTo(part, 5)));
    }
  }
});

test('gas without arms has billows of its own, as wide as itself, and gas in arms does not take them', () => {
  const alone = billowsOf([], [ROUND], 'round');
  expect(alone.wound[0]).toBe(0);
  for (const clouds of [
    [ROUND, DUST],
    [DUST, GLOW, ROUND],
  ]) {
    const beside = billowsOf([STARS, FAR], clouds, 'round');
    expect(beside.even).toBeCloseTo(alone.even, 5);
    expect(beside.pattern).toEqual(alone.pattern);
  }
});

test('of several gases without arms the widest gives the measure, whichever comes first', () => {
  const small = gas('small', 11, {
    light: { watts: 1e35, kelvin: 6000 },
    spread: { ball: { radius: 3e19, half: 1e19 } },
  });
  const alone = billowsOf([], [ROUND], 'round');
  for (const clouds of [
    [small, ROUND],
    [ROUND, small],
  ]) {
    expect(billowsOf([], clouds, 'round').even).toBeCloseTo(alone.even, 5);
  }
});

test('what stands for many small things round something leaves no glow', () => {
  const crowds = {
    ...lights({ seed: 4, count: 1e5, spread: { ball: { radius: 1e20, half: 2e19 } } }),
    each: {
      is: 'crowd',
      radius: { least: 1e16, most: 2e16 },
      light: { watts: { least: 1e30, most: 1e33 }, kelvin: { least: 8000, most: 16_000 } },
    },
  } as SwarmOutside;
  expect(told([STARS, crowds], []).count.matters).toBe(1);
  expect(told([crowds], []).count).toEqual({ things: 0, matters: 0 });
});

test('a galaxy that holds itself back is as bright as before while all the rest of the picture grows brighter', () => {
  const brightOf = (drawn?: Drawn) => told([STARS], [DUST, GLOW], drawn).stand?.bright ?? 0;
  const bright = brightOf();
  expect(bright).toBeGreaterThan(0);
  expect(brightOf({ times: 8, lit: 1 }) / bright).toBeCloseTo(8, 5);
  expect(brightOf({ times: 8, lit: 1 / 8 }) / bright).toBeCloseTo(1, 5);
});

interface Drawn {
  /** How many times as bright the picture is. */
  readonly times: number;
  /** With how much of its light the galaxy is drawn. */
  readonly lit: number;
}

function told(
  swarms: readonly SwarmOutside[],
  clouds: readonly CloudOutside[],
  { times, lit }: Drawn = { times: 1, lit: 1 },
  matters = new Matters(),
): Matters {
  const seen = lookAt({ swarms, clouds }, LOOKING, WINDOW);
  const { width } = seen;
  const exposure = seen.exposure * times;
  const strewn = seen.strewn.map((thing) => ({
    ...thing,
    swarms: thing.swarms.map((swarm) => ({ ...swarm, left: swarm.left * lit })),
    clouds: thing.clouds.map((cloud) => ({ ...cloud, lit: cloud.lit * lit })),
  }));
  const { across, down } = WINDOW.quality;
  const empty = { things: [], lands: [] };
  const plan = { window: WINDOW, eye: { perspective: PERSPECTIVE }, ...empty, exposure, width, strewn };
  const sight = sightOf(plan as unknown as Plan, [across, down]);
  matters.take(strewn, width, sight, lensOf(sight, exposure));
  return matters;
}

/** What the chip is told of the billows of one of the clouds. `glow.wgsl` says what stands where. */
function billowsOf(swarms: readonly SwarmOutside[], clouds: readonly CloudOutside[], name: string) {
  const { written } = told(swarms, clouds);
  const [things, matters] = [written.things, written.matters].map(
    ({ buffer, byteOffset, byteLength }) => new Float32Array(buffer, byteOffset, byteLength / 4),
  ) as [Float32Array, Float32Array];
  const lit = swarms.length;
  const at = 24 * (lit + clouds.findIndex((one) => one.name === name));
  const radius = things[24] as number;
  return {
    pattern: [...matters.subarray(at + 4, at + 8)],
    torn: matters[at + 14] as number,
    // Lengths are told in shares of the greatest radius of all, so they are taken back to widths here.
    wound: [things[21], things[22], things[23], (things[25] as number) * radius] as number[],
    even: (things[26] as number) * radius,
  };
}

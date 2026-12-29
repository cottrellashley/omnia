import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { AxesSeen, Plan, Spot } from '../../engine/plan/plan.ts';
import { colourOfLook } from '../../kit/looks/looks.ts';
import type { OpenPage, PinnedBrowser } from '../../tools/browser/browser.ts';
import { ballAt, ballWith, lampAt, planByHand, SIDE } from './by-hand.ts';
import { startBrowser } from './kept.ts';

/* What whole bodies look like from space, drawn on the software chip. */

/** How long the software chip may take to build all that draws, on a busy machine, in milliseconds. */
const PATIENCE = 60_000;

let browser: PinnedBrowser;
let open: OpenPage;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  open = await browser.open('tests/draw/page/index.html', { width: SIDE, height: SIDE });
  await open.page.waitForFunction(() => 'drawing' in globalThis);
}, PATIENCE);
afterAll(() => browser?.close());

type Light = readonly number[];

/** North is at the top, and the ground is turned a little, so that no body shows the seam of its patterns alone. */
const AXES: AxesSeen = [
  [0.8, 0, -0.6],
  [0.6, 0, 0.8],
  [0, 1, 0],
];

/** The light that comes from the discs of some bodies, pixel by pixel. Light is drawn as it is, and never softened. */
async function lightFrom(plan: Plan): Promise<Light[][]> {
  await open.page.evaluate((plan) => globalThis.drawing.draw(plan, { style: { bright: 1 } }), plan);
  const { data } = PNG.sync.read(await open.page.screenshot());
  expect(open.faults).toEqual([]);
  const asLight = (shown: number) => {
    return shown <= 0.04045 ? shown / 12.92 : ((shown + 0.055) / 1.055) ** 2.4;
  };
  return plan.things.map(({ at: [right, up], radius }) => {
    const pixels: Light[] = [];
    for (let at = 0; at < SIDE * SIDE; at += 1) {
      const across = ((at % SIDE) + 0.5) / SIDE - 0.5 - right;
      const down = (Math.floor(at / SIDE) + 0.5) / SIDE - 0.5 + up;
      if (Math.hypot(across, down) > 0.98 * radius) continue;
      pixels.push([0, 1, 2].map((part) => asLight((data[4 * at + part] ?? 0) / 255)));
    }
    return pixels;
  });
}

function meanOf(pixels: readonly Light[]): Light {
  return [0, 1, 2].map((part) => pixels.reduce((sum, one) => sum + (one[part] ?? 0), 0) / pixels.length);
}

/** The looks of bodies that are seen whole from space. They stand in rows of four. */
const LOOKS = [
  'bare rock',
  'red dust',
  'banded gas',
  'pale gas',
  'blue gas',
  'hazy gas',
  'thick cloud',
  'orange haze',
  'sulphur',
  'grey ice',
  'glowing cloud',
  'white cloud',
];

/** Two that throw back less light than any of these: a black crust, and deep water. */
const DARK_LOOKS = ['cooling crust', 'green sea'];

test('a body has the same colour as a ball and as a point of light', { timeout: PATIENCE }, async () => {
  const looks = [...LOOKS, ...DARK_LOOKS];
  const things = looks.map((look, at) => {
    const middle: Spot = [((at % 4) - 1.5) / 4, (1.5 - Math.floor(at / 4)) / 4, 0];
    return ballWith(ballAt(`body ${at}`, middle, 0.115), { look, axes: AXES });
  });
  // The lamp stands far to one side of the picture, so that its own glare does not lie over the bodies.
  const lamps = [lampAt('sun', [0, 2000, 10_000], 40)];
  for (const [at, pixels] of (await lightFrom(planByHand({ things, lamps }))).entries()) {
    const look = looks[at] as string;
    const mean = meanOf(pixels);
    const most = Math.max(...mean);
    expect(most, look).toBeGreaterThan(DARK_LOOKS.includes(look) ? 0.04 : 0.08);
    // A point is bright, so its colour is told a little paler than that of the ball.
    for (const [part, afar] of colourOfLook(look).entries()) {
      expect((mean[part] ?? 0) / most, look).toBeLessThan(afar + 0.04);
      expect((mean[part] ?? 0) / most, look).toBeGreaterThan(afar - 0.22);
    }
  }
});

/** One body that fills the picture, from four sides, a quarter of a turn apart. */
async function roundAbout(look: string, light?: { watts: number; kelvin: number }): Promise<Light[][]> {
  const sides: Light[][] = [];
  for (const [cos, sin] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ] as const) {
    const axes = [0, 1, 2].map((row) => {
      const [along = 0, beside = 0, up = 0] = AXES[row] ?? [];
      return [cos * along - sin * beside, sin * along + cos * beside, up];
    }) as unknown as AxesSeen;
    const body = ballWith(ballAt(look, [0, 0, 0], 0.45), { look, axes, ...(light && { light }) });
    const lamps = light ? [] : [lampAt('lamp', [-50, 30, 80], 0.1)];
    sides.push(...(await lightFrom(planByHand({ things: [body], lamps }))));
  }
  return sides;
}

describe('the face of a star', { timeout: PATIENCE }, () => {
  const light = { watts: 1, kelvin: 5800 };
  /** How bright the middle of a side is in red, and which share of all sides has less than so much of that. */
  const spotsOn = (sides: readonly Light[][]) => {
    const [bright] = meanOf(
      sides.flatMap((pixels) => pixels.slice(0.45 * pixels.length, 0.55 * pixels.length)),
    );
    const all = sides.flat();
    return all.filter(([red = 0]) => red < 0.4 * (bright ?? 0)).length / all.length;
  };

  test('is dimmer and redder toward its edge, and has a few dark spots', async () => {
    const sides = await roundAbout('star', light);
    for (const pixels of sides) {
      const middle = meanOf(pixels.slice(0.45 * pixels.length, 0.55 * pixels.length));
      const edge = meanOf([...pixels.slice(0, 2000), ...pixels.slice(-2000)]);
      const [bright, dim] = [middle[0] ?? 0, edge[0] ?? 0];
      expect(dim).toBeLessThan(0.8 * bright);
      expect((edge[2] ?? 1) / dim).toBeLessThan((middle[2] ?? 0) / bright);
    }
    expect(spotsOn(sides)).toBeGreaterThan(0.0003);
    expect(spotsOn(sides)).toBeLessThan(0.02);
  });

  test('has more spots and is redder where the star is young', async () => {
    const [grown, young] = [await roundAbout('star', light), await roundAbout('young star', light)];
    expect(spotsOn(young)).toBeGreaterThan(3 * spotsOn(grown));
    const [redOf, greenOf] = [0, 1].map((part) => (sides: Light[][]) => meanOf(sides.flat())[part] ?? 0) as [
      (sides: Light[][]) => number,
      (sides: Light[][]) => number,
    ];
    expect(greenOf(young) / redOf(young)).toBeLessThan((0.95 * greenOf(grown)) / redOf(grown));
  });

  test('is red where the star is cool, golden where it is as hot as ours, and blue without any spot where it is hot', async () => {
    const faceOf = (kelvin: number) => roundAbout('star', { watts: 1, kelvin });
    const [cool, ours, hot] = [await faceOf(3000), await faceOf(5800), await faceOf(10_000)];
    const [cooler, golden, hotter] = [cool, ours, hot].map((sides) => {
      const [red = 0, green = 0, blue = 0] = meanOf(sides.flat());
      return { green: green / red, blue: blue / red };
    }) as [Tone, Tone, Tone];
    expect(cooler.green).toBeLessThan(0.7 * golden.green);
    expect(golden.blue).toBeLessThan(0.6);
    expect(hotter.blue).toBeGreaterThan(1.2);
    expect(hotter.green).toBeGreaterThan(1);
    expect(spotsOn(cool)).toBeGreaterThan(0.0003);
    expect(spotsOn(hot)).toBe(0);
    // Whatever is about as hot as ours has the very same face.
    expect(await faceOf(5600)).toEqual(ours);
  });
});

/** The green and the blue of a light, against its red. */
interface Tone {
  readonly green: number;
  readonly blue: number;
}

test(
  'land without plants has no green on it, and is otherwise like land that has them',
  async () => {
    const greens = (sides: readonly Light[][]) => {
      const all = sides.flat();
      return (
        all.filter(([red = 0, green = 0, blue = 0]) => green > 1.05 * red && green > blue).length / all.length
      );
    };
    const [grown, bare] = [await roundAbout('land'), await roundAbout('bare land')];
    expect(greens(grown)).toBeGreaterThan(0.03);
    expect(greens(bare)).toBeLessThan(0.001);
    const [lighter, darker] = [meanOf(bare.flat()), meanOf(grown.flat())];
    for (const part of [0, 1, 2]) {
      expect((lighter[part] ?? 0) / (darker[part] ?? 1)).toBeGreaterThan(0.8);
      expect((lighter[part] ?? 0) / (darker[part] ?? 1)).toBeLessThan(1.6);
    }
  },
  PATIENCE,
);

test(
  'a shallow sea is lighter and greener than a deep one, and darker than land',
  async () => {
    const [deep, shallow, land] = [
      await roundAbout('sea'),
      await roundAbout('shallow sea'),
      await roundAbout('land'),
    ].map((sides) => meanOf(sides.flat()));
    const [red = 0, green = 0, blue = 0] = shallow ?? [];
    expect(green).toBeGreaterThan(1.15 * (deep?.[1] ?? 1));
    expect(green / blue).toBeGreaterThan((1.05 * (deep?.[1] ?? 0)) / (deep?.[2] ?? 1));
    expect(red + green + blue).toBeLessThan((land ?? []).reduce((sum, part) => sum + part, 0));
  },
  PATIENCE,
);

test('smoke in the air makes noon dark, and is brown from space', { timeout: PATIENCE }, async () => {
  // The ground is the same for both: half rock and half sea. Only the air over it is another, and has come halfway.
  const atNoonUnder = async (look: string) => {
    const radius = 3000;
    const from = { look: 'bare rock', gone: 0.5 };
    const body = ballWith(ballAt(look, [0, 0, -radius], radius), { look, axes: AXES, from });
    const lamps = [lampAt('lamp', [0, 0, 100 * radius], 0.3 * radius)];
    const [ground = []] = await lightFrom(planByHand({ things: [body], lamps }));
    return meanOf(ground).reduce((sum, part) => sum + part, 0);
  };
  const [smoky, clear] = [await atNoonUnder('sea under smoke'), await atNoonUnder('sea')];
  expect(clear).toBeGreaterThan(0.01);
  expect(smoky).toBeLessThan(0.75 * clear);

  const [red = 0, green = 0, blue = 0] = meanOf((await roundAbout('sea under smoke')).flat());
  expect(red).toBeGreaterThan(1.05 * green);
  expect(green).toBeGreaterThan(1.05 * blue);
  const [, , skyBlue = 0] = meanOf((await roundAbout('sea')).flat());
  expect(blue).toBeLessThan(2 * skyBlue);
});

describe('the ground from close by', { timeout: PATIENCE }, () => {
  /** How bright the picture is at each place in its middle. The body is so many pictures wide in radius, and lit aslant. */
  const groundFrom = async (look: string, radius: number): Promise<number[]> => {
    const body = ballWith(ballAt(look, [0, 0, -radius], radius), { look, axes: AXES });
    const lamps = [lampAt('lamp', [-60 * radius, 40 * radius, 70 * radius], 0.3 * radius)];
    await open.page.evaluate(
      (plan) => globalThis.drawing.draw(plan, { style: { bright: 1 } }),
      planByHand({ things: [body], lamps }),
    );
    const { data } = PNG.sync.read(await open.page.screenshot());
    expect(open.faults).toEqual([]);
    return Array.from({ length: SIDE * SIDE }, (_, at) => (data[4 * at] ?? 0) + (data[4 * at + 1] ?? 0));
  };

  /** How much two pixels differ that lie four apart, as a share of how bright the picture is on the whole. */
  const roughnessOf = (ground: readonly number[]) => {
    const steps = ground.slice(4).map((one, at) => Math.abs(one - (ground[at] ?? 0)));
    return steps.reduce((sum, one) => sum + one, 0) / ground.reduce((sum, one) => sum + one, 0);
  };

  test('goes on however close somebody comes, and a plain ball stays plain', async () => {
    // So close that a moon as large as ours fills the picture with 600 metres of its ground.
    const radius = 3000;
    const plain = roughnessOf(await groundFrom('plain', radius));
    for (const look of ['bare rock', 'red dust', 'ice', 'sulphur', 'grey ice']) {
      expect(roughnessOf(await groundFrom(look, radius)), look).toBeGreaterThan(4 * plain);
    }
    expect(plain).toBeLessThan(0.005);
  });
});

import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { inkAt, lampsLit, PAINTS } from '../../kit/looks/themes.ts';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { chances } from '../brain/views.ts';
import type { Asked, Painted } from './drawn/page.ts';

/*
 * What the look makes of colours, of light and of steps in depth (docs/look.md). The chip is asked, and its answers are
 * held against what must always be true of them. No picture is drawn.
 */

let browser: PinnedBrowser;
let shown: OpenPage;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  shown = await browser.open('tests/kit/drawn/index.html', { width: 64, height: 64 });
  await shown.page.waitForFunction(() => 'look' in globalThis);
}, 60_000);
afterAll(() => browser?.close());

type Colour = readonly [red: number, green: number, blue: number];

async function ask(
  asked: Asked,
  questions: readonly (readonly number[])[],
  theme: Painted = 'ink',
): Promise<Colour[]> {
  const answers = await shown.page.evaluate(
    ({ asked, questions, theme }) => globalThis.look.ask(asked, questions, theme),
    { asked, questions, theme },
  );
  expect(shown.faults).toEqual([]);
  return answers.map(([red = 0, green = 0, blue = 0]) => [red, green, blue]);
}

/** How strong each line is, or the ink. Only the first number of these answers says anything. */
const strengths = async (asked: Asked, questions: readonly (readonly number[])[], theme?: Painted) => {
  return (await ask(asked, questions, theme)).map(([strength]) => strength);
};

const bright = ([red, green, blue]: Colour) => 0.3 * red + 0.55 * green + 0.15 * blue;

/** So many numbers from one to the other, both included. */
const between = (from: number, to: number, many: number) => {
  return Array.from({ length: many }, (_, nth) => from + ((to - from) * nth) / (many - 1));
};
const neverFalls = (numbers: readonly number[]) => {
  return numbers.every((each, nth) => nth === 0 || each >= (numbers[nth - 1] ?? 0) - 1e-6);
};

/** Colours that things have in nature. Nothing there throws back more than four fifths of the light, or none of it. */
const lots = chances(140n);
const colours = Array.from({ length: 1000 }, (): Colour => {
  const [red = 0, green = 0, blue = 0] = [0, 1, 2].map(() => 0.02 + 0.78 * lots.share() ** 2);
  return [red, green, blue];
});

/** The most that the paper gives to any part of a wash. */
const PAPER_ALONE = 0.055 * 0.95 + 1e-6;

describe('a wash', () => {
  test('keeps the hue of its colour, and is lighter', async () => {
    const washes = await ask('wash', colours);
    for (const [nth, colour] of colours.entries()) {
      const wash = washes[nth] as Colour;
      const [weakest, middle, strongest] = [0, 1, 2].sort((a, b) => (colour[a] ?? 0) - (colour[b] ?? 0));
      const at = (which = 0) => ({ was: colour[which] ?? 0, is: wash[which] ?? 0 });
      // Two parts that hardly differ may change places, because warm paper shines through.
      if (at(strongest).was - at(middle).was > 0.03) expect(at(strongest).is).toBeGreaterThan(at(middle).is);
      // Of a very full colour the weak parts fall away, and only the paper is left there.
      const isLeft = at(middle).is > PAPER_ALONE;
      if (isLeft && at(middle).was - at(weakest).was > 0.03) {
        expect(at(middle).is).toBeGreaterThan(at(weakest).is);
      }
      expect(bright(wash)).toBeGreaterThan(bright(colour));
    }
  });

  test('is fuller than its colour where the colour is dull', async () => {
    const dull = [0.1, 0.2, 0.4].map((grey): Colour => [grey * 1.2, grey, grey * 0.8]);
    for (const [nth, [red, , blue]] of (await ask('wash', dull)).entries()) {
      const [before = 0, , after = 1] = dull[nth] ?? [];
      expect(red / blue).toBeGreaterThan(before / after);
    }
  });
});

describe('light and shade', () => {
  /** One colour, from no light to all of it. The sky is open, the side is upright, and the lamp stands high. */
  const rising = between(0, 1, 101).map((falls) => [0.3, 0.3, 0.3, falls, 1, 0, 0.6]);

  test('shade is a cool colour, and never black and never grey', async () => {
    const asked = colours.flatMap((colour) => [0, 1].map((open) => [...colour, 0, open, 0, 0.6]));
    const [washes, shades] = [await ask('wash', colours), await ask('light', asked)];
    for (const [nth, shade] of shades.entries()) {
      const wash = washes[Math.floor(nth / 2)] as Colour;
      // What is as light as snow has a shade of its own, further down.
      if (Math.min(...wash) > 0.4) continue;
      const [red, green, blue] = shade.map((part, which) => part / (wash[which] ?? 1)) as unknown as Colour;
      expect(blue).toBeGreaterThan(1.5 * red);
      expect(green).toBeGreaterThan(red);
      expect(red).toBeGreaterThan(0.2);
    }
  });

  test('light comes in three steps, and more of it never makes a side darker', async () => {
    const told = (await ask('light', rising)).map(bright);
    expect(neverFalls(told)).toBe(true);
    const at = (falls: number) => told[Math.round(100 * falls)] ?? 0;
    for (const [from, to] of [
      [0, 0.1],
      [0.35, 0.41],
      [0.61, 1],
    ] as const) {
      expect(at(to)).toBeCloseTo(at(from), 4);
    }
    expect(at(0.38)).toBeGreaterThan(1.8 * at(0));
    expect(at(1)).toBeGreaterThan(1.2 * at(0.38));
  });

  test('snow goes softly from a pale cool shade to a white that the screen can still show', async () => {
    const snow: Colour = [0.8, 0.855, 0.91];
    const told = await ask(
      'light',
      between(0, 1, 101).map((falls) => [...snow, falls, 1, 1, 0.6]),
    );
    const steps = told.map(bright);
    expect(neverFalls(steps)).toBe(true);
    for (const [nth, step] of steps.entries()) expect(step - (steps[nth - 1] ?? step)).toBeLessThan(0.02);
    const [red, green, blue] = told[0] as Colour;
    expect(blue).toBeGreaterThan(green);
    expect(green).toBeGreaterThan(red);
    expect(blue).toBeLessThan(1.6 * red);
    expect(bright([red, green, blue])).toBeGreaterThan(0.5);
    expect(Math.max(...(told[100] as Colour))).toBeLessThan(1);
  });

  test('pale stone keeps the three steps', async () => {
    const stone: Colour = [0.62, 0.58, 0.52];
    const [aslant = 0, full = 0] = (
      await ask(
        'light',
        [0.38, 1].map((falls) => [...stone, falls, 1, 0, 0.6]),
      )
    ).map(bright);
    expect(full).toBeGreaterThan(1.2 * aslant);
  });

  test('what the lamp does not reach is as dark as a side that faces away from it', async () => {
    const [hidden, away] = [
      await ask(
        'light',
        colours.map((colour) => [...colour, 1, 1, 0, 0.6, 1]),
      ),
      await ask(
        'light',
        colours.map((colour) => [...colour, 0, 1, 0, 0.6]),
      ),
    ];
    expect(hidden).toEqual(away);
  });

  test('night is darker than the deepest shade of the day, and blue', async () => {
    const sides = [0, 1].flatMap((falls) =>
      [0, 1].flatMap((open) => [-1, 0, 1].map((up) => [falls, open, up])),
    );
    const [days, nights] = [
      await ask(
        'light',
        sides.map((side) => [0.3, 0.3, 0.3, ...side, 0.6]),
      ),
      await ask(
        'light',
        sides.map((side) => [0.3, 0.3, 0.3, ...side, -0.1]),
      ),
    ];
    for (const [nth, night] of nights.entries()) {
      expect(bright(night)).toBeLessThan(bright(days[nth] as Colour));
      expect(night[2]).toBeGreaterThan(1.8 * night[0]);
      expect(bright(night)).toBeGreaterThan(0.02);
    }
  });
});

describe.for(Object.keys(PAINTS) as Painted[])('the theme %s', (theme) => {
  /** One grey side in the light of each hour, from no light to all of it. Beside it lies the same side at night. */
  const sides = (rise: number) => between(0, 1, 101).map((falls) => [0.3, 0.3, 0.3, falls, 1, 0, rise]);

  test('changes hues, and never how light a thing is beside another', async () => {
    // Things have one set of colours to be drawn to, and the ground has another. Neither may make its wash lighter.
    const asked = [1, 0].map((stands) => colours.map((colour) => [...colour, stands]));
    const [things = [], ground = []] = [
      await ask('wash', asked[0] ?? [], theme),
      await ask('wash', asked[1] ?? [], theme),
    ];
    const greys = await ask(
      'wash',
      colours.map((colour) => [bright(colour), bright(colour), bright(colour), 1]),
      theme,
    );
    for (const [nth, thing] of things.entries()) {
      expect(bright(thing)).toBeCloseTo(bright(ground[nth] as Colour), 4);
      expect(bright(greys[nth] as Colour)).toBeGreaterThan(0);
    }
  });

  test('is never darker where more light falls, and darker at night than in full light', async () => {
    const [days, nights] = [await ask('light', sides(0.6), theme), await ask('light', sides(-0.1), theme)];
    expect(neverFalls(days.map(bright))).toBe(true);
    expect(Math.max(...nights.map(bright))).toBeLessThan(0.5 * Math.max(...days.map(bright)));
    expect(Math.min(...nights.map(bright))).toBeGreaterThan(0.01);
  });

  test('has ink that stands out from the washes of the night as well', async () => {
    const hours = between(-0.1, 0.4, 51);
    const inks = await ask(
      'ink',
      hours.map((rise) => [rise]),
      theme,
    );
    for (const [nth, ink] of inks.entries()) {
      const own = inkAt(hours[nth] ?? 0, PAINTS[theme]);
      for (const [part, light] of own.entries()) expect(ink[part]).toBeCloseTo(light, 5);
    }
    const nights = (await ask('light', sides(-0.1), theme)).map(bright);
    const ink = bright(inks[0] as Colour);
    expect(ink < 0.4 * Math.min(...nights) || ink > 2 * Math.max(...nights)).toBe(true);
  });

  test('has its lamps lit by night, as many as the engine counts on', async () => {
    const hours = between(-0.1, 0.4, 51);
    const [first, ...lit] = await strengths(
      'lamps',
      hours.map((rise) => [rise]),
      theme,
    );
    expect(first).toBe(1);
    for (const [nth, one] of lit.entries()) {
      expect(one).toBeCloseTo(lampsLit(hours[nth + 1] ?? 0, PAINTS[theme]), 5);
    }
  });

  test('has water that is lighter in its light strokes, and never black', async () => {
    const [deep, light] = (await ask(
      'water',
      [
        [-0.5, 0, 0],
        [0.5, 0.5, 0],
      ],
      theme,
    )) as [Colour, Colour];
    expect(bright(light)).toBeGreaterThan(1.4 * bright(deep));
    expect(bright(deep)).toBeGreaterThan(0.005);
  });
});

describe('a line', () => {
  /** How wide a pixel is, in metres, from one brick to a whole region. */
  const pixels = Array.from({ length: 24 }, (_, nth) => 0.0002 * 2 ** nth);

  test('comes with a step in depth, and never goes with a greater one', async () => {
    for (const pixel of pixels) {
      const steps = Array.from({ length: 200 }, (_, nth) => 0.2 * pixel * 1.06 ** nth);
      const lines = await strengths(
        'edge',
        steps.map((step) => [step, pixel]),
      );
      expect(neverFalls(lines)).toBe(true);
      expect(lines[0]).toBe(0);
      expect(lines.at(-1)).toBeCloseTo(0.9, 4);
    }
  });

  test('lies along no even slope, however steep it is and however far off', async () => {
    // From one pixel to the next a wall runs away from the eye by as much as a pixel is wide, and the ground as well.
    const slopes = pixels.map((pixel) => [1.2 * pixel, pixel]);
    expect(await strengths('edge', slopes)).toEqual(pixels.map(() => 0));
  });

  test('shows a smaller step from closer by', async () => {
    const across = (metres: number) => metres / 1700;
    const lines = await strengths('edge', [
      // A step of 16 mm, as between a brick and its joint, from close by and from as far as the whole house shows.
      [0.0163, across(1.5)],
      [0.0163, across(60)],
      // A kerb of a roof, 65 cm high.
      [0.65, across(60)],
      [0.65, across(2150)],
    ]);
    expect(lines[0]).toBeGreaterThan(0.6);
    expect(lines[1]).toBe(0);
    expect(lines[2]).toBeGreaterThan(0.6);
    expect(lines[3]).toBe(0);
  });

  test('comes where two sides of a thing meet, and not where it bends a little', async () => {
    const angles = between(0, 180, 181).map((degrees) => [(degrees * Math.PI) / 180]);
    const lines = await strengths('fold', angles);
    expect(neverFalls(lines)).toBe(true);
    expect(lines[30]).toBe(0);
    expect(lines[90]).toBeCloseTo(0.65, 4);
  });

  test('goes where a house is only a few pixels large, and its outline is left', async () => {
    const folds = await strengths(
      'fold',
      [0.1, 1.5, 3, 5, 50].map((pixel) => [Math.PI / 2, pixel]),
    );
    expect(folds[0]).toBeGreaterThan(0.6);
    expect(folds[1]).toBe(folds[0]);
    expect(neverFalls(folds.toReversed())).toBe(true);
    expect(folds.slice(3)).toEqual([0, 0]);
  });
});

test('the ink of things is whole close by, and a fifth of that from far off', async () => {
  const across = Array.from({ length: 120 }, (_, nth) => 1000 * 1.03 ** nth);
  const inks = await strengths(
    'things',
    across.map((metres) => [metres]),
  );
  expect(neverFalls([...inks].reverse())).toBe(true);
  expect(inks[0]).toBeCloseTo(1, 5);
  expect(inks.at(-1)).toBeCloseTo(0.2, 5);
});

test('water is blue, paler at the shore, and darker far out', async () => {
  const [shore, near, far] = (await ask('water', [
    [0, 0, 1],
    [0, 0, 0.4],
    [0, 0, 0],
  ])) as [Colour, Colour, Colour];
  for (const [red, green, blue] of [shore, near, far]) {
    expect(green).toBeGreaterThan(red);
    expect(blue).toBeGreaterThan(green);
  }
  expect(bright(shore)).toBeGreaterThan(bright(near));
  expect(bright(near)).toBeGreaterThan(bright(far));
});

describe('land that plants grow on', () => {
  // As the satellite saw them: a wood in summer, fields, a town, a desert and snow.
  const seen = {
    wood: [0.028, 0.046, 0.026],
    fields: [0.07, 0.085, 0.045],
    town: [0.13, 0.125, 0.11],
    desert: [0.42, 0.31, 0.2],
    snow: [0.85, 0.87, 0.9],
  } as const satisfies Record<string, Colour>;
  const names = Object.keys(seen) as (keyof typeof seen)[];
  const allOf = async (asked: Asked) => {
    const told = await ask(asked, Object.values(seen));
    return Object.fromEntries(names.map((name, nth) => [name, told[nth] as Colour])) as typeof seen;
  };

  test('is greener in its woods from space and in ink, and in ink its towns are warmer', async () => {
    const [space, ink] = [await allOf('from_space'), await allOf('in_ink')];
    for (const told of [space, ink]) expect(told.wood[1] / told.wood[2]).toBeGreaterThan(1.1 * (46 / 26));
    expect(space.wood[1] / space.wood[0]).toBeGreaterThan(46 / 28);
    expect(ink.town[0] / ink.town[2]).toBeGreaterThan(1.1 * (13 / 11));
  });

  test('is lighter where it is dark, and snow and sand stay nearly as they are', async () => {
    const [space, ink] = [await allOf('from_space'), await allOf('in_ink')];
    expect(bright(space.wood)).toBeGreaterThan(1.3 * bright(seen.wood));
    for (const told of [space, ink]) {
      expect(bright(told.snow) / bright(seen.snow)).toBeGreaterThan(0.99);
      expect(bright(told.snow) / bright(seen.snow)).toBeLessThan(1.11);
      expect(told.snow[0] / told.snow[2]).toBeCloseTo(85 / 90, 1);
    }
    expect(bright(space.desert) / bright(seen.desert)).toBeCloseTo(1, 1);
  });

  test('keeps what is lighter lighter, for every colour', async () => {
    const steps = between(0.002, 1, 60);
    for (const asked of ['from_space', 'in_ink'] as const) {
      for (const colour of [...Object.values(seen), ...colours.slice(0, 20)]) {
        const most = Math.max(...colour);
        const told = await ask(
          asked,
          steps.map((step) => colour.map((part) => (part / most) * step)),
        );
        expect(neverFalls(told.map(bright)), `${asked} of ${colour}`).toBe(true);
        for (const part of told.flat()) expect(part).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

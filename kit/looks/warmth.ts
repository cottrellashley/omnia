/*
 * The colour of the light that a hot body gives, by its warmth in kelvin. It follows from the law of Planck and from how
 * an eye takes in each colour, as the CIE wrote that down in 1931. The curves of the eye are the sums of bells that Wyman,
 * Sloan and Shirley fitted to them in 2013.
 */

export type Colour = readonly [red: number, green: number, blue: number];

/** The light that is shown as white: that of a clear day. */
const WHITE = 6000;

/** How many times as hot a body is as one whose light is white. */
export function warmthOf(kelvin: number): number {
  return kelvin / WHITE;
}

/** From the three curves of the eye to the red, green and blue of a screen, as the standard sRGB has it. */
const TO_SCREEN = [
  [3.2406, -1.5372, -0.4986],
  [-0.9689, 1.8758, 0.0415],
  [0.0557, -0.204, 1.057],
] as const;

/** One side of a bell may be wider than the other. */
const bell = (wave: number, high: number, middle: number, before: number, after: number) => {
  return high * Math.exp(-0.5 * ((wave - middle) / (wave < middle ? before : after)) ** 2);
};

/** What an eye takes in of a wave so many nanometres long. */
function seen(wave: number): Colour {
  return [
    bell(wave, 1.056, 599.8, 37.9, 31) +
      bell(wave, 0.362, 442, 16, 26.7) +
      bell(wave, -0.065, 501.1, 20.4, 26.2),
    bell(wave, 0.821, 568.8, 46.9, 40.5) + bell(wave, 0.286, 530.9, 16.3, 31.1),
    bell(wave, 1.217, 437, 11.8, 36) + bell(wave, 0.681, 459, 26, 13.8),
  ];
}

function onScreen(kelvin: number): Colour {
  const sum = [0, 0, 0];
  for (let wave = 380; wave <= 780; wave += 5) {
    const strength = (560 / wave) ** 5 / Math.expm1(1.438777e7 / (wave * kelvin));
    for (const [at, part] of seen(wave).entries()) sum[at] = (sum[at] ?? 0) + part * strength;
  }
  const [x = 0, y = 1, z = 0] = sum;
  const [red, green, blue] = TO_SCREEN.map(([a, b, c]) => Math.max(0, (a * x + b * y + c * z) / y));
  return [red ?? 0, green ?? 0, blue ?? 0];
}

const known = new Map<number, Colour>();

/** The colour of the light of a body, as bright to the eye as white light of 1. */
export function colourOfWarmth(kelvin: number): Colour {
  const before = known.get(kelvin);
  if (before) return before;
  const [white, own] = [onScreen(WHITE), onScreen(kelvin)];
  const [red, green, blue] = own.map((part, at) => part / (white[at] ?? 1)) as [number, number, number];
  const bright = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  const colour = [red / bright, green / bright, blue / bright] as const;
  // A lamp that warms up has another number in every picture. What was worked out for the last ones is let go.
  if (known.size > 64) known.clear();
  known.set(kelvin, colour);
  return colour;
}

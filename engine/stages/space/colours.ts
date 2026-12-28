/** Three amounts of light: red, green and blue. */
export type Colour = readonly [red: number, green: number, blue: number];

/**
 * The colour of something that glows by its heat, made so bright that an eye sees all of them as equally bright.
 *
 * Where these colours lie among all that an eye can see is a curve, fitted by B. Kim and others, "Design of advanced
 * color temperature control system for HDTV applications" (2002). Below 1,667 and above 25,000 kelvin they hardly change
 * any more, so its two ends stand for what lies beyond.
 */
export function colourOfHeat(kelvin: number): Colour {
  const heat = Math.min(25_000, Math.max(1_667, kelvin));
  const [a, b, c, d] =
    heat < 4_000
      ? [-0.2661239e9, -0.234358e6, 0.8776956e3, 0.17991]
      : [-3.0258469e9, 2.1070379e6, 0.2226347e3, 0.24039];
  const x = a / heat ** 3 + b / heat ** 2 + c / heat + d;
  const [e, f, g, h] =
    heat < 2_222
      ? [-1.1063814, -1.3481102, 2.18555832, -0.20219683]
      : heat < 4_000
        ? [-0.9549476, -1.37418593, 2.09137015, -0.16748867]
        : [3.081758, -5.8733867, 3.75112997, -0.37001483];
  const y = e * x ** 3 + f * x ** 2 + g * x + h;
  return onScreen(x / y, (1 - x - y) / y);
}

/** From what the eye takes in to the three lights of a screen (sRGB), which has no colour as deep as the deepest. */
function onScreen(wide: number, deep: number): Colour {
  return [
    Math.max(0, 3.2404542 * wide - 1.5371385 - 0.4985314 * deep),
    Math.max(0, -0.969266 * wide + 1.8760108 + 0.041556 * deep),
    Math.max(0, 0.0556434 * wide - 0.2040259 + 1.0572252 * deep),
  ];
}

/**
 * The colour of light that comes in a few pure colours, made as bright as that of `colourOfHeat`.
 *
 * What an eye takes in of each pure colour is a sum of a few humps, fitted by C. Wyman, P. Sloan and P. Shirley, "Simple
 * Analytic Approximations to the CIE XYZ Color Matching Functions" (2013).
 */
export function colourOfLines(lines: readonly { readonly metres: number; readonly share: number }[]): Colour {
  const [x, y, z] = [0, 1, 2].map((part) => {
    return lines.reduce((sum, { metres, share }) => sum + share * takenIn(metres * 1e9, part), 0);
  }) as [number, number, number];
  return onScreen(x / y, z / y);
}

/** For each of the three things that an eye takes in: how high each hump is, where it lies, and how wide to each side. */
const HUMPS = [
  [
    [1.056, 599.8, 37.9, 31],
    [0.362, 442, 16, 26.7],
    [-0.065, 501.1, 20.4, 26.2],
  ],
  [
    [0.821, 568.8, 46.9, 40.5],
    [0.286, 530.9, 16.3, 31.1],
  ],
  [
    [1.217, 437, 11.8, 36],
    [0.681, 459, 26, 13.8],
  ],
] as const;

function takenIn(nanometres: number, part: number): number {
  const humps = HUMPS[part] as readonly (readonly [number, number, number, number])[];
  return humps.reduce((sum, [high, middle, below, above]) => {
    const off = (nanometres - middle) / (nanometres < middle ? below : above);
    return sum + high * Math.exp((-off * off) / 2);
  }, 0);
}

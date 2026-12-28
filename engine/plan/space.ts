import type { AxesSeen, Spot, SwarmSeen } from './plan.ts';

/*
 * What the brain and the stage that draws deep space both go by: where the eye stands, how a point of light looks, and
 * how much there is room for on the chip.
 */

/** So much of each has room on the chip in one picture. Members are laid out 64 at a time, which is one eighth of a cell. */
export const ROOM = {
  things: 8,
  matters: 48,
  swarms: 32,
  bands: 256,
  cells: 4096,
  eighths: 8192,
  bodies: 1024,
} as const;

/** So many members are laid out together. */
export const TOGETHER = 64;

/**
 * The least light that a point needs to be seen, where 1 is the light of one whose middle is white. Nearly all galaxies of
 * a web are about as bright as each other, so there the least has to be more, or all of them would hardly show.
 */
export const FAINTEST = { star: 0.05, inWeb: 0.4 } as const;

/** A wisp of the gas in a web is seen while it has more than this share of the light of one in the middle of the picture. */
export const GAS_SEEN = 0.15;

/**
 * What lies in a web gets no brighter once it is nearer to the eye than this share of the way to the middle of the picture.
 * So none that passes the eye outshines all the others.
 */
export const NEAREST = 0.5;

/** One that is so many times brighter than that shows in its full light. Fainter ones fade, so that none comes at once. */
export const FULL = { star: 2, inWeb: 1.25 } as const;

/** How far the core of a point reaches, in pixels of a picture that is 720 pixels high. It is never less than one half. */
const CORE = 0.6;
const LEAST_CORE = 0.5;

/**
 * How bright the glare is in the middle of a point, against its core, and how far out it has fallen to an eighth of that,
 * in reaches of the core.
 */
export const GLARE = { bright: 0.012, reach: 3.6 } as const;

/** How far the core of a point reaches, in pixels, where the short side of the picture has so many of them. */
export function coreOf(short: number): number {
  return Math.max(LEAST_CORE, (CORE * short) / 720);
}

/**
 * How the members of a swarm are drawn that have a size: as a leaning disc where the look is `disc`, and as a soft glow
 * with any other. Of `crowd`, each stands for a great many things that are too far off to be seen one by one, and it melts
 * away before those as they come near.
 */
export const LOOKS = { disc: 'galaxies', crowd: 'crowds' } as const;

/** Whether the members of a web are neither galaxies nor crowds of them, but wisps of the gas that lies between those. */
export function isGasOfWeb({ look, spread, each }: SwarmSeen['rule']): boolean {
  return 'web' in spread && each.radius !== undefined && look !== LOOKS.disc && look !== LOOKS.crowd;
}

/** What shares out its light over so much that less than this arrives at any pixel is left out. */
export const THINNEST = 0.002;

/**
 * How bright an evenly lit sky is drawn, against a point. Both send the same light through a unit at the eye: the point
 * all of it, and the sky from all round.
 */
export function skyOf(short: number, perspective: number): number {
  const core = coreOf(short);
  // The light that a point gives to all pixels together, against that of its middle.
  const all = 2 * Math.PI * core * core * (1 + (GLARE.bright * GLARE.reach * GLARE.reach) / 2);
  return all * (perspective / short) ** 2;
}

/** Where the eye stands, along some axes that lie round a spot, and in shares of a radius. */
export function eyeFrom(
  axes: AxesSeen,
  [right, up, toward]: Spot,
  radius: number,
  perspective: number,
): Spot {
  const away = 1 / perspective - toward;
  const along = (axis: Spot) => (axis[2] * away - axis[0] * right - axis[1] * up) / radius;
  return [along(axes[0]), along(axes[1]), along(axes[2])];
}

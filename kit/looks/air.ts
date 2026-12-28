/**
 * The air that a look gives to a body. It is part of the look, as the colour of the ground is. Heights are in radii of
 * the body.
 */
export interface Air {
  /** How much of red, green and blue light it scatters on a way straight up. */
  readonly scatters: readonly [red: number, green: number, blue: number];
  /** The height over which it gets thinner by 2.718 times. */
  readonly high: number;
  /** How much of all light the haze in it scatters on a way straight up, and the height over which that gets thinner. */
  readonly haze: number;
  readonly hazeHigh: number;
  /** How cloudy it is, from 0 to 1. */
  readonly clouds: number;
}

/** Clear air, thin beside the body: a blue veil, a bright rim, and red where the lamp is low. */
export const CLEAR_AIR: Air = {
  scatters: [0.0135, 0.035, 0.093],
  high: 0.0016,
  haze: 0.007,
  hazeHigh: 0.0005,
  clouds: 0.5,
};

/** The thick and glowing air of a body that has not cooled yet. */
export const THICK_AIR: Air = {
  scatters: [0.16, 0.1, 0.06],
  high: 0.0045,
  haze: 0.12,
  hazeHigh: 0.002,
  clouds: 0,
};

/** The air between two looks: so much of the way from the one to the other. */
export function airBetween(from: Air | undefined, to: Air | undefined, gone: number): Air | undefined {
  if (from === to || gone >= 1) return to;
  const [one, other] = [from ?? thinned(to), to ?? thinned(from)];
  if (!one || !other) return undefined;
  const mix = (a: number, b: number) => a + (b - a) * gone;
  const [red, green, blue] = one.scatters;
  return {
    scatters: [mix(red, other.scatters[0]), mix(green, other.scatters[1]), mix(blue, other.scatters[2])],
    high: mix(one.high, other.high),
    haze: mix(one.haze, other.haze),
    hazeHigh: mix(one.hazeHigh, other.hazeHigh),
    clouds: mix(one.clouds, other.clouds),
  };
}

/** The same air with nothing in it, for a body that has none yet. */
function thinned(air: Air | undefined): Air | undefined {
  return air && { ...air, scatters: [0, 0, 0], haze: 0, clouds: 0 };
}

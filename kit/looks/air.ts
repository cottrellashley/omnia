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
  /**
   * How much light the smoke in that haze swallows on a way straight up. It takes blue light the most. Without it, there is
   * none.
   */
  readonly soot?: number;
  /** How cloudy it is, from 0 to 1. */
  readonly clouds: number;
}

/** Clear air, thin beside the body: a blue veil, a bright rim, and red where the lamp is low. */
export const CLEAR_AIR: Air = {
  scatters: [0.0135, 0.035, 0.093],
  high: 0.0016,
  haze: 0.007,
  hazeHigh: 0.0005,
  clouds: 1,
};

/** The thick and glowing air of a body that has not cooled yet. */
export const THICK_AIR: Air = {
  scatters: [0.16, 0.1, 0.06],
  high: 0.0045,
  haze: 0.12,
  hazeHigh: 0.002,
  clouds: 0,
};

/** The air over a crust that has only just closed. What was hazy in it has settled, and fumes rise from the cracks. */
export const FUMES: Air = {
  scatters: [0.03, 0.026, 0.022],
  high: 0.003,
  haze: 0.03,
  hazeHigh: 0.0012,
  clouds: 0,
};

/** Air without oxygen, with a thin haze in it that swallows blue: a pale veil, and a rim that is hardly blue. */
export const AIR_BEFORE_OXYGEN: Air = {
  scatters: [0.0135, 0.031, 0.044],
  high: 0.0018,
  haze: 0.016,
  hazeHigh: 0.0011,
  clouds: 1,
};

/** Clear air with so much smoke and dust high up in it that day is as dark as dusk, and the ground cannot be seen from space. */
export const AIR_FULL_OF_SMOKE: Air = {
  scatters: CLEAR_AIR.scatters,
  high: CLEAR_AIR.high,
  haze: 0.42,
  hazeHigh: 0.0018,
  soot: 0.62,
  clouds: 1,
};

/** Thin air with fine dust in it: hardly a veil, and a pale and dusty rim. */
export const DUSTY_AIR: Air = {
  scatters: [0.0012, 0.0016, 0.0026],
  high: 0.0033,
  haze: 0.022,
  hazeHigh: 0.0026,
  clouds: 0,
};

/** The haze over cloud that never opens. It lies low, and gives a soft and bright edge. */
export const HAZE_OVER_CLOUD: Air = {
  scatters: [0.016, 0.016, 0.015],
  high: 0.0014,
  haze: 0.05,
  hazeHigh: 0.0012,
  clouds: 0,
};

/** Haze as deep as a small body can hold it: orange below, and a thin blue veil far over that. */
export const DEEP_HAZE: Air = {
  scatters: [0.005, 0.008, 0.021],
  high: 0.017,
  haze: 0.036,
  hazeHigh: 0.006,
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
    soot: mix(one.soot ?? 0, other.soot ?? 0),
    clouds: mix(one.clouds, other.clouds),
  };
}

/** The same air with nothing in it, for a body that has none yet. */
function thinned(air: Air | undefined): Air | undefined {
  return air && { ...air, scatters: [0, 0, 0], haze: 0, soot: 0, clouds: 0 };
}

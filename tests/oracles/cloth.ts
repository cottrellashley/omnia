type Pair = readonly [number, number];

/*
 * A blind of cloth before a shop, found the slow way: a straight line goes out from a spot of the wall in small steps until
 * it meets the cloth. `met_cloth` in kit/looks/shops.wgsl works the same out at once. Lengths are in metres.
 */

/** Where the blind begins on the wall, half of how wide it is, how far it comes out, how far it falls, and its flap. */
export interface Blind {
  readonly top: number;
  readonly half: number;
  readonly out: number;
  readonly falls: number;
  readonly flap: number;
}

const STEPS = 4000;

/** What a line meets that goes out of the wall at a spot, counted from the middle of the shop, and moves so much a metre. */
export function metOfBlind(blind: Blind, [along, up]: Pair, way: Pair): 'slope' | 'flap' | undefined {
  for (let step = 0; step <= STEPS; step += 1) {
    const out = (step / STEPS) * blind.out;
    const high = up + out * way[1];
    const cloth = blind.top - (out / blind.out) * blind.falls;
    // Whoever starts over the cloth never meets it, because it falls and the line climbs.
    if (step === 0 && high > cloth) return undefined;
    if (high < cloth) continue;
    return Math.abs(along + out * way[0]) < blind.half ? 'slope' : undefined;
  }
  const aside = along + blind.out * way[0];
  const front = blind.top - blind.falls;
  // Its lower edge hangs in arcs of 30 cm.
  const long = blind.flap * (1 - 0.22 * (1 - Math.sqrt(Math.abs(Math.sin((Math.PI * aside) / 0.3)))));
  const hangs = up + blind.out * way[1];
  return Math.abs(aside) < blind.half && hangs < front && hangs > front - long ? 'flap' : undefined;
}

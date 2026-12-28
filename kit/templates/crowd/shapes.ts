/*
 * Shapes made of flat faces, for all that is there by the many: boats, cars, lamps and people. They stand here in metres,
 * and nothing in them knows of a chip.
 */

/** A place on a thing, in metres from its middle on the ground: to its right, ahead, and up. */
export type Corner = readonly [right: number, ahead: number, up: number];

/** How much of the light something throws back, for red, green and blue. */
export type Colour = readonly [red: number, green: number, blue: number];

/**
 * What a face shows. Of `own` paint each thing has a colour of its own. Every colour that is given stays the same for all
 * of them. A lamp is lit by night.
 */
export type Paint = 'own' | 'glass' | 'white lamp' | 'red lamp' | Colour;

/** What a face swings with as somebody walks. */
export type Limb = 'left leg' | 'right leg' | 'left arm' | 'right arm';

/** A flat face. Its corners go leftward round it for whoever looks at it. One of three corners gives its last one twice. */
export interface Face {
  readonly corners: readonly [Corner, Corner, Corner, Corner];
  readonly paint: Paint;
  readonly limb?: Limb;
}

export type Ring = readonly Corner[];

/** A colour that is written as a screen shows it, as the light that it throws back. */
export function colourOf(written: string): Colour {
  const part = (at: number) => {
    const shown = Number.parseInt(written.slice(at, at + 2), 16) / 255;
    return shown <= 0.040_45 ? shown / 12.92 : ((shown + 0.055) / 1.055) ** 2.4;
  };
  return [part(1), part(3), part(5)];
}

/** How far a level cut through a thing reaches: from its left to its right, and from its back to its front. */
export type Reach = readonly [left: number, right: number, back: number, front: number];

/** The corners of such a cut at some height, leftward round it as seen from above. */
export function level([left, right, back, front]: Reach, up: number): Ring {
  return [
    [left, back, up],
    [right, back, up],
    [right, front, up],
    [left, front, up],
  ];
}

/** The sides between two rings with as many corners, one over the other. */
export function sides(low: Ring, high: Ring, paint: Paint): readonly Face[] {
  return low.map((corner, at) => {
    const next = (at + 1) % low.length;
    return {
      corners: [corner, low[next] as Corner, high[next] as Corner, high[at] as Corner],
      paint,
    };
  });
}

/** Everything within a ring, in pieces of four corners. No corner of the ring may lie further in than its neighbours. */
export function within(ring: Ring, paint: Paint): readonly Face[] {
  const faces: Face[] = [];
  for (let at = 1; at < ring.length - 1; at += 2) {
    const [first, one, other] = [ring[0], ring[at], ring[at + 1]] as [Corner, Corner, Corner];
    faces.push({ corners: [first, one, other, ring[at + 2] ?? other], paint });
  }
  return faces;
}

/** A block that stands on nothing: its sides and its top. The eye looks down, so it never sees an underside. */
export function block(
  low: Reach,
  [from, to]: readonly [number, number],
  paint: Paint,
  { high = low, top = paint }: { readonly high?: Reach; readonly top?: Paint } = {},
): readonly Face[] {
  const [below, above] = [level(low, from), level(high, to)];
  return [...sides(below, above, paint), ...within(above, top)];
}

/** The same shape seen in a mirror that stands along its middle. */
export function mirrored(faces: readonly Face[]): readonly Face[] {
  const across = ([right, ahead, up]: Corner): Corner => [-right, ahead, up];
  return faces.map(({ corners: [one, two, three, four], ...face }) => ({
    ...face,
    corners: [across(two), across(one), across(four), across(three)],
  }));
}

/** The same faces as part of a limb. */
export function swinging(limb: Limb, faces: readonly Face[]): readonly Face[] {
  return faces.map((face) => ({ ...face, limb }));
}

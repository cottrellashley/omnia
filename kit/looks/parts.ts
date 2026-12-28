/*
 * The parts that everything of a sort has on this kit's drawings, whatever its style: every window has a pane, and every
 * flat roof may have a tank. A recipe can say of each what it is made of, so that a view that comes close to one leads into
 * that.
 */

/** Each name, and what somebody sees of such a part. */
export const PARTS = [
  { name: 'pane', shows: 'the glass of a window' },
  { name: 'rim', shows: 'the low wall round a flat roof' },
  { name: 'unit', shows: 'a house for lifts and stairs, or a piece of plant, on a flat roof' },
  { name: 'tank', shows: 'a water tank on legs, on a flat roof' },
] as const satisfies readonly { name: string; shows: string }[];

export type NameOfPart = (typeof PARTS)[number]['name'];

export const NAMES_OF_PARTS: readonly string[] = PARTS.map(({ name }) => name);

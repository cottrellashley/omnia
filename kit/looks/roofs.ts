import type { Colour } from '../../contract/buildings.ts';

/*
 * The sorts of roof that this kit can draw. A style of a town gives one of these names for the `look` of its roof. How the
 * roof is shaped, and its colour, come from the style and from the building.
 */

/**
 * Each name, what somebody sees of such a roof, and the colour that it has where nobody says one. The number of a sort is
 * its place in this list, so add at the end. There is room for eight. The next bit tells whether the building has its own dates.
 */
export const ROOFINGS = [
  { name: 'plain', shows: 'one even surface', colour: '#8b8880' },
  {
    name: 'gravel',
    shows: 'sheets of felt with their seams, patches of another age, and stains where water stood',
    colour: '#9f968a',
  },
  { name: 'tiles', shows: 'rows of clay tiles, each row over the one below it', colour: '#a4563c' },
  { name: 'shingles', shows: 'rows of thin slates or shingles, close to each other', colour: '#5a4a42' },
  { name: 'metal', shows: 'sheets of metal with a rib where two of them meet', colour: '#7d8a8c' },
  { name: 'grass', shows: 'a garden or a meadow', colour: '#6d7f45' },
  { name: 'thatch', shows: 'thick straw, combed downward', colour: '#a58f62' },
  { name: 'glass', shows: 'panes in a frame', colour: '#5c6b70' },
] as const satisfies readonly { name: string; shows: string; colour: Colour }[];

export type NameOfRoofing = (typeof ROOFINGS)[number]['name'];

/** What a name that is not on the list falls back to, on a roof that is flat and on one that slopes. */
export const USUAL_ROOFING: { readonly flat: NameOfRoofing; readonly sloping: NameOfRoofing } = {
  flat: 'gravel',
  sloping: 'tiles',
};

export function numberOfRoofing(name: string, isFlat: boolean): number {
  const at = ROOFINGS.findIndex((roofing) => roofing.name === name);
  return at < 0 ? numberOfRoofing(isFlat ? USUAL_ROOFING.flat : USUAL_ROOFING.sloping, isFlat) : at;
}

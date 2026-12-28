/*
 * The sorts of wall that this kit can draw. A style of a town gives one of these names for its `walls`. The colour of a
 * wall, how high its floors are and how wide its bays, come from the style too, so one sort serves many towns.
 */

/** Each name, and what somebody sees of such a wall. The number of a sort is its place in this list, so add at the end. */
export const WALLS = [
  { name: 'plain', shows: 'one even surface without a window' },
  { name: 'punched', shows: 'a solid wall, of brick or plaster, with a window cut into it in every bay' },
  {
    name: 'piers',
    shows: 'pillars of stone or brick from the street up to the roof, with windows between them',
  },
  { name: 'glass', shows: 'glass from floor to floor, held by thin frames' },
  { name: 'ribbon', shows: 'a band of glass for every floor, and a band of wall between one and the next' },
  { name: 'fins', shows: 'glass behind thin blades that stand upright and throw a shadow on it' },
  {
    name: 'slab',
    shows: 'a block of flats: the edge of every floor, and wide windows that lie back between them',
  },
  { name: 'works', shows: 'a workshop or a store: ribbed sheets, with a few windows high up' },
  { name: 'house', shows: 'the wall of a small house, with a few windows that lie far apart' },
  { name: 'mud', shows: 'clay or mud with rounded edges, and small dark openings' },
] as const;

export type NameOfWalls = (typeof WALLS)[number]['name'];

/** What a name that is not on the list falls back to. Its windows show only where the style has floors and bays. */
export const USUAL_WALLS: NameOfWalls = 'punched';

export function numberOfWalls(name: string): number {
  const at = WALLS.findIndex((walls) => walls.name === name);
  return at < 0 ? numberOfWalls(USUAL_WALLS) : at;
}

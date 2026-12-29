import type { Colour } from '../../contract/buildings.ts';

/*
 * The sorts of wall that this kit can draw. A style of a town gives one of these names for its `walls`. The colour of a
 * wall, how high its floors are and how wide its bays, come from the style too, so one sort serves many towns.
 */

/**
 * Each name, what somebody sees of such a wall, and the colour that it has where nobody says one. The number of a sort is
 * its place in this list, so add at the end. There is room for 16.
 */
export const WALLS = [
  { name: 'plain', shows: 'one even surface without a window', colour: '#b8b2a5' },
  {
    name: 'punched',
    shows: 'a solid wall, of brick or plaster, with a window cut into it in every bay',
    colour: '#a97a60',
  },
  {
    name: 'piers',
    shows: 'pillars of stone or brick from the street up to the roof, with windows between them',
    colour: '#c4b9a8',
  },
  { name: 'glass', shows: 'glass from floor to floor, held by thin frames', colour: '#4d5f68' },
  {
    name: 'ribbon',
    shows: 'a band of glass for every floor, and a band of wall between one and the next',
    colour: '#c9c5bc',
  },
  {
    name: 'fins',
    shows: 'glass behind thin blades that stand upright and throw a shadow on it',
    colour: '#8d8880',
  },
  {
    name: 'slab',
    shows: 'a block of flats: the edge of every floor, and wide windows that lie back between them',
    colour: '#bdb5a8',
  },
  {
    name: 'works',
    shows: 'a workshop or a store: ribbed sheets, with a few windows high up',
    colour: '#9c8f80',
  },
  {
    name: 'house',
    shows: 'the wall of a small house, with a few windows that lie far apart',
    colour: '#d9d4c9',
  },
  { name: 'mud', shows: 'clay or mud with rounded edges, and small dark openings', colour: '#b98f63' },
  {
    name: 'windowed',
    shows: 'a solid wall with a window in every bay and a door of wood, and nothing of a later age on it',
    colour: '#cbbb9c',
  },
  {
    name: 'timber',
    shows: 'posts, beams and braces of dark wood with plaster between them, and a window in every bay',
    colour: '#d6c6a4',
  },
  {
    name: 'parade',
    shows: 'a solid wall with a window in every bay, over a row of shops with wide panes',
    colour: '#cdbfa3',
  },
  { name: 'boarded', shows: 'vertical boards held by posts, with a slatted door', colour: '#795840' },
] as const satisfies readonly { name: string; shows: string; colour: Colour }[];

export type NameOfWalls = (typeof WALLS)[number]['name'];

/** What a name that is not on the list falls back to. Its windows show only where the style has floors and bays. */
export const USUAL_WALLS: NameOfWalls = 'punched';

export function numberOfWalls(name: string): number {
  const at = WALLS.findIndex((walls) => walls.name === name);
  return at < 0 ? numberOfWalls(USUAL_WALLS) : at;
}

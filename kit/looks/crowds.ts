/*
 * What this kit can put on a ground by the many: its trees, its cars, its boats and its people. A crowd of a ground gives
 * one of these names for its `look`. The cook reads this list too, so it holds no shader.
 */

export interface SortOfCrowd {
  readonly name: string;
  /** What somebody sees. */
  readonly shows: string;
  /** A tree is told with its own height and width. All else is as long, as wide and as high as this, in metres. */
  readonly measures: 'its own' | readonly [long: number, wide: number, high: number];
  /**
   * How large it counts, in metres. That says from which width on a picture draws it. What is thin counts for less than
   * it is high.
   */
  readonly counts?: number;
  /** How strongly it stirs up the water, from 0 to 1. Without this it leaves no foam. */
  readonly foam?: number;
  /** The light that it throws on the ground by night. */
  readonly light?: ThrownLight;
}

/** A light that falls on the ground. All lengths are in metres. */
export interface ThrownLight {
  /** Where the lamp is: to the right of the middle of its owner, ahead of that, and over the ground. */
  readonly lamp: readonly [right: number, ahead: number, high: number];
  /**
   * How far ahead the beam of a pair of lamps reaches, and only while its owner drives. Without this the light falls round
   * the spot that lies right under the lamp.
   */
  readonly beam?: number;
}

/** What a car throws ahead of it. */
const HEADLIGHTS: ThrownLight = { lamp: [0, 2.35, 0.65], beam: 17 };

/** The number of a sort is its place in this list, so add at the end. There is room for 16. */
export const CROWDS = [
  { name: 'broadleaf', shows: 'trees with a round crown', measures: 'its own' },
  { name: 'conifer', shows: 'trees that run to a point', measures: 'its own' },
  { name: 'car', shows: 'cars, cabs and vans', measures: [4.7, 1.85, 1.5], light: HEADLIGHTS },
  { name: 'lorry', shows: 'lorries', measures: [9, 2.5, 3.4], light: { lamp: [0, 4.5, 0.85], beam: 19 } },
  { name: 'bus', shows: 'buses', measures: [12, 2.55, 3.1], light: { lamp: [0, 6, 0.85], beam: 19 } },
  { name: 'lamp', shows: 'street lamps', measures: [0.3, 2.4, 9], counts: 4, light: { lamp: [-1.7, 0, 8] } },
  { name: 'ferry', shows: 'small ferries with two decks', measures: [27, 8, 7], foam: 1 },
  { name: 'great ferry', shows: 'large ferries that go both ways', measures: [92, 20, 18], foam: 0.75 },
  { name: 'tug', shows: 'tugs', measures: [26, 8.6, 8.4], foam: 0.8 },
  { name: 'barge', shows: 'flat boats with a load', measures: [76, 16, 4.6], foam: 0.35 },
  { name: 'yacht', shows: 'motor boats', measures: [15, 4.3, 3.1], foam: 1 },
  { name: 'sail', shows: 'sailing boats', measures: [11, 3.3, 14], counts: 11, foam: 0.35 },
  { name: 'person', shows: 'people on foot', measures: [0.5, 0.6, 1.75], counts: 1 },
  {
    name: 'car or cab',
    shows: 'cars, every sixth of them a yellow cab, with a bus here and there',
    measures: [4.7, 1.85, 1.5],
    light: HEADLIGHTS,
  },
] as const satisfies readonly SortOfCrowd[];

export type NameOfCrowd = (typeof CROWDS)[number]['name'];

/** The number of a sort, or nothing for a name that is not on the list. Nobody draws those. */
export function numberOfCrowd(name: string): number | undefined {
  const at = CROWDS.findIndex((crowd) => crowd.name === name);
  return at < 0 ? undefined : at;
}

export function sortOfCrowd(look: number): SortOfCrowd | undefined {
  return CROWDS[look];
}

/** How large one of a sort counts, in metres, where it is not told with a size of its own. */
export function sizeOfSort({ measures, counts }: SortOfCrowd): number {
  return counts ?? (measures === 'its own' ? 0 : Math.max(...measures));
}

/** How high they are, in metres, by their number. */
export function heightOfCrowd(look: number): number {
  const measures = sortOfCrowd(look)?.measures;
  return measures === undefined || measures === 'its own' ? 0 : measures[2];
}

/** How large one of that look is, as `sizeOfSort` has it. */
export function sizeOfCrowd(look: number): number {
  const sort = sortOfCrowd(look);
  return sort ? sizeOfSort(sort) : 0;
}

/** Whether it is a lamp of a street, which lights the ground round its foot. */
export function isStreetLamp(look: number): boolean {
  const light = sortOfCrowd(look)?.light;
  return light !== undefined && light.beam === undefined;
}

/** Whatever goes along a line turns as if it had one axle so far before its middle, and one as far behind it, in lengths. */
export const AXLE = 0.3;
/** The foam of a boat that stirs up the water as strongly as any reaches so many lengths of it past its stern. */
export const TRAILS = 4.6;

/** How far along its line one of a sort shows behind its middle, and how far before it, in metres. */
export function showsAlong({ measures, foam = 0 }: SortOfCrowd): readonly [behind: number, before: number] {
  if (measures === 'its own') return [0, 0];
  const [long] = measures;
  // The wave at the bow of a boat lies a little before it. A place on the foam is turned by the line 1 m to both sides.
  return foam > 0 ? [(0.5 + TRAILS * foam) * long + 1, 0.6 * long + 1] : [AXLE * long, AXLE * long];
}

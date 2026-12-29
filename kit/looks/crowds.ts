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
  /** How strongly a boat stirs up the water, from 0 to 1. What has none here stands on dry ground. */
  readonly foam?: number;
  /** The light that it throws on the ground by night. */
  readonly light?: ThrownLight;
  /**
   * From so many pixels on, along its longest side, it is drawn with the shape that it has close by. Without this it is 48.
   * What has many thin parts begins later.
   */
  readonly closeFrom?: number;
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

/**
 * The number of a sort is its place in this list, so add at the end. There is room for 64. What each plant looks like stands
 * in `plants.ts`, by the same name.
 */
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
  {
    name: 'cart',
    shows: 'carts with one horse and wagons with two, each with its load',
    measures: [6, 1.8, 2.2],
    closeFrom: 110,
  },
  {
    name: 'coach',
    shows: 'closed coaches with two horses, and open chaises with one',
    measures: [5.8, 1.7, 2.6],
    closeFrom: 110,
  },
  { name: 'rider', shows: 'people on horses', measures: [2.5, 0.75, 2.5] },
  {
    name: 'omnibus',
    shows: 'long coaches for many, with two horses',
    measures: [8.2, 1.95, 3],
    closeFrom: 150,
  },
  {
    name: 'horse car',
    shows: 'cars on rails, with two horses',
    measures: [9.6, 2.1, 2.9],
    closeFrom: 170,
  },
  {
    name: 'gas lamp',
    shows: 'street lamps with a flame behind glass',
    measures: [0.35, 0.4, 3.6],
    counts: 2,
    light: { lamp: [0, 0, 3.2] },
  },
  {
    name: 'person in breeches or gown',
    shows: 'people on foot, the men in breeches and with broad hats, the women in long gowns',
    measures: [0.65, 0.65, 1.75],
    counts: 1,
  },
  {
    name: 'person in tall hat or bonnet',
    shows: 'people on foot, the men with tall hats, round hats and caps, the women in wide skirts',
    measures: [0.6, 0.7, 1.8],
    counts: 1,
  },
  {
    name: 'person in soft hat',
    shows: 'people on foot, nearly all with hats, in coats that come down to the knee',
    measures: [0.5, 0.6, 1.8],
    counts: 1,
  },
  {
    name: 'early car',
    shows: 'high and narrow cars on wheels with spokes, open or closed, and small vans',
    measures: [3.4, 1.7, 1.95],
    closeFrom: 80,
    light: { lamp: [0, 1.5, 1], beam: 11 },
  },
  {
    name: 'streetcar',
    shows: 'electric cars on rails',
    measures: [11, 2.5, 3.1],
    closeFrom: 90,
    light: { lamp: [0, 5.6, 1.1], beam: 15 },
  },
  {
    name: 'sailing ship',
    shows: 'ships, brigs and schooners with their sails set',
    measures: [42, 14, 33],
    closeFrom: 150,
    foam: 0.3,
  },
  {
    name: 'ship at rest',
    shows: 'the same ships with their sails rolled up, for those that lie at a pier',
    measures: [42, 14, 33],
    closeFrom: 150,
    foam: 0,
  },
  {
    name: 'sloop',
    shows: 'broad boats with one mast and one large sail',
    measures: [24, 9, 27],
    closeFrom: 120,
    foam: 0.35,
  },
  {
    name: 'steamboat',
    shows: 'long white boats with a wheel on each side',
    measures: [74, 18.8, 17],
    closeFrom: 150,
    foam: 1,
  },
  {
    name: 'steam ferry',
    shows: 'ferries with a wheel on each side, which go both ways',
    measures: [50, 17.6, 15],
    closeFrom: 150,
    foam: 0.8,
  },
  {
    name: 'canoe',
    shows: 'boats cut out of one trunk, with three who paddle',
    measures: [7.4, 1.3, 1.25],
    counts: 5,
    closeFrom: 110,
    foam: 0.12,
  },
  {
    name: 'liner',
    shows: 'ships that carry people over an ocean, with four funnels',
    measures: [220, 25, 52],
    closeFrom: 260,
    foam: 0.7,
  },
  { name: 'palm', shows: 'palms, with long feathered leaves on a slender stem', measures: 'its own' },
  { name: 'tree fern', shows: 'ferns on a stem as high as a tree', measures: 'its own' },
  { name: 'cycad', shows: 'low thick stems with a crown of stiff feathered leaves', measures: 'its own' },
  { name: 'fern', shows: 'ferns on the ground', measures: 'its own' },
  { name: 'tussock', shows: 'tufts of grass', measures: 'its own' },
  { name: 'scale tree', shows: 'poles with scales, which fork at the top', measures: 'its own' },
  { name: 'giant horsetail', shows: 'horsetails as high as trees', measures: 'its own' },
  { name: 'araucaria', shows: 'tall trees with rings of needled branches', measures: 'its own' },
  { name: 'umbrella tree', shows: 'trees with a flat crown', measures: 'its own' },
  { name: 'cactus', shows: 'cactuses with arms', measures: 'its own' },
  {
    name: 'rain forest tree',
    shows: 'very high trees with a small crown and broad roots',
    measures: 'its own',
  },
  { name: 'bush', shows: 'bushes that keep their leaves', measures: 'its own' },
  { name: 'ginkgo', shows: 'ginkgos, with leaves like fans', measures: 'its own' },
  { name: 'moss cushion', shows: 'cushions of moss', measures: 'its own' },
  {
    name: 'forked stalks',
    shows: 'the first plants with a stalk, which have no leaves',
    measures: 'its own',
  },
  {
    name: 'prototaxites',
    shows: 'bare pillars, the largest that lived on land before there were trees',
    measures: 'its own',
  },
  {
    name: 'archaeopteris',
    shows: 'the first trees of real wood, with flat branches and the fronds of a fern',
    measures: 'its own',
  },
  { name: 'cordaites', shows: 'tall trees with leaves like straps', measures: 'its own' },
  {
    name: 'glossopteris',
    shows: 'trees with leaves like tongues, which fall in winter',
    measures: 'its own',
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

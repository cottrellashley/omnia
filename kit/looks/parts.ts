/*
 * The parts that everything of a sort has on this kit's drawings, whatever its style: every window has a pane, every flat
 * roof may have a tank, every tree has leaves, and every bridge has a road or a path. A recipe can say of each what it is made of, so that a view that comes
 * close to one leads into that.
 */

/** Each name, and what somebody sees of such a part. */
export const PARTS = [
  { name: 'pane', shows: 'the glass of a window, of a house as well as of a car, and that of a lamp' },
  { name: 'rim', shows: 'the low wall round a flat roof' },
  { name: 'unit', shows: 'a house for lifts and stairs, or a piece of plant, on a flat roof' },
  { name: 'tank', shows: 'a water tank on legs, on a flat roof' },
  { name: 'leaf', shows: 'a leaf of a tree' },
  { name: 'bark', shows: 'the stem of a tree, and its branches' },
  { name: 'paint', shows: 'the painted metal of a car, of a ship or of a lamp' },
  { name: 'tyre', shows: 'a tyre of a car' },
  { name: 'hull', shows: 'the body of a yacht or of a sailing boat' },
  { name: 'sail', shows: 'a sail' },
  { name: 'cloth', shows: 'the clothes of somebody on foot' },
  { name: 'skin', shows: 'the skin of somebody on foot' },
  { name: 'hair', shows: 'the hair of somebody on foot' },
  { name: 'leather', shows: 'the shoes of somebody on foot, and a bag' },
  { name: 'roadway', shows: 'the road over a bridge' },
  {
    name: 'stonework',
    shows: 'the stone or the concrete of a bridge: its towers, its walls, its posts and its paths',
  },
  { name: 'beam', shows: 'the steel of a bridge: its frame, and the edge of its deck' },
] as const satisfies readonly { name: string; shows: string }[];

export type NameOfPart = (typeof PARTS)[number]['name'];

export const NAMES_OF_PARTS: readonly string[] = PARTS.map(({ name }) => name);

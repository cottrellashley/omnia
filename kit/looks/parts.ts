/*
 * The parts that everything of a sort has on this kit's drawings, whatever its style: every window has a pane, every flat
 * roof may have a tank, every tree has leaves, and every bridge has a road or a path. A recipe can say of each what it is
 * made of, so that a view that comes close to one leads into that.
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
  { name: 'cloth', shows: 'the clothes of a person, and a cover of canvas' },
  { name: 'skin', shows: 'the skin of a person' },
  { name: 'hair', shows: 'the hair of a person or of a horse' },
  { name: 'leather', shows: 'the shoes and the bag of a person, and the straps of a horse' },
  { name: 'roadway', shows: 'the road over a bridge' },
  {
    name: 'stonework',
    shows: 'the stone or the concrete of a bridge: its towers, its walls, its posts and its paths',
  },
  { name: 'beam', shows: 'the steel of a bridge: its frame, and the edge of its deck' },
  { name: 'timber', shows: 'the wood of a cart, and that of a ship and its masts' },
  {
    name: 'needle',
    shows: 'a needle of a fir, and the narrow stiff leaf of a cycad, of a scale tree or of a horsetail',
  },
  { name: 'blade', shows: 'a blade of grass, and the long narrow leaf of a palm' },
  { name: 'frond', shows: 'a leaf of a fern' },
  { name: 'moss', shows: 'moss, and the green stalks of the first plants on land' },
  { name: 'spine', shows: 'a spine of a cactus' },
] as const satisfies readonly { name: string; shows: string }[];

export type NameOfPart = (typeof PARTS)[number]['name'];

export const NAMES_OF_PARTS: readonly string[] = PARTS.map(({ name }) => name);

import { CELLS_DOWN, COLDEST_TOLD } from '../../contract/climate-page.ts';
import { PAINTED_FIRST, PICTURES } from '../looks/plants.ts';
import atlasCode from './atlas.wgsl?raw';
import byDateCode from './by-date.wgsl?raw';
import climateCode from './climate.wgsl?raw';
import coverCode from './cover.wgsl?raw';
import crowdsCode from './crowds.wgsl?raw';
import crownsCode from './crowns.wgsl?raw';
import cubeCode from './cube.wgsl?raw';
import drawnCode from './drawn.wgsl?raw';
import edgesCode from './edges.wgsl?raw';
import elevationCode from './elevation.wgsl?raw';
import eyeCode from './eye.wgsl?raw';
import facesCode from './faces.wgsl?raw';
import filesCode from './files.wgsl?raw';
import filledCode from './filled.wgsl?raw';
import hillsCode from './hills.wgsl?raw';
import keptCode from './kept.wgsl?raw';
import laidCode from './laid.wgsl?raw';
import leavesCode from './leaves.wgsl?raw';
import livesCode from './lives.wgsl?raw';
import livingCode from './living.wgsl?raw';
import mappedCode from './mapped.wgsl?raw';
import nearCode from './near.wgsl?raw';
import noiseCode from './noise.wgsl?raw';
import outlinesCode from './outlines.wgsl?raw';
import paintCode from './paint.wgsl?raw';
import { GROWTHS_FOR_CHIP, PLANTS_FOR_CHIP } from './plants.ts';
import pressedCode from './pressed.wgsl?raw';
import printedCode from './printed.wgsl?raw';
import printsCode from './prints.wgsl?raw';
import shadeCode from './shade.wgsl?raw';
import spraysCode from './sprays.wgsl?raw';
import stripesCode from './stripes.wgsl?raw';
import surveyCover from './survey-cover.wgsl?raw';
import toneCode from './tone.wgsl?raw';
import tonedCode from './toned.wgsl?raw';
import treesCode from './trees.wgsl?raw';
import waysCode from './ways.wgsl?raw';
import winterCode from './winter.wgsl?raw';

/* The parts of shaders that more than one shader uses. Each is joined to the end of a shader that needs it. */

/** How a picture sees: where a point lands in it, and which way a pixel looks. */
export const EYE = { file: 'kit/shaders/eye.wgsl', code: eyeCode };

/** The picture that every stage fills. */
export const FILLED = { file: 'kit/shaders/filled.wgsl', code: filledCode };

/** Ink and colour: the washes that everything on the ground is laid in, close to it. */
export const DRAWN = { file: 'kit/shaders/drawn.wgsl', code: drawnCode };

/** The grain of that paint, and the strokes that water is laid in. A shader that uses it needs the noise as well. */
export const PAINT = { file: 'kit/shaders/paint.wgsl', code: paintCode };

/** What a map draws on the ground in ink and colour. A shader that uses it needs the noise as well. */
export const MAPPED = { file: 'kit/shaders/mapped.wgsl', code: mappedCode };

/** The colours of land that plants grow on, from space and in ink, out of those that a satellite saw. */
export const LIVING = { file: 'kit/shaders/living.wgsl', code: livingCode };

/** What the date does to the ground of a picture: snow, straw, ice on water and lamps. It needs `LIVING` and `EYE` too. */
export const BY_DATE = { file: 'kit/shaders/by-date.wgsl', code: byDateCode };

/**
 * How much snow and ice lies on a ground close by. A shader that uses it binds its numbers by name, and needs `BY_DATE`, `CUBE`,
 * `EYE`, `LAID`, `LIVING` and `NOISE` too.
 */
export const WINTER = { file: 'kit/shaders/winter.wgsl', code: winterCode };

/** The climate of a place. A shader that uses it is given its maps and a sampler that goes round and round, and binds both by name. */
export const CLIMATE = {
  file: 'kit/shaders/climate.wgsl',
  code: `${climateCode}\nconst CELLS_DOWN = ${CELLS_DOWN}.0;\nconst COLDEST_TOLD = ${COLDEST_TOLD}.0;\n`,
} as const;

/** Where the edges of flat faces run in the picture, for the ink and for smooth edges. */
export const EDGES = { file: 'kit/shaders/edges.wgsl', code: edgesCode };

/** Shadows near the ground: the ground as its brightest lamp sees it. */
export const SHADE = { file: 'kit/shaders/shade.wgsl', code: shadeCode };

/** The formats of that picture, in the order in which a stage gives them: which thing it is, and the rest of it. */
export const FILLED_FORMATS = ['r32uint', 'rgba32uint'] as const;

/** The format in which the picture holds how deep each pixel lies. */
export const DEPTH_FORMAT = 'depth32float';

/** The format of the picture of the lamp. Its depths run evenly, so 65,536 steps are as fine as they need to be. */
export const SHADE_FORMAT = 'depth16unorm';

/** Which tile of a globe lies under a direction. */
export const CUBE = { file: 'kit/shaders/cube.wgsl', code: cubeCode };

/** The same for an eye that is close to the globe. A shader that uses it is given `CUBE` as well. */
export const NEAR = { file: 'kit/shaders/near.wgsl', code: nearCode };

/** Where the ground lies of a ball that is flatter from pole to pole than across. */
export const PRESSED = { file: 'kit/shaders/pressed.wgsl', code: pressedCode };

/** What stands on the ground: who of it is drawn at a date, and where. */
export const LIVES = { file: 'kit/shaders/lives.wgsl', code: livesCode };

/** The faces of buildings, and what the faces of one building share. A shader binds both lists by name. */
export const FACES_OF_BUILDINGS = { file: 'kit/shaders/faces.wgsl', code: facesCode };

/** What stands on the ground or goes over it by the many. A shader binds the list of them by name. It needs `LIVES` too. */
export const CROWDS = { file: 'kit/shaders/crowds.wgsl', code: crowdsCode };

/** The lines along which things stand and go. A shader binds the list of them by name. */
export const WAYS = { file: 'kit/shaders/ways.wgsl', code: waysCode };

/** Whoever stands or goes along a line, and how each looks. A shader that uses it is given `LIVES` and `CROWDS` as well. */
export const FILES = { file: 'kit/shaders/files.wgsl', code: filesCode };

/** How a tree stands, and what it looks like. A shader that uses it is given `LIVES` and `CROWDS` as well. */
export const TREES = { file: 'kit/shaders/trees.wgsl', code: `${treesCode}${PLANTS_FOR_CHIP}` };

/** Where the leaves and the branches of a crown are, by rule: those of trees whose leaves lie in clumps, and then all others. */
export const LEAVES = {
  file: 'kit/shaders/leaves.wgsl',
  code: [leavesCode, spraysCode, outlinesCode, GROWTHS_FOR_CHIP].join('\n'),
};

/**
 * A shader that paints the crowns of trees, so many of them and so many pixels across. It is given `LEAVES`. Each crown
 * takes so many strips of four corners. There are so many smaller copies of all of them, and a list with room for so many
 * of the leaves of each that show from outside.
 */
export const CROWNS = {
  file: 'kit/shaders/crowns.wgsl',
  code: crownsCode,
  many: PICTURES,
  first: PAINTED_FIRST,
  side: 256,
  copies: 7,
  strips: 14 * 4 + 112 * 240,
  wood: 112 * (1 + 6 * (1 + 3)),
  pieces: 4,
  /** The first of the wood are the limbs. Before so many strips come these and the branches, and the twigs after them. */
  limbs: 14,
  branches: 112,
  /**
   * How many branches and how many twigs show in the picture itself, and then in each of its smaller copies. From afar a bare
   * crown is a haze of twigs round a few limbs.
   */
  shows: [
    [112, 280],
    [104, 120],
    [24, 72],
    [7, 40],
    [3, 16],
    [2, 6],
    [1, 2],
    [1, 1],
  ],
  shown: 8192,
} as const;

/** The pictures of the cover reach so many times as far as the picture itself, to every side. */
const REACHES = 1.25;
/** Whoever finds a shore in them reads them so many widths of the pen aside. `cover.wgsl` does it. */
const LOOKS_ASIDE = 7;

/** The three pictures of what covers the ground close by, for whoever lays something into them. It needs `EYE` too. */
export const LAID = {
  file: 'kit/shaders/laid.wgsl',
  code: `${laidCode}\nconst COVER_REACHES = ${REACHES};\nconst LOOKS_ASIDE = ${LOOKS_ASIDE}.0;\n`,
  reaches: REACHES,
  looksAside: LOOKS_ASIDE,
  formats: ['rgba8unorm', 'rgba8unorm', 'rg8unorm'],
} as const;

/** How much counts there of what covers the ground. A shader binds the pieces of ground by name, and needs `LAID` too. */
export const KEPT = { file: 'kit/shaders/kept.wgsl', code: keptCode };

/** The streamed height survey and its share below a generated cover. Requires KEPT. */
export const SURVEY_COVER = { file: 'kit/shaders/survey-cover.wgsl', code: surveyCover };
const heightTiles = { file: 'kit/shaders/elevation.wgsl', code: elevationCode };
/** Bindings 20–22 alone provide a streamed survey. Bindings 23–25 add global and dated heights. */
export const LOCAL_ELEVATION = [
  heightTiles,
  {
    file: 'kit/shaders/pieces.ts',
    code: 'fn relief_near(own:vec3f, moved:vec3f) -> Relief { return local_relief(own,moved); }',
  },
] as const;
export const ELEVATION = [heightTiles, { file: 'kit/shaders/atlas.wgsl', code: atlasCode }] as const;

/** What covers the ground at a place. A shader binds those pictures, and a sampler, by name. It needs `EYE` and `LAID` too. */
export const COVER = { file: 'kit/shaders/cover.wgsl', code: coverCode };

/** So many places the picture of the tone of a ground has each way, for the land and for the water. */
const TONES = 16;

/** What makes a ground as light as something else, and gives it the hue of that. */
export const TONE = { file: 'kit/shaders/tone.wgsl', code: toneCode };

/**
 * The same in the tone of that ground. A shader binds the picture of that by name as well, and needs `COVER`, `FILLED` and
 * `TONE`.
 */
export const TONED = {
  file: 'kit/shaders/toned.wgsl',
  code: `${tonedCode}\nconst TONES = ${TONES}.0;\n`,
  across: TONES,
} as const;

/** Patterns that people make: whatever comes again and again, such as windows, tiles and slabs. */
export const STRIPES = { file: 'kit/shaders/stripes.wgsl', code: stripesCode };

/** Patterns that look like nature. A shader that uses them is given the three bricks as well, and binds them by name. */
export const NOISE = { file: 'kit/shaders/noise.wgsl', code: noiseCode };

/**
 * A shader by itself, which works out the bricks of pattern. Each has a name, a function in the shader that fills it, so
 * many pixels across, and so many smaller copies.
 */
export const HILLS = {
  file: 'kit/shaders/hills.wgsl',
  code: hillsCode,
  bricks: [
    { name: 'hills', bake: 'bake_hills', side: 96, copies: 5 },
    { name: 'ranges', bake: 'bake_ranges', side: 128, copies: 5 },
    { name: 'cells', bake: 'bake_cells', side: 96, copies: 5 },
  ],
} as const;

/**
 * A shader by itself, which works out the flat patterns that natural ground is made of. Each is a function in the shader
 * that fills one print. All prints are so many pixels wide, and those of the first sort have so many smaller copies.
 */
export const PRINTS = {
  file: 'kit/shaders/prints.wgsl',
  code: [hillsCode, printsCode].join('\n'),
  side: 512,
  copies: 8,
  prints: ['print_few_hills', 'print_many_hills', 'print_ridges', 'print_few_waves', 'print_many_waves'],
  plates: ['print_plates', 'print_middles'],
} as const;

/** Reads those patterns. A shader that uses it is given the prints as well, and binds them by name. */
export const PRINTED = { file: 'kit/shaders/printed.wgsl', code: printedCode };

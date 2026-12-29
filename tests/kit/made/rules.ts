import type { Sheet } from '../../../contract/made.ts';
import type { PageName } from '../../../contract/pages.ts';
import type { Carrier } from '../../../contract/places.ts';
import type { Tile } from '../../../contract/tiles.ts';
import type { KindOfGround, TypicalGround, TypicalThing } from '../../../contract/typical.ts';
import type { AtCorners, Here, SurfaceHere } from '../../../kit/templates/typical/here.ts';
import type { PagesOfMaps } from '../../../kit/templates/typical/surfaces.ts';
import type { GroundToMake } from '../../../kit/templates/typical/there.ts';

/** Rules for the ground of a made-up globe: two kinds of land that go over into one another, ice, and the sea. */

function kind(name: string, more: Partial<KindOfGround>): KindOfGround {
  return { name, on: ['land'], onlyKnown: false, waves: [], covers: [], stands: [], ...more };
}

function tree(name: string, look: string, more: Partial<TypicalThing> = {}): TypicalThing {
  const high = { least: 6, most: 20 };
  return { name, look, material: 'wood', sort: 'tree', high, wide: { least: 3, most: 8 }, often: 1, ...more };
}

const anywhere = { share: 1, across: 1, where: 'anywhere' } as const;

export const RULES: TypicalGround = {
  of: 'block:made-up/globe',
  seed: 12,
  under: [
    { layers: ['ice'], is: 'ice on land' },
    { layers: ['land'], is: 'land' },
  ],
  otherwise: 'sea',
  covers: [
    { name: 'sea', look: 'water', material: 'water' },
    { name: 'sand', look: 'sand', material: 'rock' },
    { name: 'grass', look: 'grass', material: 'earth' },
    { name: 'stone', look: 'rock', material: 'rock' },
    { name: 'ice', look: 'ice', material: 'water', state: 'frozen' },
  ],
  things: [tree('oak', 'broadleaf'), tree('fir', 'conifer')],
  parts: [],
  shores: [
    {
      name: 'beach',
      strips: [
        { cover: 'stone', share: 1, wide: 60 },
        { cover: 'sand', share: 0.5, wide: 30 },
      ],
    },
  ],
  kinds: [
    kind('sea', { on: ['sea'], covers: [{ ...anywhere, cover: 'sea' }] }),
    kind('desert', {
      shore: 'beach',
      waves: [
        { across: 1_500, high: 40, form: 'dunes' },
        { across: 120, high: 4, form: 'hills' },
      ],
      covers: [
        { ...anywhere, cover: 'sand' },
        { cover: 'stone', share: 0.2, across: 90, where: 'low' },
      ],
    }),
    kind('park', {
      shore: 'beach',
      waves: [{ across: 800, high: 25, form: 'hills' }],
      covers: [
        { ...anywhere, cover: 'grass' },
        { cover: 'sand', share: 0.15, across: 200, where: 'high' },
        { cover: 'stone', share: 0.1, across: 60, where: 'steep' },
      ],
      stands: [{ sort: 'tree', apart: 14, on: ['grass'] }],
    }),
    kind('ice sheet', {
      on: ['ice on land'],
      waves: [{ across: 300, high: 6, form: 'steps' }],
      covers: [{ ...anywhere, cover: 'ice' }],
    }),
  ],
  evidence: [],
};

export const RADIUS = 6_100_000;

/** Those that have the same share in every corner of a piece, by their places in the rules. */
export function evenly(shares: Readonly<Record<number, number>>): AtCorners[] {
  return Object.entries(shares).map(([which, share]) => [Number(which), share, share, share, share]);
}

export const SEA: SurfaceHere = { is: 'sea', kinds: evenly({ 0: 255 }), things: [] };
export const LAND: SurfaceHere = {
  is: 'land',
  // The desert goes over into the park from the left to the right.
  kinds: [
    [1, 255, 0, 255, 0],
    [2, 0, 255, 0, 255],
  ],
  things: evenly({ 0: 200, 1: 55 }),
};
export const ICE: SurfaceHere = { is: 'ice on land', kinds: evenly({ 3: 255 }), things: [] };

/** No page of any map is at hand. */
const NO_PAGES: PagesOfMaps = {
  gridOf: () => missing(),
  pictureOf: () => missing(),
};

function missing(): never {
  throw new Error('This ground asks for a page of a map.');
}

export function ground(here: Here, gridOf?: (page: PageName) => Uint8Array): GroundToMake {
  return { rules: RULES, radius: RADIUS, here, pages: gridOf ? { ...NO_PAGES, gridOf } : NO_PAGES };
}

/** A map of one layer whose tile covers all that there is, with one grid. */
export function landBy(page: PageName, tile: Tile): Sheet {
  return { layer: 'land', tiles: [{ tile, now: page }] };
}

export const PLATE: Carrier = 'none';

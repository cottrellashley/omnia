import { beforeAll, describe, expect, test } from 'vitest';
import { numberOfDepth, numberOfOldIce, numberOfSnow } from '../../contract/ground-by-date.ts';
import { type HereToMake, isMade, madeFrom, type PictureOver } from '../../contract/made.ts';
import type { DrawnSheet } from '../../contract/pictures.ts';
import type { Pair } from '../../contract/places.ts';
import type { Direction, Tile } from '../../contract/tiles.ts';
import type { Window } from '../../contract/view.ts';
import { tileUnder } from '../../engine/brain/tiles.ts';
import type { Here } from '../../kit/templates/typical/here.ts';
import { openRelease } from '../../tools/prove/release.ts';
import { type Cooked, coarser, cooked } from '../cook/cooked.ts';
import {
  drawSheets,
  FACES_WHOLE,
  type MadeUpGround,
  ownFolder,
  pictureRecipe,
  type Seen,
} from '../sheets.ts';
import { worldWithMadeGround } from '../worlds/worlds.ts';

/*
 * What the ground that is made by rules has under a picture of its globe. The picture tells the shores of today, the shores
 * of a time before, how deep the sea is, where ice lay, and where snow never melts. The made ground goes by all of them, as
 * the globe itself does.
 */

const PATIENCE = 120_000;
const HOME = 'block:one/home';
const WINDOW: Window = {
  across: 640,
  down: 480,
  quality: { across: 640, down: 480, pictures: 60 },
  beat: 0,
};

/**
 * The middles of some places that are all 10 degrees in radius. Round them lies a deep sea. The plain shares a face with the
 * lake, and the shelf with the bay, so their pages tell of a time before as well.
 */
const [PLAIN, LAKE, SHELF, NORTH, BAY, PEAK, POLE]: readonly Pair[] = [
  [-20, 25],
  [20, -5],
  [-110, 0],
  [150, 50],
  [-60, 0],
  [80, 40],
  [0, 85],
] as const;
const REACH = 10;

function toDirection([longitude, latitude]: Pair): Direction {
  const [east, north] = [longitude, latitude].map((degrees) => (degrees * Math.PI) / 180) as [number, number];
  return [Math.cos(north) * Math.cos(east), Math.cos(north) * Math.sin(east), Math.sin(north)];
}

/** How far inside of a place something lies, as an angle in radians. */
function inside(place: Pair | undefined, way: Direction): number {
  const middle = toDirection(place as Pair);
  const along = way[0] * middle[0] + way[1] * middle[1] + way[2] * middle[2];
  return (REACH * Math.PI) / 180 - Math.acos(Math.min(1, along));
}

const PLAIN_LOOK: Omit<Seen, 'shore'> = { colour: [90, 110, 60], river: 1, road: 1, lean: [0, 0] };
/** Ice lies here once a fifth of the most ice is on the world. */
const ICY = numberOfOldIce(0.2);

const today: MadeUpGround = (way) => {
  const land = Math.max(inside(PLAIN, way), inside(LAKE, way), inside(PEAK, way));
  const [isShelf, isIcy] = [inside(SHELF, way) > 0, Math.max(inside(PLAIN, way), inside(NORTH, way)) > 0];
  const deep = land > 0 ? 128 : numberOfDepth(isShelf ? 50 : 4_000);
  return { ...PLAIN_LOOK, shore: land, dated: [snowOn(way), 128, deep, isIcy ? ICY : 0] };
};

/** On the peak and round the pole no summer melts any, and on the plain it goes before the longest day. */
function snowOn(way: Direction): number {
  if (Math.max(inside(PEAK, way), inside(POLE, way)) > 0) return numberOfSnow(0.6);
  return numberOfSnow(inside(PLAIN, way) > 0 ? 0.3 : -1);
}

/** Half of the time went by until the lake was gone and the sea had come into the bay. The other shores are older. */
const before: MadeUpGround = (way) => {
  const shore = Math.max(inside(PLAIN, way), inside(BAY, way), inside(PEAK, way));
  const isOther = Math.max(inside(LAKE, way), inside(BAY, way)) > 0;
  return { ...PLAIN_LOOK, shore, before: { shoreCame: isOther ? 0.5 : undefined } };
};

/** So fine is one small part of the picture that a piece of the ground lies under many tiles of that level. */
const FINEST = 10;
const FINE_AT: Pair = [23, -4];

function sheetsIn(folder: string): readonly DrawnSheet[] {
  const chain = Array.from({ length: FINEST }, (_, at): Tile => tileUnder(at + 1, toDirection(FINE_AT)));
  const usual = [...FACES_WHOLE, ...chain.map((tile) => ({ ...tile, across: 1, up: 1 }))];
  const old = drawSheets(`${folder}/old`, before, FACES_WHOLE).map((sheet) => {
    return { ...sheet, colour: `old/${sheet.colour}`, ground: `old/${sheet.ground}` };
  });
  return [...drawSheets(folder, today, usual), ...old];
}

describe('ground that is made under a picture', { timeout: PATIENCE }, () => {
  let whole: Cooked;
  beforeAll(async () => {
    const folder = ownFolder();
    const sheets = sheetsIn(folder);
    const recipe = pictureRecipe(folder, { of: HOME, source: 'block:one/made-up', detail: 20_000 }, sheets, {
      life: { start: -60_000 },
      sheets: Object.fromEntries(
        sheets.flatMap(({ colour }, at) => {
          return colour.startsWith('old/') ? [[at, { before: { start: -8_000, end: 2_000 } }]] : [];
        }),
      ),
      ice: [
        { date: -60_000, share: 0.9 },
        { date: -12_000, share: 0.9 },
        { date: -9_000, share: 0.1 },
      ],
      sea: [
        { date: -60_000, metres: -120 },
        { date: -12_000, metres: -120 },
        { date: -9_000, metres: 0 },
      ],
    });
    whole = await cooked(coarser(worldWithMadeGround(recipe), 4));
  }, PATIENCE);

  /** The plan of a picture 3 km wide that lacks nothing, with all that is held for it. */
  async function planAt(at: Pair | undefined, day: number) {
    const { known, planned } = await openRelease(whole.shelf, whole.world.release.name);
    const { kept: _, away: __, picked: ___, ...still } = whole.world.release.firstView;
    const plan = await planned(
      {
        ...still,
        chosen: HOME,
        pin: { follows: 'body' },
        angles: { stars: still.angles.stars, ground: at as Pair },
        width: 3_000,
        date: { day, nanoseconds: 0 },
      },
      WINDOW,
    );
    return { known, plan };
  }

  /** What is there on the pieces of such a picture, and what their pages are named by. */
  async function hereAt(at: Pair | undefined, year: number) {
    const { known, plan } = await planAt(at, Math.floor((year - 2000) * 365.2425));
    const names = plan.restsOn.pages.filter((name) => isMade(name) && madeFrom(name).holds === 'here');
    const surfaces = names.flatMap((name) => {
      return known
        .here(name)
        ?.texts.flatMap((text) => (JSON.parse(text) as Here).surfaces.map(({ is }) => is));
    });
    return { names, surfaces: [...new Set(surfaces)] };
  }

  test.for([
    ['a plain in the middle of the great ice', PLAIN, -20_000, 'ice on land'],
    ['the same plain between two ice ages', PLAIN, -8_500, 'land'],
    ['the same plain today', PLAIN, 1_990, 'land'],
    ['a shelf that the sea had left', SHELF, -20_000, 'land'],
    ['the same shelf once the sea was back', SHELF, -8_500, 'sea'],
    ['the same shelf today', SHELF, 1_990, 'sea'],
    ['a deep sea in the north, frozen all year', NORTH, -20_000, 'ice on the sea'],
    ['the same sea today', NORTH, 1_990, 'sea'],
    ['a lake that is land now, before it dried up', LAKE, -3_500, 'sea'],
    ['the same lake once it was gone', LAKE, -2_500, 'land'],
    ['the same place in an ice age, which is dry', LAKE, -20_000, 'land'],
    ['a bay before the sea came', BAY, -3_500, 'land'],
    ['the same bay after that', BAY, -2_500, 'sea'],
    ['a mountain on which snow never melts', PEAK, 1_990, 'ice on land'],
    ['a sea round a pole, frozen in every summer', POLE, 1_990, 'ice on the sea'],
  ] as const)('%s, %s in %i: %s', async ([, place, year, is]) => {
    const { names, surfaces } = await hereAt(place, year);
    expect(names.length).toBeGreaterThan(0);
    expect(surfaces).toEqual([is]);
  });

  /** How white something is, as `kit/shaders/by-date.wgsl` has it for the globe over the ground. */
  const covers = (by: number) => {
    const share = Math.min(1, Math.max(0, (by + 0.025) / 0.05));
    return share * share * (3 - 2 * share);
  };

  test('has snow and ice on the days on which the globe over it has them', async () => {
    const met = new Set<string>();
    for (const [place, number] of [
      [PLAIN, 0.3],
      [LAKE, -1],
      [SHELF, -1],
    ] as const) {
      for (const day of [0, 40, 80, 120, 160, 200, 240, 280, 320]) {
        const { plan } = await planAt(place, day);
        const { season, evened, ice } = plan.globes[0]?.dated ?? { season: [0, 0], evened: 1, ice: 0 };
        expect(evened).toBe(0);
        const north = Math.min(1, Math.max(-1, 12 * toDirection(place as Pair)[2]));
        const stood = (cos: number, sin: number) => north * (season[0] * cos + season[1] * sin);
        const [snow, frozen] = [
          covers(number + 0.25 * ice - stood(0.7660444, 0.6427876)),
          covers(number + 0.35 * ice - stood(0.258819, 0.9659258)),
        ];
        const { winter = { snow: 0, frozen: 0 } } = plan.lands[0] ?? {};
        // A picture of the globe tells the number of a place in whole steps, and there are 255 of them.
        expect(Math.abs(winter.snow - snow), `snow on day ${day}`).toBeLessThan(0.3);
        expect(Math.abs(winter.frozen - frozen), `ice on day ${day}`).toBeLessThan(0.3);
        if (number > -1) met.add(snow > 0.9 ? 'white' : snow < 0.1 ? 'green' : 'between');
      }
    }
    expect(met).toContain('white');
    expect(met).toContain('green');
  });

  test('names each tile of the picture once, and the finest first', async () => {
    const picturesAt = async (at: Pair) => {
      const { names } = await hereAt(at, -3_500);
      return names.map((name) => (madeFrom(name) as HereToMake).sheets.find((one) => 'picture' in one));
    };
    const levels = (sheet: PictureOver | undefined) => sheet?.picture.map(({ tile }) => tile.level);
    for (const sheet of await picturesAt(BAY as Pair)) expect(levels(sheet)).toEqual([0]);
    const [sheet] = await picturesAt(FINE_AT);
    expect(levels(sheet)).toEqual([10, 9, 8]);
    for (const { tile, page, before } of sheet?.picture ?? []) {
      expect(before).toMatchObject({ coarser: tile.level });
      expect(before?.page).not.toBe(page);
    }
  });
});

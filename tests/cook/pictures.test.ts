import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { distanceOf } from '../../contract/grids.ts';
import { UNCHANGING } from '../../contract/ground-by-date.ts';
import type { Id } from '../../contract/names.ts';
import { contentIn, unpacked } from '../../contract/page-file.ts';
import { hashOf } from '../../contract/pages.ts';
import {
  ACROSS_COLOUR,
  ACROSS_GROUND,
  BYTES_IN_PICTURE,
  type DrawnSheet,
  type FoldedSheet,
  LINE_STEPS_A_PIXEL,
  type Picture,
  type PictureSheet,
  slopeOf,
} from '../../contract/pictures.ts';
import { type Direction, TILE_PIXELS, type Tile } from '../../contract/tiles.ts';
import type { World } from '../../contract/world.ts';
import { tilePagesOf } from '../../cook/directory/tiles.ts';
import { wordOf } from '../../cook/map/entries.ts';
import { tilesInFolded } from '../../cook/map/folded.ts';
import { foldSheet } from '../../cook/map/pictures.ts';
import type { PageFile } from '../../cook/page.ts';
import { faultsIn } from '../../cook/prove.ts';
import { gatherCrew } from '../../cook/work/crew.ts';
import { reachedFrom } from '../../cook/work/record.ts';
import {
  angleOfPixel,
  drawSheets,
  FACES_WHOLE,
  type MadeUpGround,
  type OnSheet,
  ownFolder,
  pictureRecipe,
} from '../sheets.ts';
import { worldIn } from '../worlds/worlds.ts';
import { type Cooked, cooked, fileOf } from './cooked.ts';
import { middleOfPixel } from './shapes.ts';

/* The picture under the layers of a map, from its sheets to the tiles that the directory names. */

const GLOBE = 'block:small/globe';
const SMALL = readFileSync(new URL('./small/world.yaml', import.meta.url), 'utf8');

/** Land that reaches so far round the middle of the first face, with a river and a road straight across it. */
const REACH = 0.4;
const ground: MadeUpGround = ([x, y, z]) => {
  const shore = REACH - Math.atan2(Math.sqrt(y * y + z * z), x);
  return {
    colour: shore > 0 ? [120 + 60 * y, 100 + 60 * z, 60] : [20, 40, 80],
    shore,
    river: Math.abs(Math.asin(z)),
    road: Math.abs(Math.asin(y)),
    lean: [y / 2, z / 2],
    // Snow toward the poles, leaves that fall on the one side of the equator or the other, deep water, and old ice.
    dated: [128 + 90 * z, 128 + 60 * y, shore > 0 ? 128 + 40 * x : 60, 200 * Math.max(0, z)],
  };
};

/** The whole globe at the coarsest level, and a corner of the first face further down. */
const SHEETS: readonly OnSheet[] = [
  ...FACES_WHOLE,
  { face: 0, level: 1, x: 0, y: 0, across: 2, up: 2 },
  { face: 0, level: 2, x: 1, y: 2, across: 2, up: 1 },
];

function worldWith(folder: string, sheets: readonly PictureSheet[]): World {
  const map = { of: GLOBE, source: 'block:small/made-up', detail: 1e4 };
  return worldIn([{ path: `${folder}/world.yaml`, text: SMALL }, pictureRecipe(folder, map, sheets)]);
}

describe('a map with a picture', () => {
  const folder = ownFolder();
  const sheets = drawSheets(folder, ground, SHEETS);
  let all: Cooked;
  beforeAll(async () => {
    all = await cooked(worldWith(folder, sheets));
  });

  /** Every tile of the picture that the directory names, by its name in one word. */
  async function named(): Promise<ReadonlyMap<string, { tile: Tile; page: string }>> {
    const pages = await tilePagesOf(all.directory, {
      of: GLOBE,
      name: 'from above',
      finest: 2,
      pieces: undefined,
    });
    const entries = pages.flatMap(({ entries = [] }) => entries).filter(({ layer }) => layer === 'picture');
    return new Map(
      entries.flatMap(({ tile, cuts }) => {
        return cuts.flatMap((cut) =>
          'page' in cut ? [[wordOf(tile), { tile, page: cut.page }] as const] : [],
        );
      }),
    );
  }

  test('has a page for each tile of its sheets, and none for any other', async () => {
    const given = SHEETS.flatMap(({ across, up, ...first }) => {
      return Array.from({ length: across * up }, (_, at) => {
        return wordOf({ ...first, x: first.x + (at % across), y: first.y + Math.floor(at / across) });
      });
    });
    expect([...(await named()).keys()].sort()).toEqual(given.sort());
    expect(await faultsIn(all.world, all.shelf)).toEqual([]);
  });

  test('shows on each tile what its ground shows in that direction', async () => {
    for (const { tile, page } of (await named()).values()) {
      const { value: opened } = await unpacked(fileOf(all.shelf, page));
      const { value: content } = await contentIn(page, opened as Uint8Array<ArrayBuffer>);
      if (content?.header.holds !== 'picture') throw new Error(`Page ${page} holds no picture.`);
      expect(content.header).toMatchObject({ of: GLOBE, part: 'from above', tile });
      const { picture } = content as { picture: Picture };
      const angle = angleOfPixel(tile.level);
      for (let at = 0; at < 200; at += 1) {
        const [column, row] = [(at * 37) % ACROSS_COLOUR, (at * 101) % ACROSS_COLOUR];
        const seen = ground(middleOfPixel(tile, TILE_PIXELS, column, row));
        const place = 4 * (row * ACROSS_COLOUR + column);
        const shore = seen.shore / angle;
        // Near a shore the colour jumps, and there a pixel can be a little off.
        if (Math.abs(shore) > 6) {
          for (const which of [0, 1, 2]) {
            expect(
              Math.abs((picture.colour[place + which] as number) - (seen.colour[which] as number)),
            ).toBeLessThan(9);
          }
        }
        if (Math.abs(shore) < 12) {
          expect(Math.abs(distanceOf(picture.colour[place + 3] as number) - shore)).toBeLessThan(1);
        }
      }
      for (let at = 0; at < 200; at += 1) {
        const [column, row] = [(at * 37) % ACROSS_GROUND, (at * 101) % ACROSS_GROUND];
        const middle = middleOf(tile, column, row);
        const place = 4 * (row * ACROSS_GROUND + column);
        const { lean, river, shore, dated = UNCHANGING } = ground(middle);
        expect(Math.abs(slopeOf(picture.ground[place] as number) - lean[0])).toBeLessThan(0.1);
        expect(Math.abs(slopeOf(picture.ground[place + 1] as number) - lean[1])).toBeLessThan(0.1);
        const far = river / angle;
        if (far > 1 && far < 7) {
          expect(Math.abs((picture.ground[place + 2] as number) / LINE_STEPS_A_PIXEL - far)).toBeLessThan(
            0.5,
          );
        }
        // At the shore the third of these jumps, and there it can be further off.
        if (Math.abs(shore / angle) < 12) continue;
        for (const [which, number] of dated.entries()) {
          expect(Math.abs((picture.times?.[place + which] as number) - number)).toBeLessThan(12);
        }
      }
    }
  });

  test('is made again only where a file of it is another one', async () => {
    const [first, ...others] = sheets as [DrawnSheet, ...DrawnSheet[]];
    const [again] = drawSheets(folder, (way) => ({ ...ground(way), road: 0 }), [SHEETS[0] as OnSheet]);
    const after = await cooked(worldWith(folder, [again as DrawnSheet, ...others]), undefined, all);
    const pages = (of: Cooked) => new Set(of.record.makings.flatMap(({ pages }) => pages));
    const [before, now] = [pages(all), pages(after)];
    const added = [...now].filter((page) => !before.has(page));
    // Its own page. The others are the same to the last bit, and so is the name of each.
    expect(added).toHaveLength(1);
    const changed = Object.keys(after.record.pieces).filter((piece) => {
      return after.record.pieces[piece] !== all.record.pieces[piece];
    });
    expect(changed).toEqual([`part "from above" of ${GLOBE}: picture`]);
    expect(reachedFrom(after.record, changed)).toContain(added[0]);
    expect(first.colourHash).toBe((again as DrawnSheet).colourHash);
  });
});

/** The middle of a pixel of what is told more coarsely. */
function middleOf(tile: Tile, column: number, row: number): Direction {
  const [one, other] = [
    middleOfPixel(tile, TILE_PIXELS, 2 * column, 2 * row),
    middleOfPixel(tile, TILE_PIXELS, 2 * column + 1, 2 * row + 1),
  ];
  const sum = one.map((part, axis) => part + (other[axis] as number)) as [number, number, number];
  const length = Math.sqrt(sum[0] ** 2 + sum[1] ** 2 + sum[2] ** 2);
  return [sum[0] / length, sum[1] / length, sum[2] / length];
}

describe('a picture with a sheet for some years', () => {
  /** All of the first face in another colour, and a piece of its finer ground, which is told in its usual look alone. */
  const [WHOLE, FINER] = [FACES_WHOLE[0] as OnSheet, SHEETS[6] as OnSheet];
  const folder = ownFolder();
  let still: Cooked;
  let dated: Cooked;
  beforeAll(async () => {
    const usual = drawSheets(folder, ground, [...FACES_WHOLE, FINER]);
    const [old] = drawSheets(`${folder}/old`, (way) => ({ ...ground(way), colour: [90, 90, 90] }), [WHOLE]);
    const other = { ...(old as DrawnSheet), colour: `old/${old?.colour}`, ground: `old/${old?.ground}` };
    const inTime = { sheets: { [usual.length]: { life: { start: 1300, end: 1500 }, takes: '20 years' } } };
    const worldOf = (sheets: readonly PictureSheet[], dated = {}) => {
      const map = { of: GLOBE, source: 'block:small/made-up', detail: 1e4 };
      const recipe = pictureRecipe(folder, map, sheets, dated);
      return worldIn([{ path: `${folder}/world.yaml`, text: SMALL }, recipe]);
    };
    still = await cooked(worldOf(usual));
    dated = await cooked(worldOf([...usual, other], inTime));
  });

  const saidOf = async ({ directory }: Cooked) => {
    const pages = await tilePagesOf(directory, {
      of: GLOBE,
      name: 'from above',
      finest: 1,
      pieces: undefined,
    });
    const entries = pages.flatMap(({ entries = [] }) => entries).filter(({ layer }) => layer === 'picture');
    return Map.groupBy(entries, ({ tile }) => wordOf(tile));
  };

  test('says of the tiles of every other face what it says without that sheet', async () => {
    const [before, now] = [await saidOf(still), await saidOf(dated)];
    expect([...now.keys()].sort()).toEqual([...before.keys()].sort());
    for (const [tile, said] of now) {
      if (said[0]?.tile.face !== WHOLE.face) expect(said).toEqual(before.get(tile));
    }
    expect(await faultsIn(dated.world, dated.shelf)).toEqual([]);
  });

  test('names no page of the finer ground from the first day of that sheet until its usual look is back', async () => {
    const [before, now] = [await saidOf(still), await saidOf(dated)];
    const finer = [...now.values()].filter(([said]) => said?.tile.face === WHOLE.face && said.tile.level > 0);
    expect(finer.length).toBeGreaterThan(0);
    for (const [said] of finer) {
      const [usual] = before.get(wordOf(said?.tile as Tile))?.[0]?.cuts ?? [];
      const [first, gone, back] = said?.cuts ?? [];
      expect(said?.cuts.length).toBe(3);
      expect(first).toEqual(usual);
      expect(gone).toEqual({ from: gone?.from, nothing: true });
      expect(back).toEqual({ ...usual, from: back?.from });
    }
  });

  test('has one page more, and names it for the years in which it shows', async () => {
    const pagesOf = ({ record }: Cooked) => {
      return record.makings.filter(({ sort }) => sort === 'picture').flatMap(({ pages }) => pages);
    };
    const before = new Set(pagesOf(still));
    const added = pagesOf(dated).filter((page) => !before.has(page));
    expect(added).toHaveLength(1);
    const [finest] = (await saidOf(dated)).get(wordOf(WHOLE)) ?? [];
    const cuts = (finest?.cuts ?? []).map((cut) => ('page' in cut ? cut.page : ''));
    // It is on its way there, is there, is on its way back, and is gone.
    expect(cuts.map((page) => page === added[0])).toEqual([false, false, true, true, false]);
  });
});

describe('a picture with a sheet that tells how the ground was before', () => {
  /** One face down to a quarter of it. The left half of that face was brown before, at the level under the coarsest. */
  const FINEST: OnSheet = { face: 0, level: 2, x: 0, y: 0, across: 4, up: 4 };
  const QUARTERS: OnSheet = { face: 0, level: 1, x: 0, y: 0, across: 2, up: 2 };
  const usual = [...FACES_WHOLE, QUARTERS, FINEST];
  const then: MadeUpGround = (way) => ({
    ...ground(way),
    colour: [150, 100, 60],
    before: { ownShore: 0, changed: way[1] < -0.1 ? 0.5 : undefined },
  });
  const folder = ownFolder();
  const map = { of: GLOBE, source: 'block:small/made-up', detail: 1e4 };
  const time = { sheets: { [usual.length]: { before: { start: 1300, end: 1500 } } } };
  const worldOf = (sheets: readonly PictureSheet[]) => {
    return worldIn([{ path: `${folder}/world.yaml`, text: SMALL }, pictureRecipe(folder, map, sheets, time)]);
  };
  let sheets: DrawnSheet[];
  let all: Cooked;
  beforeAll(async () => {
    const old = drawSheets(`${folder}/old`, then, [QUARTERS]).map((sheet) => {
      return { ...sheet, colour: `old/${sheet.colour}`, ground: `old/${sheet.ground}` };
    });
    sheets = [...drawSheets(folder, ground, usual), ...old];
    all = await cooked(worldOf(sheets));
  });

  test('has a page of that only for the tiles whose ground ever changed, and finer tiles name it as well', async () => {
    const pages = await tilePagesOf(all.directory, {
      of: GLOBE,
      name: 'from above',
      finest: 2,
      pieces: undefined,
    });
    const said = pages.flatMap(({ entries = [] }) => entries).filter(({ layer }) => layer === 'picture');
    const olds = new Map<string, string>();
    for (const { tile, halved, cuts } of said) {
      const [first, last] = cuts;
      // No level in time leaves one of the two out.
      expect(halved).toBe(0);
      const side = tile.x >> Math.max(0, tile.level - 1);
      if (tile.face !== 0 || tile.level === 0 || side === 1) {
        expect(cuts).toHaveLength(1);
        continue;
      }
      expect(cuts).toHaveLength(2);
      expect(first).toMatchObject({ blends: true });
      expect(first?.bySpot?.coarser).toBe(tile.level > 1 ? tile.level - 1 : undefined);
      if (!first || !last || !('page' in first && 'page' in last)) throw new Error('Both show a page.');
      expect(last.page).not.toBe(first.page);
      const quarter = wordOf({ face: 0, level: 1, x: side, y: tile.y >> (tile.level - 1) });
      expect(first.page).toBe(olds.get(quarter) ?? first.page);
      olds.set(quarter, first.page);
    }
    expect([...olds.keys()].sort()).toEqual(['0 1 0 0', '0 1 0 1']);
    expect(new Set(olds.values()).size).toBe(2);
    const made = all.record.makings.filter(({ sort }) => sort === 'picture').flatMap(({ pages }) => pages);
    expect(made).toHaveLength(6 + 4 + 16 + 2);
    expect(await faultsIn(all.world, all.shelf)).toEqual([]);
  });

  test('goes by the coarser one of two levels, and needs none where the finer one says that nothing changed', async () => {
    const narrow: MadeUpGround = (way) => ({
      ...then(way),
      before: { ownShore: 0, changed: way[1] < -0.5 ? 0.5 : undefined },
    });
    const before = { start: 1300, end: 1500 };
    const old = drawSheets(`${folder}/narrow`, narrow, [QUARTERS, FINEST]).map((sheet) => {
      return { ...sheet, colour: `narrow/${sheet.colour}`, ground: `narrow/${sheet.ground}` };
    });
    const { directory } = await cooked(
      worldIn([
        { path: `${folder}/world.yaml`, text: SMALL },
        pictureRecipe(folder, map, [...sheets.slice(0, -1), ...old], {
          sheets: { [usual.length]: { before }, [usual.length + 1]: { before } },
        }),
      ]),
    );
    const pages = await tilePagesOf(directory, {
      of: GLOBE,
      name: 'from above',
      finest: 2,
      pieces: undefined,
    });
    const changing = pages
      .flatMap(({ entries = [] }) => entries)
      .filter(({ layer, cuts }) => layer === 'picture' && cuts.length > 1);
    const byLevel = (level: number) => changing.filter(({ tile }) => tile.level === level);
    expect(byLevel(0)).toEqual([]);
    expect(byLevel(1).map(({ tile, cuts: [first] }) => [tile.x, first?.bySpot?.coarser])).toEqual([
      [0, undefined],
      [0, undefined],
    ]);
    // The left half of the face has changed on its left side alone.
    expect(byLevel(2).map(({ tile, cuts: [first] }) => [tile.x, first?.bySpot?.coarser])).toEqual(
      Array.from({ length: 4 }, () => [0, 1]),
    );
    const named = changing.flatMap(({ cuts: [first] }) => (first && 'page' in first ? [first.page] : []));
    expect(new Set(named).size).toBe(2);
  });

  test('gives the same pages once it is folded, and a tile that never changed takes nothing in that file', async () => {
    const { colour, colourHash, ground, groundHash, ...tiles } = sheets.at(-1) as DrawnSheet;
    const drawn = {
      ...tiles,
      colour: join(folder, colour),
      colourHash,
      ground: join(folder, ground),
      groundHash,
    };
    const { files } = await foldSheet({ of: GLOBE as Id, part: 'from above', sheet: drawn, isBefore: true });
    const [{ name, file }] = files as [PageFile];
    writeFileSync(join(folder, `${name}.folded`), file);
    const again = await cooked(
      worldOf([...sheets.slice(0, -1), { ...tiles, folded: `${name}.folded`, foldedHash: name }]),
    );
    const pagesOf = ({ record }: Cooked) => record.makings.flatMap(({ pages }) => pages).sort();
    expect(pagesOf(again)).toEqual(pagesOf(all));
    const { value: kept = [] } = tilesInFolded(file, 4, { bytes: [BYTES_IN_PICTURE], canLack: true });
    expect(kept.map((tile) => tile !== undefined)).toEqual([true, false, true, false]);
    // Any other sheet has to tell each of its tiles.
    expect(tilesInFolded(file, 4, { bytes: [BYTES_IN_PICTURE] }).fault).toContain(
      'Tile 2 in it is broken off',
    );
  });
});

describe('a sheet that is not as its recipe says', () => {
  const folder = ownFolder();
  const [sheet, ...others] = drawSheets(folder, ground, FACES_WHOLE) as [DrawnSheet, ...DrawnSheet[]];
  const crew = gatherCrew(2);
  afterAll(() => crew.dismiss());
  const cookWith = (other: Partial<DrawnSheet>) => {
    return cooked(worldWith(folder, [{ ...sheet, ...other }, ...others]), crew);
  };

  test('is told by its name, whoever of the crew found it', async () => {
    await expect(cookWith({ colour: 'nowhere.png' })).rejects.toThrow(
      `There is no file "${folder}/nowhere.png"`,
    );
    await expect(cookWith({ colourHash: '0'.repeat(32) })).rejects.toThrow(
      'is not the one that its recipe means',
    );
    await expect(cookWith({ ground: sheet.colour, groundHash: sheet.colourHash })).rejects.toThrow(
      '264 pixels wide and 264 high. A sheet of 1 by 1 tiles needs 132 by 132: 128 for each tile, and 4 for what lies round them.',
    );
    const text = new TextEncoder().encode('no picture');
    writeFileSync(join(folder, 'text.png'), text);
    const hash = Buffer.from(await crypto.subtle.digest('SHA-256', text))
      .toString('hex')
      .slice(0, 32);
    await expect(cookWith({ colour: 'text.png', colourHash: hash })).rejects.toThrow('It is no PNG file.');
  });
});

describe('a sheet that is folded', () => {
  const folder = ownFolder();
  const drawn = drawSheets(folder, ground, SHEETS);
  let folded: FoldedSheet[];
  beforeAll(async () => {
    folded = await Promise.all(
      drawn.map(async ({ colour, colourHash, ground, groundHash, times = '', timesHash, ...tiles }) => {
        const sheet = {
          ...tiles,
          colour: join(folder, colour),
          colourHash,
          ground: join(folder, ground),
          groundHash,
          times: join(folder, times),
          timesHash: timesHash ?? '',
        };
        const { now, files } = await foldSheet({ of: GLOBE as Id, part: 'from above', sheet });
        for (const { name, file } of files) writeFileSync(join(folder, `${name}.folded`), file);
        const [own = '', dated = ''] = [now.ground, now.times];
        const named = { times: `${dated}.folded`, timesHash: dated };
        return { ...tiles, folded: `${own}.folded`, foldedHash: own, ...named };
      }),
    );
  });

  test('gives the very pages that the drawn one gives', async () => {
    const pagesOf = async (sheets: readonly PictureSheet[]) => {
      const { record } = await cooked(worldWith(folder, sheets));
      return record.makings.filter(({ sort }) => sort === 'picture').flatMap(({ pages }) => pages);
    };
    const pages = await pagesOf(folded);
    expect(pages).toHaveLength(6 + 4 + 2);
    expect(pages).toEqual(await pagesOf(drawn));
    // What changes with the date can come later, drawn anew beside ground that lies there folded.
    const later = folded.map((sheet, at) => {
      const { times, timesHash } = drawn[at] as Required<DrawnSheet>;
      return { ...sheet, times, timesHash };
    });
    expect(await pagesOf(later)).toEqual(pages);
    // Without it a page tells less, so each has a name of its own.
    const without = await pagesOf(folded.map(({ times: _, timesHash: __, ...sheet }) => sheet));
    expect(without).toHaveLength(pages.length);
    for (const page of without) expect(pages).not.toContain(page);
  });

  test('is refused where its file is broken off, or holds other tiles than its recipe says', async () => {
    const [sheet, ...others] = folded as [FoldedSheet, ...FoldedSheet[]];
    const cookWith = async (file: Uint8Array<ArrayBuffer>) => {
      const foldedHash = await hashOf(file);
      writeFileSync(join(folder, 'other.folded'), file);
      return cooked(worldWith(folder, [{ ...sheet, folded: 'other.folded', foldedHash }, ...others]));
    };
    const file = new Uint8Array(readFileSync(join(folder, sheet.folded)));
    await expect(cookWith(file.slice(0, -1))).rejects.toThrow('Tile 1 in it is broken off');
    await expect(cookWith(new Uint8Array([...file, ...file]))).rejects.toThrow(
      'It holds 2 tiles, and its recipe says 1.',
    );
  });
});

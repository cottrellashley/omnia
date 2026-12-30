import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, test } from 'vitest';
import type { PageName } from '../../contract/pages.ts';
import { type Calendar, calendarOf } from '../../contract/time/calendar.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { readGivenDate } from '../../contract/time/given.ts';
import type { World } from '../../contract/world.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { Known } from '../../engine/plan/known.ts';
import type { Globe, Plan } from '../../engine/plan/plan.ts';
import { type Cooked, cooked } from '../cook/cooked.ts';
import { opened } from '../cook/loader.ts';
import { drawSheets, FACES_WHOLE, type MadeUpGround, ownFolder, pictureRecipe } from '../sheets.ts';
import { worldIn } from '../worlds/worlds.ts';
import { knownFrom } from './cooked.ts';
import { WINDOW } from './views.ts';

/*
 * What a view shows of a picture whose sheets go over into each other by date: the two that a date lies between, and how
 * far the way from the one to the other is gone.
 */

const SMALL = readFileSync(new URL('../cook/small/world.yaml', import.meta.url), 'utf8');
const MAP = { of: 'block:small/globe', source: 'block:small/made-up', detail: 1e4 };

/** A globe of nothing but land, and all of it of one colour. */
const plain = (colour: readonly [number, number, number]): MadeUpGround => {
  return () => ({ colour, shore: 1, river: 1, road: 1, lean: [0, 0] });
};
const USUAL = [40, 90, 30] as const;
const OLD = [170, 120, 60] as const;

/** The face that the globe turns to whoever looks. */
const NEAR = 0;

/** The date that a recipe means by a year. */
function dateIn(year: number, { release }: World): ExactDate {
  const { value: calendar } = calendarOf(release.calendar);
  const { value: given } = readGivenDate(year, calendar as Calendar);
  if (!given) throw new Error(`There is no year ${year}.`);
  return given.date;
}

describe('a face that looked otherwise from 1400 to 1600', { timeout: 60_000 }, () => {
  let whole: Cooked;
  let known: Known;
  /** The pages of the face: the one with its usual look, and the one with its old look. */
  let pages: { readonly usual: PageName; readonly old: PageName };
  beforeAll(async () => {
    const folder = ownFolder();
    const usual = drawSheets(folder, plain(USUAL), FACES_WHOLE);
    const old = drawSheets(`${folder}/old`, plain(OLD), FACES_WHOLE.slice(NEAR, NEAR + 1)).map((sheet) => {
      return { ...sheet, colour: `old/${sheet.colour}`, ground: `old/${sheet.ground}` };
    });
    const dated = { [usual.length]: { life: { start: 1400, end: 1600 }, takes: '50 years' } };
    const recipe = pictureRecipe(folder, MAP, [...usual, ...old], { sheets: dated });
    whole = await cooked(worldIn([{ path: `${folder}/world.yaml`, text: SMALL }, recipe]));
    known = await knownFrom(whole);
    const [before, then] = [shownIn(1300), shownIn(1500)].map((shown) => shown?.now);
    if (typeof before !== 'object' || typeof then !== 'object') throw new Error('Each shows a page.');
    pages = { usual: before.page, old: then.page };
  }, 60_000);

  const planIn = (year: number, by = known): Plan => {
    return planOf(by, { ...whole.world.release.firstView, date: dateIn(year, whole.world) }, WINDOW);
  };
  const globeIn = (year: number, by = known): Globe => {
    const [globe] = planIn(year, by).globes;
    if (!globe) throw new Error('The view shows no globe.');
    return globe;
  };
  /** What the face shows in a year. */
  const shownIn = (year: number, by = known) => {
    const tiles = globeIn(year, by).picture?.tiles ?? [];
    return tiles.find(({ tile }) => tile.face === NEAR)?.shown;
  };

  const alone = (page: PageName) => ({ now: { page, grid: 0 } });

  test('shows each look in its own time', async () => {
    const colourOf = async (page: PageName) => {
      const content = await opened(whole.shelf, page);
      if (!('picture' in content)) throw new Error('It holds no picture.');
      return [...content.picture.colour.subarray(0, 3)];
    };
    for (const [page, colour] of [
      [pages.usual, USUAL],
      [pages.old, OLD],
    ] as const) {
      const seen = await colourOf(page);
      for (const [part, value] of colour.entries()) {
        expect(Math.abs((seen[part] as number) - value)).toBeLessThan(6);
      }
    }
    for (const year of [1200, 1399, 1700, 2000]) expect(shownIn(year)).toEqual(alone(pages.usual));
    for (const year of [1451, 1599]) expect(shownIn(year)).toEqual(alone(pages.old));
  });

  test('goes over from the one into the other, at both ends, as time goes by', () => {
    for (const [begins, from, to] of [
      [1400, pages.usual, pages.old],
      [1600, pages.old, pages.usual],
    ] as const) {
      for (const years of [0, 10, 25, 49]) {
        const shown = shownIn(begins + years);
        expect(shown).toMatchObject({ now: { page: from }, next: { grid: { page: to } } });
        expect(shown?.next?.gone).toBeCloseTo(years / 50, 3);
      }
    }
  });

  test('leaves every other face as it always is', () => {
    const others = (year: number) => {
      return globeIn(year).picture?.tiles.filter(({ tile }) => tile.face !== NEAR);
    };
    const usually = others(1300);
    expect(usually?.length).toBeGreaterThan(0);
    for (const year of [1425, 1500, 1625]) expect(others(year)).toEqual(usually);
  });

  test('shows the one look alone while the other is on its way, and asks for that', async () => {
    for (const missing of ['usual', 'old'] as const) {
      const held = missing === 'usual' ? pages.old : pages.usual;
      const partly = await knownFrom(whole, (page) => page === pages[missing]);
      expect(shownIn(1425, partly)).toEqual(alone(held));
      const plan = planIn(1425, partly);
      expect(plan.needs).toMatchObject([{ picture: pages[missing] }]);
      expect(plan.restsOn.pages).toContain(held);
    }
  });
});

describe('a face with an old look that is told more coarsely than today', { timeout: 60_000 }, () => {
  let whole: Cooked;
  let known: Known;
  /** The page of the face with its old look, at the one level that has it. */
  let old: PageName;
  beforeAll(async () => {
    const folder = ownFolder();
    const nearer = { face: NEAR, level: 1, x: 0, y: 0, across: 2, up: 2 };
    const usual = drawSheets(folder, plain(USUAL), [...FACES_WHOLE, nearer]);
    const [was] = drawSheets(`${folder}/old`, plain(OLD), FACES_WHOLE.slice(NEAR, NEAR + 1));
    if (!was) throw new Error('One sheet is drawn for it.');
    const then = { ...was, colour: `old/${was.colour}`, ground: `old/${was.ground}` };
    const dated = { [usual.length]: { life: { start: 1400, end: 1600 }, takes: '50 years' } };
    const recipe = pictureRecipe(folder, MAP, [...usual, then], { sheets: dated });
    whole = await cooked(worldIn([{ path: `${folder}/world.yaml`, text: SMALL }, recipe]));
    known = await knownFrom(whole);
    const [tile] = tilesIn(1500);
    if (typeof tile?.shown?.now !== 'object') throw new Error('It shows a page.');
    old = tile.shown.now.page;
  }, 60_000);

  const planIn = (year: number, by = known): Plan => {
    const { firstView } = whole.world.release;
    // Near enough for the finer level.
    return planOf(by, { ...firstView, width: firstView.width / 8, date: dateIn(year, whole.world) }, WINDOW);
  };
  const tilesIn = (year: number, by = known) => {
    const [globe] = planIn(year, by).globes;
    return (globe?.picture?.tiles ?? []).filter(({ tile }) => tile.face === NEAR);
  };

  test('shows the finer tiles whenever it has its usual look', () => {
    for (const year of [1300, 1399, 1651, 2000]) {
      const tiles = tilesIn(year);
      expect(tiles.length).toBeGreaterThan(0);
      for (const { tile, over, shown } of tiles) {
        expect([tile.level, over]).toEqual([1, undefined]);
        expect(shown?.now).not.toMatchObject({ page: old });
      }
    }
  });

  test('shows the coarser tile in their place from the first day of its old look to the last', () => {
    for (const year of [1401, 1425, 1500, 1601, 1649]) {
      const tiles = tilesIn(year);
      expect(tiles.length).toBeGreaterThan(0);
      for (const { over, shown } of tiles) {
        expect(over).toEqual({ face: NEAR, level: 0, x: 0, y: 0 });
        const pages = [shown?.now, shown?.next?.grid].map((grid) =>
          typeof grid === 'object' ? grid.page : '',
        );
        expect(pages).toContain(old);
      }
    }
  });

  test('asks for no page of the finer tiles while they do not show', async () => {
    const nothing = await knownFrom(whole, () => true);
    const wanted = (year: number) => {
      const { needs } = planIn(year, nothing);
      return needs.flatMap((need) => ('picture' in need ? [need.picture] : []));
    };
    expect(wanted(1500)).toContain(old);
    expect(wanted(1500).length).toBeLessThan(wanted(1300).length);
  });
});

describe('a face that comes to its usual look spot by spot, from 1400 to 1600', { timeout: 60_000 }, () => {
  /** The first view shows the coarsest level, and one an eighth as wide the level under that. */
  const [FAR, NEARER] = [1, 8];
  let whole: Cooked;
  let known: Known;
  /** The one page that tells how the face was before. */
  let old: PageName;
  beforeAll(async () => {
    const folder = ownFolder();
    const finer = { face: NEAR, level: 1, x: 0, y: 0, across: 2, up: 2 };
    const usual = drawSheets(folder, plain(USUAL), [...FACES_WHOLE, finer]);
    const then: MadeUpGround = (way) => {
      return { ...plain(OLD)(way), before: { coloursCame: 0.5 + way[1] / 2 } };
    };
    const [was] = drawSheets(`${folder}/old`, then, FACES_WHOLE.slice(NEAR, NEAR + 1));
    if (!was) throw new Error('One sheet is drawn for it.');
    const before = { ...was, colour: `old/${was.colour}`, ground: `old/${was.ground}` };
    const time = { [usual.length]: { before: { start: 1400, end: 1600 } } };
    const recipe = pictureRecipe(folder, MAP, [...usual, before], { sheets: time });
    whole = await cooked(worldIn([{ path: `${folder}/world.yaml`, text: SMALL }, recipe]));
    known = await knownFrom(whole);
    const [tile] = tilesIn(1500, FAR);
    if (typeof tile?.shown?.now !== 'object') throw new Error('It shows a page.');
    old = tile.shown.now.page;
  }, 60_000);

  const planIn = (year: number, closer: number, by = known): Plan => {
    const { firstView } = whole.world.release;
    const view = { ...firstView, width: firstView.width / closer, date: dateIn(year, whole.world) };
    return planOf(by, view, WINDOW);
  };
  const tilesIn = (year: number, closer: number, by = known) => {
    const [globe] = planIn(year, closer, by).globes;
    return (globe?.picture?.tiles ?? []).filter(({ tile }) => tile.face === NEAR);
  };

  test('shows the ground before and the usual look together, and how much of the time is gone', () => {
    for (const [closer, coarser] of [
      [FAR, 0],
      [NEARER, 1],
    ] as const) {
      for (const year of [1200, 1400, 1450, 1500, 1599]) {
        const tiles = tilesIn(year, closer);
        expect(tiles.length).toBeGreaterThan(0);
        for (const { tile, over, shown } of tiles) {
          expect([tile.level, over]).toEqual([coarser, undefined]);
          expect(shown).toMatchObject({ now: { page: old }, next: { bySpot: { coarser } } });
          expect(shown?.next?.grid).not.toMatchObject({ page: old });
          expect(shown?.next?.gone).toBeCloseTo(Math.max(0, year - 1400) / 200, 3);
        }
      }
    }
  });

  test('shows its usual look alone once every spot has that', () => {
    for (const closer of [FAR, NEARER]) {
      for (const { shown } of tilesIn(1601, closer)) {
        expect(shown).not.toHaveProperty('next');
        expect(shown?.now).not.toMatchObject({ page: old });
      }
    }
  });

  test('never shows the one without the other, and asks for what is missing', async () => {
    const usual = tilesIn(1700, FAR)[0]?.shown?.now;
    if (typeof usual !== 'object') throw new Error('It shows a page.');
    for (const missing of [old, usual.page]) {
      const partly = await knownFrom(whole, (page) => page === missing);
      expect(tilesIn(1500, FAR, partly).filter(({ shown }) => shown)).toEqual([]);
      expect(planIn(1500, FAR, partly).needs).toMatchObject([{ picture: missing }]);
    }
  });

  test('shows the coarser tile until what a finer one needs is here', async () => {
    const finer = tilesIn(1500, NEARER).flatMap(({ shown }) => {
      const grid = shown?.next?.grid;
      return typeof grid === 'object' ? [grid.page] : [];
    });
    expect(finer.length).toBeGreaterThan(0);
    const partly = await knownFrom(whole, (page) => finer.includes(page));
    for (const { over, shown } of tilesIn(1500, NEARER, partly)) {
      expect(over).toEqual({ face: NEAR, level: 0, x: 0, y: 0 });
      expect(shown).toMatchObject({ now: { page: old }, next: { bySpot: { coarser: 0 } } });
    }
  });
});

describe('a picture that comes in from 1300 to 1400', { timeout: 60_000 }, () => {
  let known: Known;
  let whole: Cooked;
  beforeAll(async () => {
    const folder = ownFolder();
    const sheets = drawSheets(folder, plain(USUAL), FACES_WHOLE);
    const recipe = pictureRecipe(folder, MAP, sheets, { life: { start: 1300 }, takes: '100 years' });
    whole = await cooked(worldIn([{ path: `${folder}/world.yaml`, text: SMALL }, recipe]));
    known = await knownFrom(whole);
  }, 60_000);
  const planIn = (year: number): Plan => {
    const { world } = whole;
    return planOf(known, { ...world.release.firstView, date: dateIn(year, world) }, WINDOW);
  };
  const globeIn = (year: number): Globe | undefined => planIn(year).globes[0];

  test('shows over the older maps more and more, and hides them once it is there', () => {
    expect(globeIn(1299)?.picture).toBeUndefined();
    for (const year of [1310, 1350, 1399]) {
      expect(globeIn(year)?.picture?.come).toBeCloseTo((year - 1300) / 100, 3);
    }
    for (const year of [1401, 2000]) {
      const picture = globeIn(year)?.picture;
      expect(picture?.tiles.length).toBeGreaterThan(0);
      expect(picture).not.toHaveProperty('come');
    }
  });

  test('starting or reversing time keeps the detail as strong as the parent at the same date', () => {
    const { world } = whole;
    for (const year of [1310, 1350, 1399, 1401]) {
      const date = dateIn(year, world);
      const still = globeIn(year);
      expect(still?.pictured).toBe(1);
      for (const days of [-365000, 365000]) {
        const pace = { days, nanoseconds: 0 };
        const plan = planOf(known, { ...world.release.firstView, date, pace }, WINDOW);
        const globe = plan.globes[0];
        const coarse = plan.things.find(({ thing }) => thing === MAP.of)?.ball?.coarse;
        expect(globe?.pictured).toBe(still?.pictured);
        expect(globe?.picture?.come ?? 1).toBe(coarse?.come);
      }
    }
  });

  test('comes in as fast with its coarse picture, and with the colour that it has from afar', () => {
    const ballIn = (year: number) => planIn(year).things.find(({ thing }) => thing === MAP.of)?.ball;
    for (const what of ['coarse', 'tone'] as const) {
      expect(ballIn(1299)).toBeDefined();
      expect(ballIn(1299)).not.toHaveProperty(what);
      for (const year of [1310, 1350, 1399]) {
        expect(ballIn(year)?.[what]?.come).toBeCloseTo((year - 1300) / 100, 3);
      }
      expect(ballIn(2000)?.[what]?.come).toBe(1);
    }
  });

  test('lies over the layers of the maps that began before its own', () => {
    const layersIn = (year: number) => {
      return globeIn(year)?.layers.map(({ layer, isBeneath = false }) => ({ layer, isBeneath }));
    };
    // Until it begins, nothing lies over them.
    expect(layersIn(1299)).toEqual([{ layer: 'land', isBeneath: false }]);
    expect(layersIn(1350)).toEqual([{ layer: 'land', isBeneath: true }]);
  });
});

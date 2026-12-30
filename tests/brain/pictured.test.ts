import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, test } from 'vitest';
import { tilesUnder } from '../../contract/pages.ts';
import { PICTURE } from '../../contract/pictures.ts';
import { addSpan, type ExactDate, type Span, spanOf, toNanoseconds } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import { AT_REST, nextPages } from '../../engine/brain/ahead.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { GROUND_JOIN } from '../../engine/brain/widths.ts';
import type { Known } from '../../engine/plan/known.ts';
import type { Plan, ThingSeen } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { type Cooked, cooked } from '../cook/cooked.ts';
import {
  type Dated,
  drawSheets,
  FACES_WHOLE,
  type MadeUpGround,
  ownFolder,
  pictureRecipe,
} from '../sheets.ts';
import { worldIn } from '../worlds/worlds.ts';
import { knownFrom } from './cooked.ts';
import { WINDOW } from './views.ts';

/* A body that has a picture of its ground shows it from afar, long before tiles take the place of its ball. */

const GLOBE = 'block:small/globe';
const RADIUS = 1e6;
/** The picture begins to come out at a view so many radii wide, and has done so at a third of that. */
const BEGINS = 8 * GROUND_JOIN;
/** A steady zoom makes so many pictures while the view halves. */
const A_DOUBLING = 60 / limits.content.growing.doublingsPerSecond;

const STILL: Span = { days: 0, nanoseconds: 0 };
/** Ten years for each second of watching. */
const FAST: Span = { days: 3652, nanoseconds: 0 };
const [TICK, TICK_BACK] = [spanOf(1n), spanOf(-1n)];
/** So many pictures something takes to come, and to go. */
const PICTURES = 60 * limits.fastTime.comesAndGoes.seconds;

const isTileOf = (level: number) => (tile: { readonly tile: { readonly level: number } }) =>
  tile.tile.level === level;

const SMALL = {
  path: 'small.yaml',
  text: readFileSync(new URL('../cook/small/world.yaml', import.meta.url), 'utf8'),
};

const LAND = { colour: [200, 60, 20], shore: 1, river: 1, road: 1, lean: [0, 0] } as const;

/** The small world, whose globe has a picture of its ground. */
function withPicture(dated?: Dated, ground: MadeUpGround = () => LAND): Promise<Cooked> {
  const folder = ownFolder();
  const map = { of: GLOBE, source: 'block:small/made-up', detail: 1e4 };
  const sheets = drawSheets(folder, ground, FACES_WHOLE);
  return cooked(worldIn([SMALL, pictureRecipe(folder, map, sheets, dated)]));
}

describe('a body with a picture of its ground', () => {
  let [pictured, bare]: [Cooked?, Cooked?] = [];
  let known: Known;
  beforeAll(async () => {
    pictured = await withPicture();
    bare = await cooked(worldIn([SMALL]));
    known = await knownFrom(pictured);
  }, 60_000);

  /** What a view of the globe shows that is so many of its radii wide. */
  function planAt(radii: number, of = known): Plan {
    const view = { ...(pictured as Cooked).world.release.firstView, width: radii * RADIUS };
    return planOf(of, view, WINDOW);
  }

  /** What the plan of such a view tells of the globe itself. */
  const seenAt = (radii: number, of = known) => {
    return planAt(radii, of).things.find(({ thing }) => thing === GLOBE) as ThingSeen;
  };

  test('has its coarse picture from however far off, out of a page that the picture rests on', () => {
    for (const radii of [500, 300, 46, 0.9 * GROUND_JOIN, 5, 0.5]) {
      const { coarse } = seenAt(radii).ball ?? {};
      expect(coarse?.come, `${radii} radii`).toBe(1);
      expect(planAt(radii).restsOn.pages, `${radii} radii`).toContain(coarse?.page);
    }
  });

  test('a deep opening view already carries a wider dated picture when zoom outruns the line', () => {
    const base = known.outside(GLOBE);
    if (!base) throw Error('Expected a globe');
    const maps = base.maps.flatMap((map) =>
      map.picture ? [{ ...map, picture: { ...map.picture, finest: 12, goesOver: true as const } }] : [],
    );
    const outside = { ...base, maps };
    const first = (pictured as Cooked).world.release.firstView;
    const view = { ...first, width: RADIUS / 6000 };
    const date = first.date;
    const since = { ...date, day: date.day - 100 };
    const held = new Set<string>();
    const source: Known = {
      ...known,
      outside: (id) => (id === GLOBE ? outside : known.outside(id)),
      thing(id) {
        const item = known.thing(id);
        if (!item || item === 'none') return item;
        return { ...item, way: item.way.map((o) => (o.id === GLOBE ? outside : o)) };
      },
      isHeld: (key) => (key.startsWith('photo/') ? held.has(key) : known.isHeld(key)),
      tiles(of, map, over, piece) {
        if (of !== GLOBE || map !== maps[0]?.name) return known.tiles(of, map, over, piece);
        return tilesUnder(over).map((tile) => {
          const page = ['photo', tile.level, tile.face, tile.x, tile.y].join('/');
          return {
            tile,
            layer: PICTURE,
            halved: 0,
            cuts: [
              { from: since, page: `${page}/old`, bytes: 1, blends: true, bySpot: { since } },
              { from: date, page, bytes: 1 },
            ],
            end: { ...date, day: date.day + 100 },
          };
        });
      },
    };
    const order = nextPages(
      source,
      view,
      WINDOW,
      { going: AT_REST, wait: 0 },
      (n) => !('picture' in n) || held.has(n.picture),
    );
    for (const need of order) if (typeof need !== 'string' && 'picture' in need) held.add(need.picture);
    expect(shot(view).level).toBe(12);
    expect(held.size).toBeLessThan(100);
    // No more reads, including on the way back and across a change needing two pages.
    for (const time of [date, { ...date, day: date.day - 1 }]) {
      for (const radii of [0.001, 0.01, 0.08, 0.2, 1, 3, 0.08, 0.01, 0.001]) {
        const picture = shot({ ...view, date: time, width: radii * RADIUS });
        expect(picture.tiles.length).toBeGreaterThan(0);
        for (const tile of picture.tiles) {
          expect(tile.shown, `at ${radii} radii`).toBeDefined();
          if (tile.meanwhile)
            expect(tile.meanwhile.reduce((sum, part) => sum + part.counts, 0)).toBeCloseTo(1);
          if (time !== date) expect(tile.shown?.next?.bySpot).toBeDefined();
        }
      }
    }
    function shot(v: View) {
      const picture = planOf(source, v, WINDOW).globes.find((g) => g.of === GLOBE)?.picture;
      if (!picture) throw Error('Missing ground picture');
      return picture;
    }
  });

  test('has the colour of all its ground as a point too', () => {
    const light = [200, 60, 20].map((number) => ((number / 255 + 0.055) / 1.055) ** 2.4);
    const [near, far] = [seenAt(300), seenAt(1e5)];
    expect(far.ball).toBeUndefined();
    for (const tone of [near.ball?.tone, far.afar?.tone]) {
      expect(tone?.come).toBe(1);
      for (const part of [0, 1, 2]) expect(tone?.shares[part]).toBeCloseTo(light[part] as number, 2);
    }
  });

  test('shows it evenly more on the way in, and all of it before its tiles take over', () => {
    let before = 0;
    let [partly, whole] = [0, 0];
    for (let radii = 2 * BEGINS; radii > GROUND_JOIN; radii *= 2 ** (-1 / A_DOUBLING)) {
      const [globe] = planAt(radii).globes;
      const where = `${radii} radii`;
      if (radii >= BEGINS) {
        expect(globe, where).toBeUndefined();
        continue;
      }
      const now = globe?.pictured ?? 0;
      expect(globe?.gone, where).toBe(0);
      expect(now, where).toBeGreaterThanOrEqual(before);
      expect(now - before, where).toBeLessThan(0.06);
      if (radii < BEGINS / 3) expect(now, where).toBe(1);
      if (now === 1) whole += 1;
      else partly += 1;
      before = now;
    }
    expect(Math.min(partly, whole)).toBeGreaterThan(10);
  });

  test('has nothing else from tiles that far away, and asks for no more than the coarsest ones of its picture', async () => {
    const none = await knownFrom(pictured as Cooked, () => true);
    for (const radii of [300, 200, 100, 50]) {
      const [globe] = planAt(radii).globes;
      expect(globe?.layers).toEqual([]);
      const tiles = globe?.picture?.tiles ?? [];
      expect(tiles.length).toBeGreaterThan(0);
      expect(tiles.length).toBeLessThanOrEqual(6);
      expect(tiles.every(isTileOf(0))).toBe(true);
      const { needs } = planAt(radii, none);
      expect(needs.length).toBeGreaterThan(0);
      expect(needs.filter((need) => !('picture' in need))).toEqual([]);
    }
    // Its other layers come once the crossing has begun.
    expect(planAt(0.9 * GROUND_JOIN).globes[0]?.layers.length).toBeGreaterThan(0);
  });

  test('is a plain ball that far away without one', async () => {
    const without = await knownFrom(bare as Cooked);
    for (const radii of [300, 100, 46]) expect(planAt(radii, without).globes).toEqual([]);
    expect(planAt(0.9 * GROUND_JOIN, without).globes).toHaveLength(1);
    for (const radii of [300, 5]) {
      const { ball } = seenAt(radii, without);
      expect(ball).toBeDefined();
      expect(ball).not.toHaveProperty('coarse');
      expect(ball).not.toHaveProperty('tone');
    }
  });
});

describe('a body with water in the picture of its ground', () => {
  test('has the coasts of its coarse picture from afar, and the point of its look', async () => {
    // Land lies round one place, on the first face.
    const isle: MadeUpGround = ([x, y, z]) => ({ ...LAND, shore: 0.4 - Math.atan2(Math.hypot(y, z), x) });
    const world = await withPicture(undefined, isle);
    const known = await knownFrom(world);
    for (const radii of [300, 5]) {
      const view = { ...world.world.release.firstView, width: radii * RADIUS };
      const { things, restsOn } = planOf(known, view, WINDOW);
      const { ball } = things.find(({ thing }) => thing === GLOBE) as ThingSeen;
      const { coarse } = ball ?? {};
      const page = coarse?.page as string;
      expect(restsOn.pages).toContain(page);
      expect(coarse?.land).toEqual([{ page, grid: expect.any(Number) }, ...Array(5).fill('nothing')]);
      expect(coarse?.land?.[0]).not.toEqual({ page, grid: coarse?.grid });
      expect(ball).not.toHaveProperty('tone');
    }
  });
});

describe('a picture of the ground that begins and ends while its body stays', () => {
  const [FROM, TO] = [1500, 1600];
  let known: Known;
  let firstView: View;
  beforeAll(async () => {
    const whole = await withPicture({ life: { start: FROM, end: TO } });
    known = await knownFrom(whole);
    firstView = whole.world.release.firstView;
  }, 60_000);
  /** How much of it shows at a date, from so many radii away. */
  const shownAt = (radii: number, date: ExactDate, pace: Span) => {
    const [globe] = planOf(known, { ...firstView, width: radii * RADIUS, date, pace }, WINDOW).globes;
    return globe?.picture ? (globe.pictured ?? 0) : 0;
  };
  /** Its first tick and its last. */
  const ends = (): readonly [ExactDate, ExactDate] => {
    const [map] = (known.outside(GLOBE)?.maps ?? []).filter(({ picture }) => picture);
    const { start, end } = map?.life ?? {};
    if (!start || !end) throw new Error('The picture has no dates of its own.');
    return [start.date, addSpan(end.date, TICK_BACK)];
  };

  test('an entrance set by the author leaves the pace fade at the end intact', async () => {
    const timed = await withPicture({ life: { start: FROM, end: TO }, takes: '10 years' });
    const source = await knownFrom(timed);
    const [first, last] = ends();
    const step = spanOf(toNanoseconds(FAST), 60n);
    const share = (date: ExactDate) =>
      planOf(source, { ...firstView, width: 2 * RADIUS, date, pace: FAST }, WINDOW).globes[0]?.pictured;
    expect(share(addSpan(first, step))).toBe(1);
    expect(share(last)).toBeCloseTo(0);
    expect(share(addSpan(last, TICK))).toBeUndefined();
  }, 60_000);

  // From afar the ball shows under it, and close by the other maps do.
  for (const radii of [50, 2]) {
    test(`is there from its first tick to its last while time stands still, ${radii} radii away`, () => {
      const [first, last] = ends();
      expect(shownAt(radii, addSpan(first, TICK_BACK), STILL)).toBe(0);
      expect([first, last].map((date) => shownAt(radii, date, STILL))).toEqual([1, 1]);
      expect(shownAt(radii, addSpan(last, TICK), STILL)).toBe(0);
    });

    test(`comes and goes without a step while time runs, ${radii} radii away`, () => {
      for (const [at, date] of ends().entries()) {
        const inward = at === 0 ? 1 : -1;
        let before = 0;
        for (let picture = -2; picture <= PICTURES + 2; picture += 1) {
          const gone = toNanoseconds(FAST) * BigInt(inward * picture);
          const now = shownAt(radii, addSpan(date, spanOf(gone, 60n)), FAST);
          expect(Math.abs(now - before), `picture ${picture}`).toBeLessThan(2.5 / PICTURES);
          if (picture < 0) expect(now).toBe(0);
          if (picture > PICTURES) expect(now).toBe(1);
          before = now;
        }
      }
    });
  }
});

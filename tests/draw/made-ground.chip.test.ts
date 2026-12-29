import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { directionOf } from '../../contract/directions.ts';
import { madeFrom } from '../../contract/made.ts';
import type { Pair } from '../../contract/places.ts';
import type { View } from '../../contract/view.ts';
import { placeIn, tileUnder } from '../../engine/brain/tiles.ts';
import { type Plan, SNOW_ACROSS, type StaysPageSeen } from '../../engine/plan/plan.ts';
import { sizeOfCovers } from '../../kit/templates/typical/sets.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { byDay } from '../../tools/prove/by-day.ts';
import { type OpenRelease, openRelease } from '../../tools/prove/release.ts';
import { openScreen, type Screen } from '../../tools/prove/screen.ts';
import { WINDOW } from '../../tools/prove/steps.ts';
import { cooked } from '../cook/cooked.ts';
import { worldWithMadeGround } from '../worlds/worlds.ts';
import { inWinter } from './in-winter.ts';

/* How ground that is made by rules is drawn. */

const REPOSITORY = resolve(import.meta.dirname, '../..');
const PATIENCE = 120_000;
const HOME = 'block:one/home';
/** A place far from any land. */
const SEA = [150, 10] as const;

let release: OpenRelease;
let screen: Screen;
beforeAll(async () => {
  const { shelf, world } = await cooked(worldWithMadeGround());
  [release, screen] = await Promise.all([
    openRelease(shelf, world.release.name),
    openScreen(REPOSITORY, shelf),
  ]);
}, PATIENCE);
afterAll(() => screen?.close());

function viewOf(at: readonly [number, number], width: number): View {
  const { firstView } = release.known.release;
  const { kept: _, away: __, picked: ___, ...still } = firstView;
  return {
    ...still,
    chosen: HOME,
    pin: { follows: 'body' },
    angles: { ...firstView.angles, ground: at },
    width,
  };
}

/** The level of the tile of a page with covers. */
function levelOf({ page }: StaysPageSeen): number {
  const made = madeFrom(page);
  return made?.holds === 'covers' ? made.tile.level : -1;
}

/** The plan with only those of its pages with covers for which this gives one. */
function withCovers(
  plan: Plan,
  one: (page: StaysPageSeen, level: number) => StaysPageSeen | undefined,
): Plan {
  const stays = plan.stays.map((stand) => ({
    ...stand,
    pages: stand.pages.flatMap((page) => (levelOf(page) < 0 ? [] : (one(page, levelOf(page)) ?? []))),
  }));
  return { ...plan, stays };
}

async function pixelsOf(plan: Plan): Promise<Buffer> {
  return PNG.sync.read(Buffer.from(await screen.picture(plan))).data;
}

/** The colours of one picture that another has not. */
const apart = (one: Buffer, other: Buffer) => one.filter((byte, at) => Math.abs(byte - (other[at] ?? 0)) > 8);

// The crowns of the trees of towns are painted first, and all others once a plant that has one comes near.
test('the first picture of a plant has its crown', { timeout: PATIENCE }, async () => {
  const plan = await release.planned(viewOf([-12, 30], 300), WINDOW);
  const [grown, bare] = [await pixelsOf(plan), await pixelsOf(withCovers(plan, (page) => page))];
  expect(apart(grown, bare).length).toBeGreaterThan(grown.length / 20);
});

describe('a winter', { timeout: PATIENCE }, () => {
  /** The share of some columns of a picture that is light and has hardly any colour. */
  const whiteIn = (pixels: Buffer, [from, to] = [0, WINDOW.across]) => {
    let white = 0;
    for (let at = 0; at < pixels.length; at += 4) {
      const column = (at / 4) % WINDOW.across;
      const [red, green, blue] = pixels.subarray(at, at + 3) as unknown as [number, number, number];
      const [least, most] = [Math.min(red, green, blue), Math.max(red, green, blue)];
      if (column >= from && column < to && least > 130 && most - least < 45) white += 1;
    }
    return white / (WINDOW.down * (to - from));
  };

  test('lays snow on the ground and on the upper side of what stands there', async () => {
    const plan = await release.planned(viewOf([-12, 30], 300), WINDOW);
    const none = await pixelsOf(plan);
    // Ice on water is no snow on land.
    expect(apart(none, await pixelsOf(inWinter(plan, { snow: false, ice: true }))).length).toBe(0);
    const whole = whiteIn(await pixelsOf(inWinter(plan, { snow: true, ice: false })));
    expect(whiteIn(none)).toBeLessThan(0.05);
    expect(whole).toBeGreaterThan(0.5);
    // The trees have a dark side still.
    expect(whole).toBeLessThan(0.98);
  });

  test('lays none where no summer melts it, because the ground there is one of ice', async () => {
    const plan = await release.planned(viewOf([-12, 30], 300), WINDOW);
    const always = inWinter(plan, { snow: true, ice: false }, { highest: -0.2 });
    expect(apart(await pixelsOf(plan), await pixelsOf(always)).length).toBe(0);
  });

  test('ends where the numbers of the globe say so', async () => {
    const place = [-12, 30] as const;
    const plan = await release.planned(viewOf(place, 300), WINDOW);
    // Five corners stand over the picture. The two on the left say that no snow ever lies there.
    const way = directionOf(place);
    const face = tileUnder(0, way);
    const squares = 2 ** 17;
    const [across, up] = (placeIn(face, way) as Pair).map((share) => Math.round(share * squares)) as [
      number,
      number,
    ];
    const numbers = Array.from({ length: SNOW_ACROSS ** 2 }, (_, at) => (at % SNOW_ACROSS < 2 ? 0 : 255));
    const seen = { face: face.face, squares, first: [across - 2, up - 2], numbers } as const;
    const pixels = await pixelsOf(inWinter(plan, { snow: true, ice: false }, seen));
    expect(whiteIn(pixels, [0, WINDOW.across / 8])).toBeLessThan(0.05);
    expect(whiteIn(pixels, [WINDOW.across / 2, WINDOW.across])).toBeGreaterThan(0.5);
  });

  test('turns open water into ice, and snow on land leaves that as it is', async () => {
    // The first view of this world has its night there.
    const { view } = await byDay(release, { on: HOME, at: SEA, day: '2026-12-30' });
    const plan = await release.planned({ ...view, width: 300 }, WINDOW);
    const none = await pixelsOf(plan);
    expect(whiteIn(none)).toBeLessThan(0.05);
    expect(apart(none, await pixelsOf(inWinter(plan, { snow: true, ice: false }))).length).toBe(0);
    expect(whiteIn(await pixelsOf(inWinter(plan, { snow: false, ice: true })))).toBeGreaterThan(0.6);
  });
});

describe('on the way in', { timeout: PATIENCE }, () => {
  /** How much light a picture gives as a whole, for red, green and blue. */
  const lightOf = (pixels: Buffer) => {
    return [0, 1, 2].map((colour) => {
      let sum = 0;
      for (let at = colour; at < pixels.length; at += 4) sum += ((pixels[at] ?? 0) / 255) ** 2.2;
      return sum;
    });
  };
  /** How far one picture is from another as a whole, in red, green or blue, as a share of the brightest of those. */
  const awayFrom = (pixels: Buffer, other: Buffer) => {
    const [one, two] = [lightOf(pixels), lightOf(other)];
    return Math.max(...one.map((sum, at) => Math.abs(sum - (two[at] ?? 0)))) / Math.max(...two);
  };
  const withoutTone = (plan: Plan): Plan => ({
    ...plan,
    lands: plan.lands.map(({ toned: _, ...land }) => land),
  });
  const { fromMetres, toMetres } = limits.pictures.ownColours;
  /** Here the globe is a desert, and shows none of the lakes that the rules for this ground know nothing of. */
  const DESERT = [10, 30] as const;

  test('the shapes of toned ground take the lead before two outlines could meet halfway', async () => {
    const { fromMetres, toMetres } = limits.pictures.coverShows;
    const plan = await release.planned(viewOf(DESERT, (fromMetres + toMetres) / 2), WINDOW);
    expect(plan.lands[0]?.toned).toBe(1);
    expect(plan.lands[0]?.covered).toBeLessThan(0.5);
    const withCover = (covered: number) =>
      pixelsOf({ ...plan, lands: plan.lands.map((land) => ({ ...land, covered })) });
    const coming = await pixelsOf(plan);
    const difference = (other: Buffer) =>
      coming.reduce((sum, byte, at) => sum + Math.abs(byte - (other[at] ?? 0)), 0);
    const before = difference(await withCover(0.03));
    const after = difference(await withCover(1));
    expect(after).toBeLessThan(before);
  });

  test('made ground has the colours of its globe once all of its shapes are out', async () => {
    const plan = await release.planned(viewOf(DESERT, fromMetres), WINDOW);
    expect(plan.lands[0]).toMatchObject({ covered: 1, toned: 1 });
    const globe = await pixelsOf({ ...plan, lands: [], stays: [] });
    const [toned, own] = [await pixelsOf(plan), await pixelsOf(withoutTone(plan))];
    // Its own colours are others, or this would show nothing.
    expect(awayFrom(own, globe)).toBeGreaterThan(0.2);
    expect(awayFrom(toned, globe)).toBeLessThan(0.07);
    // Its shapes are all there: wherever two spots of it differ, they still do.
    expect(apart(toned, globe).length).toBeGreaterThan(globe.length / 10);
  });

  test('and its own colours once it is close', async () => {
    const plan = await release.planned(viewOf(DESERT, toMetres), WINDOW);
    expect(plan.lands[0]?.toned).toBeUndefined();
    // The picture before may have had a tone. Nothing of that is left.
    const own = await pixelsOf(plan);
    await pixelsOf(await release.planned(viewOf(DESERT, fromMetres), WINDOW));
    expect(apart(own, await pixelsOf(plan)).length).toBe(0);
  });
});

describe('a finer level of made ground', { timeout: PATIENCE }, () => {
  // On the park sand and stone lie in patches on the grass.
  test('never shows a colour on its way in that neither it nor the coarser one has there', async () => {
    const radius = release.known.outside(HOME)?.body?.phases.at(-1)?.radius ?? 0;
    const near = await release.planned(viewOf([-12, 30], 2_000), WINDOW);
    const [some] = near.stays.flatMap(({ pages }) => pages);
    const finest = Math.max(...near.stays.flatMap(({ pages }) => pages.map(levelOf)));
    const comesOut = some?.comesOut ?? Number.NaN;
    // Halfway in, its covers count as large as one and a half times what is just large enough.
    const plan = await release.planned(
      viewOf([-12, 30], sizeOfCovers(radius, finest) / (1.5 * comesOut)),
      WINDOW,
    );
    const levels = plan.stays.flatMap(({ pages }) => pages.map(levelOf));
    expect(levels).toContain(finest);
    expect(levels).toContain(finest - 1);

    const [before, halfway, after] = [
      await pixelsOf(withCovers(plan, (page, level) => (level === finest ? undefined : page))),
      await pixelsOf(withCovers(plan, (page) => page)),
      await pixelsOf(
        withCovers(plan, (page, level) => (level === finest ? { ...page, comesOut: comesOut / 4 } : page)),
      ),
    ];
    // It is on its way: neither of the two pictures is there yet.
    expect(apart(before, halfway).length).toBeGreaterThan(1_000);
    expect(apart(after, halfway).length).toBeGreaterThan(1_000);
    const strange = halfway.filter((byte, at) => {
      const [one, other] = [before[at] ?? 0, after[at] ?? 0];
      return byte < Math.min(one, other) - 6 || byte > Math.max(one, other) + 6;
    });
    // Where the edge of a patch runs through a pixel, three colours may meet.
    expect(strange.length / halfway.length).toBeLessThan(0.002);
  });
});

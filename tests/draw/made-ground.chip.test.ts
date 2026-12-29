import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { madeFrom } from '../../contract/made.ts';
import type { View } from '../../contract/view.ts';
import type { Plan, StaysPageSeen } from '../../engine/plan/plan.ts';
import { sizeOfCovers } from '../../kit/templates/typical/sets.ts';
import { type OpenRelease, openRelease } from '../../tools/prove/release.ts';
import { openScreen, type Screen } from '../../tools/prove/screen.ts';
import { WINDOW } from '../../tools/prove/steps.ts';
import { cooked } from '../cook/cooked.ts';
import { worldWithMadeGround } from '../worlds/worlds.ts';

/* How ground that is made by rules is drawn. */

const REPOSITORY = resolve(import.meta.dirname, '../..');
const PATIENCE = 120_000;
const HOME = 'block:one/home';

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

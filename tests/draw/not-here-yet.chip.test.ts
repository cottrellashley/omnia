import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { FACES } from '../../contract/tiles.ts';
import type { AxesSeen, Need, Plan, TileSeen } from '../../engine/plan/plan.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { ballOf, type Light, lampOf, openPage } from './hand-made.ts';
import { startBrowser } from './kept.ts';

/* What a globe shows while the pages are on their way that say what lies on it, and what lights it. */

const REPOSITORY = resolve(import.meta.dirname, '../..');
const PATIENCE = 120_000;
const [ACROSS, DOWN, RADIUS] = [200, 120, 0.4] as const;
/** It stands to the right, so the left side of a ball that is drawn is in the night. */
const SUN = lampOf('sun', [20_000, 0, 0]);
const NEEDS: readonly Need[] = [{ outsides: 'of the parent' }];

let browser: PinnedBrowser;
let draw: Awaited<ReturnType<typeof openPage>>;
beforeAll(async () => {
  browser = await startBrowser(REPOSITORY);
  draw = await openPage(browser, { width: ACROSS, height: DOWN });
}, PATIENCE);
afterAll(() => browser?.close());

/** How bright a place on the ball is, counted from its middle in radii: to the right, and up. */
function brightAt(light: Light, right: number, up: number): number {
  const across = Math.floor(ACROSS / 2 + right * RADIUS * DOWN);
  return Math.max(...light(across, Math.floor(DOWN / 2 - up * RADIUS * DOWN)));
}

const PLACES = [0, 1, 2, 3, 4, 5].flatMap((turn) => {
  return [0.3, 0.6, 0.85].map((far) => [far * Math.cos(turn), far * Math.sin(turn)] as const);
});

function globe(areLooksHeld: boolean, tiles?: readonly TileSeen[]): Partial<Plan> {
  const ball = ballOf('globe', [0, 0, 0], RADIUS, { ball: { look: 'bare rock', areLooksHeld } });
  const { thing, at, radius } = ball;
  if (!tiles) return { things: [ball] };
  const axes = ball.ball?.axes as AxesSeen;
  const read = { level: tiles[0]?.tile.level ?? 0, halved: 0, stretched: 1, counts: 1, tiles };
  const layer = { map: 'map', layer: 'ice', look: 'ice', axes, ...read };
  return {
    things: [{ ...ball, drawn: 'globe' }],
    globes: [{ of: thing, gone: 1, at, radius, axes, layers: [layer] }],
  };
}

describe('a globe that is not here yet', { timeout: PATIENCE }, () => {
  test('is a plain disc, neither night nor day, whatever is known of its lamp', async () => {
    const waits = globe(false);
    const [lit, unlit] = [
      await draw({ ...waits, lamps: [SUN], needs: NEEDS }),
      await draw({ ...waits, needs: NEEDS }),
    ];
    const day = await draw({ things: [ballOf('ice', [0, 0, 0], RADIUS)], lamps: [SUN] });
    const night = await draw({ things: [ballOf('ice', [0, 0, 0], RADIUS)] });
    for (const [right, up] of PLACES) {
      const here = brightAt(lit, right, up);
      expect(brightAt(unlit, right, up)).toBeCloseTo(here, 2);
      expect(brightAt(lit, -right, -up)).toBeCloseTo(here, 2);
      expect(here).toBeGreaterThan(0.02);
    }
    expect(brightAt(lit, 0, 0)).toBeGreaterThan(brightAt(night, 0, 0));
    expect(brightAt(lit, 0.6, 0)).toBeLessThan(0.5 * brightAt(day, 0.6, 0));
  });

  test('a globe whose lamp may still come is not drawn as night', async () => {
    const waits = await draw({ ...globe(true), needs: NEEDS });
    const disc = await draw({ ...globe(false), needs: NEEDS });
    // Here everything has come, and nothing shines.
    const night = await draw(globe(true));
    for (const [right, up] of PLACES) {
      expect(brightAt(waits, right, up)).toBeCloseTo(brightAt(disc, right, up), 5);
      expect(brightAt(waits, right, up)).toBeGreaterThan(4 * brightAt(night, right, up));
    }
  });

  test('shows what its tiles tell, and nothing of the rest', async () => {
    const face = FACES.findIndex(({ middle }) => middle[0] === 1);
    // To the right the tiles are here, and to the left they are on their way.
    const tiles = [0, 1].flatMap((y) => [
      { tile: { face, level: 1, x: 0, y } },
      { tile: { face, level: 1, x: 1, y }, shown: { now: 'whole' } as const },
    ]);
    const light = lampOf('sun', [0, 0, 20_000]);
    const part = await draw({ ...globe(false, tiles), lamps: [light], needs: NEEDS });
    const all = await draw({ ...globe(true, tiles), lamps: [light] });
    const none = await draw({ ...globe(false), lamps: [light], needs: NEEDS });
    for (const up of [-0.3, 0, 0.3]) {
      expect(brightAt(part, 0.3, up)).toBeCloseTo(brightAt(all, 0.3, up), 1);
      expect(brightAt(part, 0.3, up)).toBeGreaterThan(0.3);
      expect(brightAt(part, -0.3, up)).toBeCloseTo(brightAt(none, -0.3, up), 5);
      expect(brightAt(part, -0.3, up)).toBeLessThan(0.7 * brightAt(all, -0.3, up));
    }
  });

  test('comes out of the plain disc evenly where its tiles come late', async () => {
    const face = FACES.findIndex(({ middle }) => middle[0] === 1);
    const tile = { face, level: 0, x: 0, y: 0 };
    const lamps = [lampOf('sun', [0, 0, 20_000])];
    const bright: number[] = [];
    for (const counts of [0, 0.25, 0.5, 0.75, 1]) {
      const shown = { now: 'whole' } as const;
      const seen: TileSeen = { tile, shown, meanwhile: counts > 0 ? [{ shown, of: tile, counts }] : [] };
      const light = await draw({ ...globe(false, [seen]), lamps, needs: NEEDS });
      bright.push(brightAt(light, 0.2, 0.2));
    }
    const [first = 0, last = 0] = [bright[0], bright.at(-1)];
    expect(last - first).toBeGreaterThan(0.3);
    for (const [at, now] of bright.slice(1).entries()) {
      const step = (now - (bright[at] ?? 0)) / (last - first);
      expect(step, JSON.stringify(bright)).toBeGreaterThan(0.05);
      expect(step, JSON.stringify(bright)).toBeLessThan(0.45);
    }
  });
});

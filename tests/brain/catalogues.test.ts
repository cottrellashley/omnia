import { describe, expect, test } from 'vitest';
import { BYTES_A_LIGHT } from '../../contract/catalogue-page.ts';
import type { ListedLight } from '../../contract/catalogues.ts';
import type { CatalogueOutside } from '../../contract/outside.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import { COMES_OUT } from '../../engine/brain/coming.ts';
import { outlookOf, planOf } from '../../engine/brain/plan.ts';
import type { Known } from '../../engine/plan/known.ts';
import { isSettled } from '../../engine/plan/plan.ts';
import { ROOM } from '../../engine/plan/space.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { tinyWorld } from '../worlds/worlds.ts';
import { blockOf, knownIn, nameFrom } from './known.ts';
import { lights, lookAtAll } from './strewn.ts';
import { WINDOW } from './views.ts';

/* When a picture shows the lights that somebody has found one by one, and how they come and go. */

const world = tinyWorld('one');
const known = knownIn(blockOf(world));
const SYSTEM = 'block:one/system';
const { firstView, present } = world.release;
const inYear = (year: number): ExactDate => ({ day: Math.round((year - 2000) * 365.2425), nanoseconds: 0 });

/** The system, so wide, on a date. */
function viewOf(width: number, date = present): View {
  return { ...firstView, chosen: SYSTEM, pin: { follows: 'stars' }, width, date };
}

const listed = known.outside(SYSTEM)?.catalogue as CatalogueOutside;
/** The same world while the page with the lights is on its way, and so many seconds after it has come. */
const without: Known = { ...known, isHeld: (page) => page !== listed.page };
const since = (seconds: number): Known => ({ ...known, late: new Map([[listed.page, seconds]]) });

const CLOSE = 1e12;

describe('the page of a catalogue', () => {
  test('is asked for by a picture that shows it, and what stood in its place stays until it is here', () => {
    const [before, plan] = [planOf(without, viewOf(CLOSE), WINDOW), planOf(known, viewOf(CLOSE), WINDOW)];
    expect(before.needs).toEqual([{ catalogue: listed.page, bytes: listed.count * BYTES_A_LIGHT }]);
    expect(before.catalogue).toBeUndefined();
    expect(before.restsOn.pages).not.toContain(listed.page);
    expect(plan.needs).toEqual([]);
    expect(plan.catalogue).toMatchObject({ of: SYSTEM, page: listed.page, count: 8, strength: 1 });
    expect(plan.restsOn.pages).toContain(listed.page);
    // The stars by rule are the same in both, and the chip lets the bright ones make way.
    expect(plan.strewn).toEqual(before.strewn);
    expect(plan.exposure).toBe(before.exposure);
  });

  test('is asked for ahead as well, held or not', () => {
    const need = { catalogue: listed.page, bytes: listed.count * BYTES_A_LIGHT };
    for (const held of [known, without]) {
      expect(outlookOf(held, viewOf(CLOSE), WINDOW).besides).toContainEqual(need);
    }
  });

  test('brings lights that come out evenly where it is late, and a picture is settled only then', () => {
    let last = 0;
    for (let at = 0; at <= 40; at += 1) {
      const plan = planOf(since((at / 40) * COMES_OUT), viewOf(CLOSE), WINDOW);
      const { strength } = plan.catalogue ?? { strength: 0 };
      // From the first instant on the picture rests on it, so nobody lets it go again.
      expect(plan.restsOn.pages).toContain(listed.page);
      expect(plan.needs).toEqual([]);
      expect(strength).toBeGreaterThanOrEqual(last);
      expect(strength - last).toBeLessThan(0.05);
      expect(isSettled(plan)).toBe(at === 40);
      last = strength;
    }
    expect(last).toBe(1);
  });
});

test('a zoom through all widths lets it come and go gently, and none shows over a ground', () => {
  let last: number | undefined;
  const seen: number[] = [];
  for (let width = 1e21; width > 100; width /= 1.02) {
    const { catalogue, globes, lands } = planOf(known, viewOf(width), WINDOW);
    const { strength } = catalogue ?? { strength: 0 };
    expect(Math.abs(strength - (last ?? strength)), `${width}`).toBeLessThan(0.05);
    expect(strength > 0 && globes.length + lands.length > 0 && width < 1e5, `${width}`).toBe(false);
    last = strength;
    seen.push(strength);
  }
  expect(seen[0]).toBe(0);
  expect(Math.max(...seen)).toBe(1);
});

test('it counts as far as its recipe says for the date, and nobody asks for its page before that', () => {
  const at = (year: number) => planOf(known, viewOf(CLOSE, inYear(year)), WINDOW);
  expect(at(-2_000_100).catalogue).toBeUndefined();
  expect(outlookOf(known, viewOf(CLOSE, inYear(-2_000_100)), WINDOW).besides).not.toContainEqual(
    expect.objectContaining({ catalogue: listed.page }),
  );
  expect(at(-1_100_000).catalogue?.strength).toBeCloseTo(0.5, 2);
  const { since: seconds = 0, strength } = at(-100_000).catalogue ?? {};
  expect(strength).toBe(1);
  // Each light is as far on its way as the years that are still to go until its row holds.
  expect(seconds / (-102_000 * 365.2425 * 86400)).toBeCloseTo(1, 4);
});

describe('beside swarms', () => {
  const AT = [2.5e20, 0, 0] as const;
  const rule = lights({
    seed: 5,
    count: 1e11,
    spread: { disc: { radius: 5e20, half: 1.5e20, thick: 1e19 } },
  });
  const others = { id: 'block:galaxy', at: [0, 0, 0], strewn: { swarms: [rule] } } as const;
  const catalogueOf = (page: string): CatalogueOutside => ({
    ...listed,
    page: page.repeat(32),
    radius: 3e18,
  });
  const looking = { width: 1e18, from: [20, 30], at: AT } as const;

  test('its lights are drawn as the stars by rule are that make way for them', () => {
    const one = { id: 'block:one', at: AT, strewn: { catalogue: catalogueOf('a') } } as const;
    const { catalogue, strewn } = lookAtAll([others, one], looking, WINDOW);
    const [swarm] = strewn[0]?.swarms ?? [];
    expect(swarm?.left).toBeGreaterThan(0);
    expect(catalogue).toMatchObject({ faintest: swarm?.faintest, left: swarm?.left });
    // Without any light in the picture there is no measure of how bright it is to be drawn.
    expect(lookAtAll([one], looking, WINDOW).catalogue).toBeUndefined();
  });

  test('of two that count as much a picture shows the nearer one', () => {
    const [near, far] = [
      { id: 'block:near', at: [2.5e20, 1e17, 0], strewn: { catalogue: catalogueOf('a') } },
      { id: 'block:far', at: [2.5e20, -6e17, 0], strewn: { catalogue: catalogueOf('b') } },
    ] as const;
    for (const all of [
      [others, near, far],
      [others, far, near],
    ]) {
      expect(lookAtAll(all, looking, WINDOW).catalogue?.of).toBe('block:near');
    }
  });
});

test('the chip has room for as many lights as the cook lets through', () => {
  expect(ROOM.listed).toBe(limits.line.catalogue.atMostLights);
  // And the page that holds so many is no larger than one may be, if it is not packed at all well.
  expect((ROOM.listed * BYTES_A_LIGHT) / 1024 / 1.2).toBeLessThan(limits.line.catalogue.atMostKiB);
  const row: ListedLight = [1, 0, 0, 0, 0, 0, 1, 1];
  expect(row).toHaveLength(8);
});

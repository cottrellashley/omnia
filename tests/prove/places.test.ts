import { beforeAll, describe, expect, test } from 'vitest';
import { shelfInMemory } from '../../cook/shelf.ts';
import { zoomTo } from '../../engine/brain/moves.ts';
import type { LandSeen, Plan, Spot, StaysSeen } from '../../engine/plan/plan.ts';
import { inPlacesOf, partOf, spotsIn, together } from '../../tools/prove/places.ts';
import { type OpenRelease, openRelease } from '../../tools/prove/release.ts';
import { drawnBy, WINDOW } from '../../tools/prove/steps.ts';
import { coarser, cooked } from '../cook/cooked.ts';
import { giants } from '../draw/giants/giants.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';

describe.for(WORLDS)('the pictures of world %s in the places of others', (name) => {
  let opened: OpenRelease;
  beforeAll(async () => {
    const { shelf } = await cooked(coarser(tinyWorld(name), 4));
    opened = await openRelease(shelf, name);
  }, 60_000);
  const viewAt = (nearer: number) => {
    const { known } = opened;
    const { firstView } = known.release;
    const view = zoomTo(known, { ...firstView, release: name }, firstView.width / nearer);
    if (!view) throw new Error('Nothing says what the first view is about.');
    return view;
  };
  const inPlaces = async (from: number, to: number): Promise<[held: Plan, after: Plan]> => {
    const { known, planned } = opened;
    const [before, after] = [await planned(viewAt(from), WINDOW), await planned(viewAt(to), WINDOW)];
    return [inPlacesOf(before, after, spotsIn(known, viewAt(to))), after];
  };

  test('a picture in its own places is itself', async () => {
    for (const nearer of [0.01, 0.3, 1, 1.7]) {
      const [held, after] = await inPlaces(nearer, nearer);
      expect(drawnBy(held)).toBe(drawnBy(after));
    }
  });

  test('a picture with nothing new in it is itself, and in two parts it is whole', async () => {
    for (const nearer of [0.01, 0.3, 1, 1.7]) {
      const [, plan] = await inPlaces(nearer, nearer);
      const nothing = partOf(plan, plan, 'here alone');
      expect(drawnBy(together(plan, nothing))).toBe(drawnBy(plan));
      const none = { ...nothing, globes: [], things: [] };
      expect(drawnBy(together(none, plan))).toBe(drawnBy(plan));
    }
  });

  test('everything is where the other picture has it, and drawn as the first one does', async () => {
    const [held, after] = await inPlaces(1, 1.03);
    expect(held.things.length).toBeGreaterThan(0);
    for (const thing of held.things) {
      const same = after.things.find((other) => other.thing === thing.thing);
      if (same) expect([thing.at, thing.radius]).toEqual([same.at, same.radius]);
    }
    const [first] = held.globes;
    expect(first?.axes).toEqual(after.globes[0]?.axes);
    expect(held.width).toBe(after.width);
    expect(held.eye).toEqual(after.eye);
  });

  test('a thing that the other picture leaves out is where that view would have it', async () => {
    let [left, asked] = [0, 0];
    // On the way in from far out, one thing after another comes to lie beside the picture. No step of the way is left out.
    for (let nearer = 1e-6; nearer < 0.1; nearer *= 1.5) {
      const [held, after] = await inPlaces(nearer, 1.5 * nearer);
      const spots = spotsIn(opened.known, viewAt(1.5 * nearer));
      for (const { thing, at } of held.things) {
        if (after.things.some((other) => other.thing === thing)) continue;
        left += 1;
        if (!spots.has(thing)) continue;
        asked += 1;
        expect(at).toEqual(spots.get(thing));
      }
    }
    expect(left).toBeGreaterThan(1);
    expect(asked).toBeGreaterThan(1);
  });
});

/* A town whose ground rises, is covered, and gives its houses other pages and its land other tiles on the way in. */
describe('the ground close by in the places of another picture', () => {
  let opened: OpenRelease;
  beforeAll(async () => {
    const { shelf } = await cooked(giants());
    opened = await openRelease(shelf, 'giants');
  }, 60_000);
  const viewAt = (width: number) => {
    const { known } = opened;
    const view = zoomTo(known, { ...known.release.firstView, release: 'giants' }, width);
    if (!view) throw new Error('Nothing says what the first view is about.');
    return view;
  };

  test('each tile and each page lies where the other picture has it, whoever else is in either', async () => {
    const { known, planned } = opened;
    const count = { tiles: 0, pages: 0, others: 0 };
    for (let width = 11_500; width > 100; width /= 1.4) {
      const [before, after] = [
        await planned(viewAt(width), WINDOW),
        await planned(viewAt(width / 1.15), WINDOW),
      ];
      const held = inPlacesOf(before, after, spotsIn(known, viewAt(width / 1.15)));
      expect(held.lands).toHaveLength(before.lands.length);
      for (const [at, land] of held.lands.entries()) {
        const { tiles, ...same } = after.lands[at] as LandSeen;
        const { tiles: placed, ...others } = land;
        expect(others).toEqual(same);
        for (const one of placed) {
          const its = tiles.find(({ tile }) => JSON.stringify(tile) === JSON.stringify(one.tile));
          if (!its) count.others += 1;
          else {
            count.tiles += 1;
            isClose(one, its);
          }
        }
      }
      for (const [at, stays] of held.stays.entries()) {
        const { pages, ...same } = after.stays[at] as StaysSeen;
        const { pages: placed, ...others } = stays;
        isClose(others, same);
        for (const one of placed) {
          const its = pages.find(({ page }) => page === one.page);
          if (!its) count.others += 1;
          else {
            count.pages += 1;
            isClose({ ...one, least: 0 }, { ...its, least: 0 });
          }
        }
      }
    }
    expect(Math.min(count.tiles, count.pages, count.others), JSON.stringify(count)).toBeGreaterThan(10);
  });

  test('ground that the other picture does not have goes with its ball', async () => {
    const { known, planned } = opened;
    const [near, far] = [await planned(viewAt(11_000), WINDOW), await planned(viewAt(12_500), WINDOW)];
    expect([near.lands.length, far.lands.length]).toEqual([1, 0]);
    const held = inPlacesOf(near, far, spotsIn(known, viewAt(12_500)));
    const alone = await planned(viewAt(11_000), WINDOW);
    // Seen from further off, the same ground is smaller by as much, and lies round the same middle.
    const [land, own] = [held.lands[0], alone.lands[0]] as [LandSeen, LandSeen];
    expect(land.risen).toBe(own.risen);
    expect(land.rim.ends / own.rim.ends).toBeCloseTo(11_000 / 12_500, 9);
    for (const [at, { near }] of land.tiles.entries()) {
      const middle = far.things.find(({ thing }) => thing === land.on)?.at as Spot;
      const outward = near.at.map((part, axis) => part - (middle[axis] ?? 0));
      expect(Math.hypot(...outward) / (land.tiles[at]?.radius ?? 0)).toBeCloseTo(1, 9);
    }
  });
});

/** Two parts of a plan that say the same, but for the last digits of what was worked out in two ways. */
function isClose(one: unknown, other: unknown): void {
  if (typeof one === 'number' && typeof other === 'number') {
    expect(Math.abs(one - other)).toBeLessThan(1e-7 * Math.max(1, Math.abs(other)));
    return;
  }
  if (typeof one !== 'object' || one === null) {
    expect(one).toEqual(other);
    return;
  }
  const [is, its] = [one, other].map((part) => Object.entries(part as object)) as [Parts, Parts];
  expect(is.map(([name]) => name).sort()).toEqual(its.map(([name]) => name).sort());
  const named = new Map(its);
  for (const [name, part] of is) isClose(part, named.get(name));
}
type Parts = [name: string, part: unknown][];

test('a release that lies on no shelf is not opened', async () => {
  await expect(openRelease(shelfInMemory(), 'nowhere')).rejects.toThrow('nowhere');
});

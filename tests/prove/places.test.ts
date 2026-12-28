import { beforeAll, describe, expect, test } from 'vitest';
import { shelfInMemory } from '../../cook/shelf.ts';
import { zoomTo } from '../../engine/brain/moves.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import { inPlacesOf, partOf, spotsIn, together } from '../../tools/prove/places.ts';
import { type OpenRelease, openRelease } from '../../tools/prove/release.ts';
import { drawnBy, WINDOW } from '../../tools/prove/steps.ts';
import { coarser, cooked } from '../cook/cooked.ts';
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

test('a release that lies on no shelf is not opened', async () => {
  await expect(openRelease(shelfInMemory(), 'nowhere')).rejects.toThrow('nowhere');
});

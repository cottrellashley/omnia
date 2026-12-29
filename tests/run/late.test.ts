import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import type { Tile } from '../../contract/tiles.ts';
import type { View } from '../../contract/view.ts';
import { COMES_OUT } from '../../engine/brain/coming.ts';
import { pagesOf } from '../../engine/brain/cuts.ts';
import { quarterOf } from '../../engine/brain/entries.ts';
import { isSettled, type Plan, type TiledLayer, type TileSeen } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { type Lots, lotsOf } from '../brain/views.ts';
import { coarser, cooked } from '../cook/cooked.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { Host, pagesOn } from './host.ts';
import { Visitor } from './visitor.ts';

/*
 * The engine as it is wired, over a line on which each page comes in its own time. Whatever comes late, no picture leaps:
 * each is drawn from nearly the same as the one before it.
 */

afterEach(() => vi.unstubAllGlobals());

/** What a tile is drawn from, and how much each of that counts, by the names of the pages. */
type Shares = ReadonlyMap<string, number>;

function sharesOf({ shown, behind, meanwhile }: TileSeen, counts: number): Shares {
  const parts = meanwhile ?? [
    ...(shown ? [{ shown, counts: behind ? counts : 1 }] : []),
    ...(behind ? [{ shown: behind, counts: 1 - counts }] : []),
  ];
  const shares = new Map<string, number>();
  for (const { shown, counts } of parts) {
    const name = JSON.stringify([shown.now, shown.next?.grid]);
    shares.set(name, (shares.get(name) ?? 0) + counts);
  }
  return shares;
}

/** How much of a tile is drawn from something else than before. What is left of 1 is the coarse look. */
function changed(before: Shares, after: Shares): number {
  let [grown, all] = [0, 0];
  for (const [name, own] of after) grown += Math.max(0, own - (before.get(name) ?? 0));
  for (const own of before.values()) all += own;
  for (const own of after.values()) all -= own;
  return Math.max(grown, grown + all);
}

const nameOf = ({ face, level, x, y }: Tile) => `${face} ${level} ${x} ${y}`;

/** The layers of the globes of a plan, by what each is a layer of. */
function layersOf({ globes }: Plan): ReadonlyMap<string, TiledLayer> {
  return new Map(
    globes.flatMap(({ of, layers }) => {
      return layers.map(
        (layer) => [`${of} ${layer.map} ${layer.layer} ${layer.plate ?? ''}`, layer] as const,
      );
    }),
  );
}

describe.each(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = coarser(tinyWorld(name), 4);
  const { name: release } = world.release;
  let pages: Awaited<ReturnType<typeof pagesOn>>;
  beforeAll(async () => {
    pages = await pagesOn((await cooked(world)).shelf);
  }, 60_000);

  function viewOfGround(lots: Lots): View {
    const view = lots.viewOfGround();
    return { ...view, layers: view.layers.filter((layer) => world.release.layers.includes(layer)) };
  }

  test('no picture leaps, neither while the view goes in or out nor once it stands', () => {
    const lots = lotsOf(world, 3602n);
    const count = { late: 0, 'over a change of level': 0, compared: 0 };
    for (let at = 0; at < 30; at += 1) {
      const host = new Host(pages);
      host.lateOf = () => lots.whole(0, 700);
      let last: { readonly plan: Plan; readonly now: number } | undefined;
      const visitor: Visitor = new Visitor(host, release, {
        first: viewOfGround(lots),
        sees(_, { plan }) {
          if (!plan) throw new Error('A picture was shown without a plan.');
          if (last) expectNoLeap(last.plan, plan, (host.now - last.now) / 1000);
          last = { plan, now: host.now };
        },
      });
      const { doublingsPerSecond } = limits.content.growing;
      const zoom = 2 ** ((lots.isSo(2) ? 1 : -1) * (doublingsPerSecond / 60));
      visitor.goOn(lots.whole(100, 900));
      visitor.goOn(1_500, () => visitor.shown && visitor.act({ zoom }));
      expect(visitor.untilSettled()).toBeLessThan(5_000);
      expect(last && isSettled(last.plan)).toBe(true);
    }
    expect(count.late).toBeGreaterThan(500);
    expect(count['over a change of level']).toBeGreaterThan(20);

    function expectNoLeap(before: Plan, after: Plan, seconds: number): void {
      const old = layersOf(before);
      for (const [layer, { level, counts, tiles }] of layersOf(after)) {
        const was = old.get(layer);
        // From one level to the next both ends of the way count for nothing.
        if (!was || Math.abs(was.level - level) > 1) continue;
        const goes = was.level === level ? Math.abs(counts - was.counts) : 1 - Math.abs(counts - was.counts);
        const known = new Map(was.tiles.map((seen) => [nameOf(seen.tile), seen]));
        for (const seen of tiles) {
          const { tile } = seen;
          const same = was.level < level ? quarterOf(tile) : was.level === level ? tile : undefined;
          const other = same
            ? known.get(nameOf(same))
            : was.tiles.find(({ tile: one }) => nameOf(quarterOf(one) as Tile) === nameOf(tile));
          // What a page of the directory says without any grid has no page that could be late.
          if (!other || [seen.shown, seen.behind].some((shown) => shown && [...pagesOf(shown)].length === 0))
            continue;
          const change = changed(sharesOf(other, was.counts), sharesOf(seen, counts));
          expect(change, `${layer} ${nameOf(tile)}`).toBeLessThan(goes + seconds / COMES_OUT + 1e-6);
          count.compared += 1;
          if (after.isComingOut && seen.meanwhile) count.late += 1;
          if (was.level !== level) count['over a change of level'] += 1;
        }
      }
    }
  });
});

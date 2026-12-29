import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import { type PageName, tileOver } from '../../contract/pages.ts';
import type { Tile } from '../../contract/tiles.ts';
import { addSpan, compareDates, inSteps, spanOfSteps } from '../../contract/time/dates.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { AT_REST, type Going, nextPages, viewAfter } from '../../engine/brain/ahead.ts';
import { pagesOf } from '../../engine/brain/cuts.ts';
import { widthAt } from '../../engine/brain/perspective.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { halvesOf } from '../../engine/brain/shares.ts';
import { tilesIn } from '../../engine/brain/tiles.ts';
import type { Known } from '../../engine/plan/known.ts';
import { type Globe, isSettled, type Need, type Plan } from '../../engine/plan/plan.ts';
import { ownWidth, widestOn, wideWith } from '../oracles/growth.ts';
import { levelFor } from '../oracles/tiles.ts';
import { alwaysAt, tinyWorld, WORLDS } from '../worlds/worlds.ts';
import {
  blockOf,
  finelyMapped,
  furthestBehind,
  type Held,
  isIn,
  knownIn,
  NOTHING_HELD,
  widthTo,
  withAll,
} from './known.ts';
import { type Lots, lotsOf, sideWith, WINDOW } from './views.ts';

/*
 * What is asked for next, and what is there once it has come. The order of the tiles of one map is tested in
 * `order.test.ts`. Here it goes by the pictures that really lie ahead of a view, down to the pages of each tile.
 */

/** How long it takes until a page that is asked for now can be drawn, in ms. */
const WAIT = 170;

/** How large a pixel is, in widths. */
const PIXEL = 1 / Math.min(WINDOW.quality.across, WINDOW.quality.down);

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = finelyMapped(tinyWorld(name));
  const block = blockOf(world);
  /** All of it, held at once. */
  const known = knownIn(block);
  const { present, ruler } = world.release;

  /** All the pages that are given while none of them comes, in order. */
  function given(held: Held, view: View, going: Going, end?: View): Need[] {
    return inParts(held, view, going, end).flat();
  }

  /** The same, from each pause to the next one. */
  function inParts(held: Held, view: View, going: Going, end?: View): Need[][] {
    const parts: Need[][] = [[]];
    let now = held;
    const isComing = (page: Need) => isIn(now, page);
    for (const page of nextPages(knownIn(block, held), view, WINDOW, { going, wait: WAIT, end }, isComing)) {
      if (page === 'pause') {
        parts.push([]);
        continue;
      }
      if (page === 'breath') continue;
      parts.at(-1)?.push(page);
      now = withAll(now, [page]);
    }
    return parts;
  }

  /** Loads all that is asked for and starts anew when it has come, until there is nothing more to ask for. */
  function loaded(view: View, going: Going, first = NOTHING_HELD): { held: Held; answers: Need[][] } {
    let held = first;
    const answers: Need[][] = [];
    while (answers.length < 12) {
      const next = given(held, view, going);
      if (next.length === 0) return { held, answers };
      held = withAll(held, next);
      answers.push(next);
    }
    throw new Error(`After twelve answers there is more to ask for: ${JSON.stringify(view)}`);
  }

  /** A view that goes on in one way or another, or in several at once. Its date runs at a pace, or by the flow of a thing. */
  function onTheMove(lots: Lots): { readonly view: View; readonly going: Going } {
    const speed = () => (lots.isSo() ? 0 : lots.between(-1.5, 1.5));
    const days = lots.isSo() ? 0 : Math.trunc(10 ** lots.between(0, 11)) * lots.oneOf([1, -1]);
    return {
      view: { ...lots.viewOfGround(), pace: lots.oneOf([{ days, nanoseconds: 0 }, 'flow', 'flow back']) },
      going: { zoom: speed(), hand: [speed(), speed()] },
    };
  }

  test('a view that stands still stays the same one, and else it goes on by its speeds', () => {
    const lots = lotsOf(world, 101n);
    for (let at = 0; at < 300; at += 1) {
      const view = lots.view();
      expect(viewAfter(known, view, WINDOW, AT_REST, 400)).toBe(view);
      const zoom = lots.between(-2, 2);
      const { width } = viewAfter(known, view, WINDOW, { zoom, hand: [0, 0] }, 400);
      const widest = widestOn(world, view.chosen, view.date);
      const wide = Math.min(widest, Math.max(ruler.smallest, view.width * 10 ** (0.4 * zoom)));
      expect(width / wide).toBeCloseTo(1, 12);
      const pace = { days: lots.whole(-90, 90), nanoseconds: lots.whole(0, 1000) };
      const later = addSpan(view.date, spanOfSteps(inSteps(pace) * 400n, 1000n));
      const after = viewAfter(known, { ...view, pace }, WINDOW, AT_REST, 400);
      if (compareDates(later, present) < 0 && compareDates(later, world.release.start) > 0) {
        expect(after.date).toEqual(later);
      }
      // Whatever shows most of the whole goes along as that grows.
      const own = ownWidth(world, view.chosen, view.width, view.date);
      expect(after.width / wideWith(world, view.chosen, own, after.date)).toBeCloseTo(1, 9);
    }
  });

  /** A view of a ground as a click can have left it. From close by, that never sends the eye far beyond the ground. */
  function afterClick(lots: Lots): View {
    const { away, ...view } = lots.viewOfGround();
    const [right = 0, up = 0] = away?.by ?? [];
    return { ...view, ...(away && { away: { ...away, by: [right, up, 0] } }) };
  }

  test('at rest, whoever takes all of it has a settled picture, and one that is true round it and on the way out', () => {
    const lots = lotsOf(world, 102n);
    let [behind, finer] = [0, 0];
    for (let at = 0; at < 80; at += 1) {
      const view = afterClick(lots);
      const { held, answers } = loaded(view, AT_REST);
      // The page of a thing, then what lies round it with the directory of its maps, and then the tiles.
      expect(answers.length, JSON.stringify(view)).toBeLessThanOrEqual(3);
      const now = knownIn(block, held);
      const plan = planOf(now, view, WINDOW);
      expect(isSettled(plan)).toBe(true);
      expect(plan, JSON.stringify(view)).toEqual(planOf(known, view, WINDOW));
      for (const [times, levels] of [
        [2, 1],
        [4, 2],
        [8, 2],
        [16, 2],
      ] as const) {
        const wider = furthestBehind(planOf(now, widthTo(known, view, view.width * times), WINDOW));
        expect(wider, `${times} times as wide as ${JSON.stringify(view)}`).toBeLessThanOrEqual(levels);
        if (wider > 0) behind += 1;
      }
      // On the way in nobody waits for what the directory says of the quarters of a tile.
      for (const { of, map, level, tiles } of plan.globes.flatMap(({ of, layers }) =>
        layers.map((layer) => ({ of, ...layer })),
      )) {
        const { finest = 0 } = known.outside(of)?.maps.find((one) => one.name === map) ?? {};
        for (const { tile, shown } of level < finest ? tiles : []) {
          if (typeof shown?.now !== 'object') continue;
          const quarter = { face: tile.face, level: level + 1, x: 2 * tile.x + 1, y: 2 * tile.y };
          expect(now.tiles(of, map, tileOver(quarter)), JSON.stringify(view)).toBeDefined();
          finer += 1;
        }
      }
    }
    expect(behind).toBeGreaterThan(50);
    expect(finer).toBeGreaterThan(500);
  });

  function isOfDirectory(page: Need): boolean {
    return 'directory' in page && page.directory.holds === 'tiles';
  }

  test('on the move, the pictures that lie ahead are true once it has come', () => {
    const lots = lotsOf(world, 103n);
    let moved = 0;
    for (let at = 0; at < 60; at += 1) {
      const { view, going } = onTheMove(lots);
      const now = knownIn(block, loaded(view, going).held);
      for (const ms of [0, 150, 300]) {
        const later = viewAfter(known, view, WINDOW, going, WAIT + ms);
        const words = `after ${ms} ms, with ${JSON.stringify(going)} from ${JSON.stringify(view)}`;
        const plan = planOf(now, later, WINDOW);
        if (ms > 0) expect(furthestBehind(plan), words).toBeLessThanOrEqual(2);
        if (JSON.stringify(later) !== JSON.stringify(view) && plan.globes.length > 0) moved += 1;
      }
    }
    expect(moved).toBeGreaterThan(50);
  });

  test('first come the pages that say what is there, and none comes twice or while it is here', () => {
    const lots = lotsOf(world, 104n);
    for (let at = 0; at < 60; at += 1) {
      const { view, going } = onTheMove(lots);
      const { answers } = loaded(view, going);
      const some = answers.flat().filter(() => lots.isSo());
      const held = withAll(NOTHING_HELD, some);
      const next = given(held, view, going);
      expect(next.filter((page) => isIn(held, page))).toEqual([]);
      // The land has its shape without its climate, and nothing waits for the lights of a catalogue. So both of them come in
      // turn with the tiles of the maps.
      const isLater = next.map(
        (page) => 'tile' in page || 'climate' in page || 'catalogue' in page || isOfDirectory(page),
      );
      expect(isLater).toEqual(isLater.toSorted((a, b) => Number(a) - Number(b)));
      expect(new Set(next.map((page) => JSON.stringify(page))).size).toBe(next.length);
    }
  });

  test('on a flight, every other page is one of the view at which it ends', () => {
    const lots = lotsOf(world, 107n);
    let count = 0;
    for (let at = 0; at < 60; at += 1) {
      const [{ view, going }, end] = [onTheMove(lots), afterClick(lots)];
      // What the directory says is held, as far as it is of these pictures. So their tiles are asked for.
      const { directory } = loaded(end, AT_REST, loaded(view, going).held).held;
      const held: Held = { ...NOTHING_HELD, directory };
      const flight = given(held, view, going, end);
      const [there = []] = inParts(held, end, AT_REST);
      const [onTheWay = []] = inParts(held, view, going);
      const ofBoth = Math.min(there.length, onTheWay.length);
      const isOfEnd = (page: Need) => there.some((one) => JSON.stringify(one) === JSON.stringify(page));
      for (let many = 1; many <= ofBoth; many += 1) {
        expect(flight.slice(0, 2 * many).filter(isOfEnd).length).toBeGreaterThanOrEqual(many);
      }
      // And nothing is lost, neither of the pictures on the way nor of the last one.
      const all = withAll(held, flight);
      for (const page of [...given(held, end, AT_REST), ...given(held, view, going)]) {
        expect(isIn(all, page)).toBe(true);
      }
      count += ofBoth;
    }
    expect(count).toBeGreaterThan(500);
  });

  test('the pages of a map come in the order that is written in D-0066, picture by picture', () => {
    const lots = lotsOf(world, 106n);
    const count = { wanted: 0, more: 0, early: 0 };
    for (let at = 0; at < 80; at += 1) {
      const { view, going } = onTheMove(lots);
      const { wanted, more, early } = comparedWithPlans(known, view, going);
      count.wanted += wanted;
      count.more += more;
      count.early += early;
    }
    expect(count.wanted).toBeGreaterThan(1_000);
    // Of a coarse tile a picture may show only a part in which there is nothing. Such a tile is asked for as well.
    expect(count.more / count.wanted).toBeLessThan(0.05);
    // So now and then one comes before the first step whose picture shows anything of it.
    expect(count.early / count.wanted).toBeLessThan(0.002);
  });

  test('of a planet that is seen on edge past a small moon, no finer tiles are asked for than a picture draws', () => {
    const lots = lotsOf(world, 107n);
    const { planet, moon } = planetAndMoon();
    const { body, maps } = known.outside(planet) as Outside;
    // The moon goes round so low that the eye sees the ground of the planet from close by, and its edge from there.
    const low = 1.1;
    const radius = low * (body?.phases.at(-1)?.radius ?? 0);
    const small: World = {
      ...world,
      things: world.things.map((thing) => {
        const { place } = thing;
        return thing.id === moon && place && 'orbit' in place
          ? { ...thing, place: { orbit: alwaysAt(radius, place.orbit) } }
          : thing;
      }),
      parts: world.parts.map((part) => {
        if (part.kind !== 'body' || part.of !== moon) return part;
        return { ...part, phases: part.phases.map((phase) => ({ ...phase, radius: phase.radius / 1000 })) };
      }),
    };
    const { known: noting, levels } = notingLevels(knownIn(blockOf(small)));
    const [longitude, latitude] = sideWith(small, moon, moon, planet, present);
    let coarser = 0;
    for (let at = 0; at < 30; at += 1) {
      const width = 10 ** lots.between(4, 5.5);
      // From straight above, the eye turns so far that the edge of the planet crosses the picture.
      const off = (Math.asin(1 / low) * 180) / Math.PI + lots.between(-20, 20);
      const view: View = {
        ...world.release.firstView,
        chosen: moon,
        pin: { follows: 'body' },
        angles: { stars: [longitude, latitude + (latitude > 0 ? -off : off)] },
        width,
        date: present,
        pace: STILL,
        layers: maps.flatMap(({ layers }) => layers.map(({ name }) => name)),
      };
      const { given } = comparedWithPlans(noting, view, AT_REST);
      const drawn = planOf(noting, view, WINDOW).globes.flatMap(({ layers }) => layers);
      if (drawn.length === 0) continue;
      const finest = Math.max(...drawn.map(({ level }) => level));
      for (const page of given) expect(levels.get(page), `at ${width} m`).toBeLessThanOrEqual(finest);
      if (drawn.some(({ level, map, stretched }) => stretched > 1 && level < finestOf(maps, map)))
        coarser += 1;
    }
    expect(coarser).toBeGreaterThan(5);
  });

  function finestOf(maps: Outside['maps'], name: string): number {
    return maps.find((map) => map.name === name)?.finest ?? 0;
  }

  /** The same, and the level of every tile whose page the directory has named so far. */
  function notingLevels(known: Known): {
    readonly known: Known;
    readonly levels: ReadonlyMap<PageName, number>;
  } {
    const levels = new Map<PageName, number>();
    const tiles: Known['tiles'] = (of, map, over) => {
      const entries = known.tiles(of, map, over);
      for (const { tile, cuts } of entries ?? []) {
        for (const cut of cuts) if ('page' in cut) levels.set(cut.page, tile.level);
      }
      return entries;
    };
    return { known: { ...known, tiles }, levels };
  }

  /** A body with a map, and another that goes round it to this day. */
  function planetAndMoon(): { readonly planet: Id; readonly moon: Id } {
    const planet = world.things.find(({ id }) => known.outside(id)?.maps.length)?.id as Id;
    const moon = world.things.find(({ id, parent, life }) => {
      return parent === planet && known.outside(id)?.body && !life.end;
    })?.id as Id;
    return { planet, moon };
  }

  /**
   * Holds the pages that are asked about against whole plans: all that these want are among them. Gives them, how many of
   * them the plans want, how many they do not, and how many come before one that an earlier step of the order wants.
   */
  function comparedWithPlans(
    known: Known,
    view: View,
    going: Going,
  ): {
    readonly given: ReadonlySet<PageName>;
    readonly wanted: number;
    readonly more: number;
    readonly early: number;
  } {
    const about: PageName[] = [];
    const next = nextPages(known, view, WINDOW, { going, wait: WAIT }, (page) => {
      if ('tile' in page) about.push(page.tile);
      return true;
    });
    expect([...next].filter((page) => typeof page !== 'string')).toEqual([]);
    const given = new Set(about);
    const maps = stepsOf(known, view, going);
    let [wanted, early] = [0, 0];
    for (const steps of maps) {
      const turn = new Map<PageName, number>();
      for (const [number, pages] of steps.entries()) {
        for (const page of pages) if (!turn.has(page)) turn.set(page, number);
      }
      const words = `with ${JSON.stringify(going)} from ${JSON.stringify(view)}`;
      expect(
        [...turn.keys()].filter((page) => !given.has(page)),
        words,
      ).toEqual([]);
      let earliest = steps.length;
      for (const page of [...given].reverse()) {
        const own = turn.get(page);
        if (own === undefined) continue;
        if (own > earliest) early += 1;
        else earliest = own;
      }
      wanted += turn.size;
    }
    const all = new Set(maps.flat(2));
    return { given, wanted, more: [...given].filter((page) => !all.has(page)).length, early };
  }

  /** For each map in the pictures ahead: the pages of its tiles that each step of the order wants, out of whole plans. */
  function stepsOf(known: Known, view: View, going: Going): PageName[][][] {
    const ahead = (ms: number) => planOf(known, viewAfter(known, view, WINDOW, going, WAIT + ms), WINDOW);
    const first = viewAfter(known, view, WINDOW, going, WAIT);
    const wider = (times: number) => planOf(known, widthTo(known, first, view.width * times), WINDOW);
    const [now, soon, later, last] = [ahead(0), ahead(150), ahead(300), ahead(450)];
    const maps = new Set(
      [now, soon, later].flatMap(({ globes }) =>
        globes.flatMap(({ of, layers }) => layers.map(({ map }) => JSON.stringify([of, map]))),
      ),
    );
    return Array.from(maps, (key) => {
      const [of, map] = JSON.parse(key) as [Id, string];
      const layersIn = ({ globes, eye }: Plan) => {
        const globe = globes.find((globe) => globe.of === of) as Globe;
        const layers = globe?.layers.filter((layer) => layer.map === map) ?? [];
        return layers.map((layer) => {
          const { perspective = 0 } = eye ?? {};
          return { ...layer, sight: { ...globe, perspective, axes: layer.axes, halves: halvesOf(WINDOW) } };
        });
      };
      const { finest = 0 } = known.outside(of)?.maps.find(({ name }) => name === map) ?? {};
      /** Where a picture shows nothing of the map, it is the level that it would be drawn at there. */
      const levelIn = (plan: Plan) => {
        const { at = [0, 0, 0], radius = 0 } = plan.globes.find((globe) => globe.of === of) ?? {};
        const wide = widthAt({ width: 1, perspective: plan.eye?.perspective ?? 0 }, at, radius);
        return layersIn(plan)[0]?.level ?? Math.min(finest, levelFor(radius, PIXEL * wide));
      };
      const own = Math.min(levelIn(now), levelIn(soon));
      const further: [Plan, number][] = [
        [later, Math.min(levelIn(soon), levelIn(later))],
        [last, Math.min(levelIn(later), levelIn(last))],
      ];
      // Where these are finer than the picture, they come right after it.
      const onTheWayIn = further.filter(([, level]) => level > own);
      const steps: [Plan, number][] = [
        [soon, levelIn(soon) - 2],
        [later, levelIn(later) - 2],
        [soon, own],
        [soon, own - 1],
        ...onTheWayIn,
        [wider(2), levelIn(wider(2)) - 1],
        ...[4, 8, 16].map((times): [Plan, number] => [wider(times), levelIn(wider(times)) - 2]),
        ...further,
      ];
      return steps.map(([plan, level]) => {
        return layersIn(plan).flatMap(({ layer, plate, sight, ...own }) => {
          // All the pictures are read at the level in time of the next one that shows the layer.
          const next = layersIn(soon).find((other) => other.layer === layer && other.plate === plate);
          const { halved } = next ?? own;
          return tilesIn(sight, Math.max(0, level)).flatMap((over) => {
            const entries = known.tiles(of, map, tileOver(over)) ?? [];
            const own = entries.filter((entry) => {
              return entry.layer === layer && entry.plate === plate && isSameTile(entry.tile, over);
            });
            const entry = own
              .filter((entry) => entry.halved <= halved)
              .toSorted((a, b) => a.halved - b.halved)
              .at(-1);
            const cuts = entry?.cuts ?? [];
            const cut = cuts.findLastIndex(({ from }) => compareDates(from, plan.date) <= 0);
            const read = [cuts[cut], cuts[cut]?.blends && cuts[cut + 1]];
            return read.flatMap((cut) => (cut && 'page' in cut ? [cut.page] : []));
          });
        });
      });
    });
  }

  test('whoever loads is asked about every page that is wanted, also about those that are here', () => {
    const lots = lotsOf(world, 105n);
    let count = 0;
    for (let at = 0; at < 60; at += 1) {
      const view = lots.viewOfGround();
      const about = new Set<string>();
      const next = nextPages(known, view, WINDOW, { going: AT_REST, wait: WAIT }, (page) => {
        if ('tile' in page) about.add(page.tile);
        return true;
      });
      expect([...next].filter((page) => typeof page !== 'string')).toEqual([]);
      const { globes } = planOf(known, view, WINDOW);
      const shown = globes.flatMap(({ layers }) =>
        layers.flatMap(({ tiles }) => tiles.map(({ shown }) => shown)),
      );
      const drawn = shown.flatMap((shown) => (shown ? [...pagesOf(shown)] : []));
      expect(drawn.filter((page) => !about.has(page))).toEqual([]);
      count += drawn.length;
    }
    expect(count).toBeGreaterThan(500);
  });
});

function isSameTile(one: Tile, other: Tile): boolean {
  return one.face === other.face && one.level === other.level && one.x === other.x && one.y === other.y;
}

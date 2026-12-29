import { describe, expect, test } from 'vitest';
import { directionOf } from '../../contract/directions.ts';
import type { LayerOutlines } from '../../contract/outlines.ts';
import type { Outside } from '../../contract/outside.ts';
import type { PageName } from '../../contract/pages.ts';
import type { MapLayer } from '../../contract/parts.ts';
import type { Pair } from '../../contract/places.ts';
import { pairOf } from '../../contract/plane.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { blockOf } from '../../cook/block.ts';
import { outlinesIn } from '../../cook/outside/outlines.ts';
import { naming, outsideOf } from '../../cook/outside/outside.ts';
import { madeOfAt } from '../../engine/brain/made-of.ts';
import { lengthOf, plus, times, type Vector } from '../../engine/brain/vectors.ts';
import { thingIn } from '../oracles/ground.ts';
import { madeOf } from '../oracles/made-of.ts';
import { carried } from '../oracles/plates.ts';
import { inDegrees, side } from '../oracles/sides.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { lotsOf } from './views.ts';

/*
 * What a ball is made of at a place on it (decision note D-0260). In these worlds each layer of a map is made of something
 * of its own, so no two of them can be mixed up.
 */

const MAPS = 'map on a globe';
const STUFF = 'stuff of';

/** The same world, where each layer is made of something of its own, and says from each of its keys on how it is. */
function withOwnMatter(
  world: World,
  shownOf: (layer: MapLayer, at: number, all: readonly MapLayer[]) => MapLayer['shown'],
): World {
  const parts = world.parts.map((part) => {
    if (part.kind !== MAPS) return part;
    const layers = part.layers.map(
      (layer, at, all): MapLayer => ({
        ...layer,
        shown: shownOf(layer, at, all),
        material: `${STUFF} ${layer.name}`,
        keys: layer.keys.map((key, nth) => (nth % 2 === 0 ? key : { ...key, state: `state ${nth}` })),
      }),
    );
    return { ...part, layers };
  });
  return { ...world, parts };
}

/** The middle of each outline as it lies on the first date on which it shows. No lot would find the small ones. */
function middlesIn(world: World, body: Outside['id']): { readonly place: Pair; readonly date: ExactDate }[] {
  return world.parts.flatMap((part) => {
    if (part.kind !== MAPS || part.of !== body) return [];
    const { start } = part.life ?? thingIn(world, body).life;
    return part.layers.flatMap(({ keys }) => {
      return keys.flatMap(({ date: { date } = start, shapes }) => {
        return shapes.map(({ outline, plate }) => {
          const middle = outline.map(directionOf).reduce<Vector>(plus, [0, 0, 0]);
          const atRest = side(pairOf(times(1 / lengthOf(middle), middle)));
          return { place: inDegrees(carried(world, body, atRest, plate, date)), date };
        });
      });
    });
  });
}

/** Which of the layers of a map show, in the three worlds that are tried. */
const SHOWN: readonly { readonly said: string; readonly shown: Parameters<typeof withOwnMatter>[1] }[] = [
  { said: 'as it is written', shown: ({ shown }) => shown },
  {
    said: 'with the highest layer of each map never shown',
    shown: ({ shown }, at, all) => (at === all.length - 1 ? 'never' : shown),
  },
  {
    said: 'with the lowest layer of each map never shown',
    shown: (_, at) => (at === 0 ? 'never' : 'always'),
  },
];

describe.for(WORLDS)('tiny world %s', (name) => {
  test.for(SHOWN)(
    'at any place and date a ball is made of what the oracle finds there, $said',
    ({ shown }) => {
      const world = withOwnMatter(tinyWorld(name), shown);
      const block = blockOf(world);
      const lots = lotsOf(world, 2601n);
      const found = new Map<string, number>();
      for (const id of ballsWithMaps(block)) {
        const { body, pages } = withPages(block, id);
        const anywhere = Array.from({ length: 1_500 }, () => {
          return { place: [lots.between(-180, 180), lots.between(-90, 90)] as const, date: lots.date(id) };
        });
        for (const { place, date } of [...anywhere, ...middlesIn(world, id)]) {
          const made = madeOfAt({ outlines: (page) => pages.get(page) }, body, place, date);
          expect(made.missing).toEqual([]);
          expect(made.of, JSON.stringify([id, place, date])).toEqual(madeOf(world, id, side(place), date));
          const what = made.of?.material ?? 'nothing';
          found.set(what, (found.get(what) ?? 0) + 1);
        }
      }
      // Several layers that say what they are made of were met, and so was the ball itself.
      const layers = [...found.keys()].filter((material) => material.startsWith(STUFF));
      expect(layers.length).toBeGreaterThan(1);
      expect(found.size).toBeGreaterThan(layers.length);
    },
  );

  test('while a page is missing nothing is said, and the page is named', () => {
    const world = withOwnMatter(tinyWorld(name), ({ shown }) => shown);
    const block = blockOf(world);
    const lots = lotsOf(world, 2602n);
    for (const id of ballsWithMaps(block)) {
      const { body, pages } = withPages(block, id);
      const named = new Set<PageName>();
      for (let at = 0; at < 300; at += 1) {
        const place: Pair = [lots.between(-180, 180), lots.between(-90, 90)];
        const date = lots.date(id);
        const made = madeOfAt({ outlines: () => undefined }, body, place, date);
        const later = madeOfAt({ outlines: (page) => pages.get(page) }, body, place, date);
        expect(made.missing).toEqual(later.read);
        expect(made.read).toEqual([]);
        if (made.missing.length > 0) expect(made.of).toBeUndefined();
        for (const page of made.missing) named.add(page);
      }
      expect(named.size).toBeGreaterThan(0);
    }
  });
});

function ballsWithMaps(block: ReturnType<typeof blockOf>): Outside['id'][] {
  return block.things.filter((id) => block.ball(id) !== undefined && block.maps(id).length > 0);
}

/** A body from outside that names the pages with the outlines of its maps, and what stands on them. */
function withPages(block: ReturnType<typeof blockOf>, id: Outside['id']) {
  const pages = new Map<PageName, readonly LayerOutlines[]>();
  const outlines = new Map(
    block.maps(id).map((map) => {
      const links = outlinesIn(block, map).map(({ from, layers }, at) => {
        const page = `${map.name}, page ${at}`;
        pages.set(page, layers);
        return { from, page };
      });
      return [map.name, links] as const;
    }),
  );
  return { body: naming(outsideOf(block, id), { outlines }), pages };
}

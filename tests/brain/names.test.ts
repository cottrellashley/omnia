import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import { NO_PLATE } from '../../contract/places.ts';
import { NOTHING } from '../../contract/things.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { turnBy } from '../../engine/brain/hand.ts';
import { choose, zoomTo } from '../../engine/brain/moves.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { goTo } from '../../engine/brain/time.ts';
import type { Known } from '../../engine/plan/known.ts';
import type { State } from '../../engine/plan/plan.ts';
import { aboutAt } from '../oracles/about.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, knownIn, nameFrom, wayTo } from './known.ts';
import { type Lots, lotsOf, WINDOW } from './views.ts';

/*
 * Gate 14: the engine names nothing. What a thing, a plate, a layer, a look or a substance is called is the business of
 * the recipes, and nothing in a plan may follow from it.
 */

/** The fields of views, plans and pages in which a name stands that a recipe has given. */
const NAMED = new Set([
  ...['id', 'chosen', 'thing', 'parent', 'becomes', 'about', 'into', 'of', 'on', 'lamp', 'ground'],
  ...['release', 'name', 'map', 'part', 'layer', 'layers', 'plate', 'carriers', 'rides'],
  ...['look', 'fastLook', 'material', 'state', 'kelvin', 'style', 'marks'],
]);

/** What a plan says of the chosen thing stands in a field called state too, and is no name. */
const IS_THERE = new Set<string>([
  'there',
  'not there yet',
  'gone',
  'became another',
  'not known yet',
  'not in the release',
] satisfies State[]);

/** The same record with every name in it replaced by another. */
function renamed<Record>(value: Record, field = ''): Record {
  if (typeof value === 'string') {
    const isName = NAMED.has(field) && !(field === 'state' && IS_THERE.has(value));
    return (isName ? other(value) : value) as Record;
  }
  if (Array.isArray(value)) return value.map((entry) => renamed(entry, field)) as Record;
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value).map(([field, inside]) => [field, renamed(inside, field)]),
  ) as Record;
}

/** The names that were replaced, by those that they were replaced by. */
const names = new Map<string, string>();

/** Another name, which does not come in the order in which the old one did. */
function other(name: string): string {
  if (name === NO_PLATE || name === NOTHING) return name;
  const next = nameFrom('another name', name);
  names.set(next, name);
  return next;
}

/** What is known of a release in which all names are others. The same question gets the same record here as well. */
function knownRenamed(known: Known): Known {
  const records = new WeakMap<object, object>();
  const answer = <Answer>(given: Answer): Answer => {
    if (typeof given !== 'object' || given === null) return given;
    const made = records.get(given) ?? (renamed(given) as object);
    records.set(given, made);
    return made as Answer;
  };
  const old = (name: string) => names.get(name) ?? name;
  return {
    release: renamed(known.release),
    thing: (id) => answer(known.thing(old(id) as Id)),
    outside: (id) => answer(known.outside(old(id) as Id)),
    outsideFrom: (id) => answer(known.outsideFrom(old(id) as Id)),
    children: (inside) => answer(known.children(inside)),
    looks: (page) => answer(known.looks(page)),
    outlines: (page) => answer(known.outlines(page)),
    climate: known.climate,
    knownGround: known.knownGround,
    typical: known.typical,
    here: known.here,
    tiles: (of, map, over) => answer(known.tiles(old(of) as Id, old(map), over)),
    lives: (of, plate, tile, piece) => answer(known.lives(old(of) as Id, old(plate), tile, piece)),
    stays: known.stays,
    material: (name) => answer(known.material(old(name))),
    heights: known.heights,
    names: (piece) => answer(known.names(piece)),
    isHeld: known.isHeld,
  };
}

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);

  test('with another name for everything, each plan and each move is the same but for the names', () => {
    const known = knownIn(blockOf(world));
    const again = knownRenamed(known);
    const lots = lotsOf(world, 131n);
    for (let at = 0; at < 1000; at += 1) {
      const view = lots.oneOf([lots.view, lots.viewInto, lots.viewOfGround])();
      const words = JSON.stringify(view);
      const plan = planOf(known, view, WINDOW);
      expect(planOf(again, renamed(view), WINDOW), words).toEqual(renamed(plan));
      expect(
        anyMove(lots, view, (move) => move(again, renamed(view), renamed)),
        words,
      ).toBe(true);
    }

    /** Whether a move does the same to a view by the old names and by the new ones. */
    function anyMove(lots: Lots, view: View, moved: (move: Move) => View | undefined): boolean {
      const move = randomMove(lots, view);
      expect(moved(move), JSON.stringify(view)).toEqual(renamed(move(known, view, (id) => id)));
      return true;
    }
  });

  test('without any one thing and all that lies in it, the rest of the world runs', () => {
    for (const { id } of world.things.filter(({ parent }) => parent !== undefined)) {
      const rest = without(world, id);
      const known = knownIn(blockOf(rest));
      const lots = lotsOf(rest, 132n);
      for (let at = 0; at < 100; at += 1) {
        const view = lots.view();
        const words = `without ${id}: ${JSON.stringify(view)}`;
        const plan = planOf(known, view, WINDOW);
        expect(plan.needs, words).toEqual([]);
        expect(plan.eye, words).toBeDefined();
        expect(plan.chosen, words).toMatchObject(aboutAt(rest, view.chosen, view.date));
      }
    }
  });
});

/** Does something to a view. It is told how the things are called there. */
type Move = (known: Known, view: View, nameOf: (id: Id, field: string) => Id) => View | undefined;

function randomMove(lots: Lots, { chosen, width }: View): Move {
  const [id, date] = [lots.thing(), lots.date(chosen)];
  const wide = width * 10 ** lots.between(-2, 2);
  const hand = [lots.between(-0.3, 0.3), lots.between(-0.3, 0.3)] as const;
  return lots.oneOf<Move>([
    (known, view, nameOf) => choose(known, view, nameOf(id, 'id')),
    (known, view) => zoomTo(known, view, wide),
    (known, view) => turnBy(known, view, WINDOW, hand),
    (known, view) => goTo(known, view, date)?.view,
  ]);
}

/** A world from which one thing was taken out, with all that lies in it and all that speaks of either. */
function without(world: World, id: Id): World {
  const isOut = (of: Id | undefined) => of !== undefined && wayTo(world, of).includes(id);
  const { release, things, parts, descents, happenings } = world;
  const { firstView } = release;
  const root = things.find(({ parent }) => parent === undefined)?.id ?? firstView.chosen;
  return {
    ...world,
    release: { ...release, firstView: isOut(firstView.chosen) ? { ...firstView, chosen: root } : firstView },
    things: things
      .filter((thing) => !isOut(thing.id))
      .map(({ becomes, ...thing }) => ({ ...thing, ...(becomes && !isOut(becomes) && { becomes }) })),
    parts: parts
      .filter(({ of }) => !isOut(of))
      .map((part) => {
        if (part.kind !== 'lines') return part;
        return { ...part, lines: part.lines.filter((line) => !('track' in line && isOut(line.track))) };
      }),
    descents: descents
      .filter(({ of }) => !isOut(of))
      .map((descent) => ({ ...descent, from: descent.from.filter(({ thing }) => !isOut(thing)) })),
    happenings,
  };
}

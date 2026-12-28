import { lengthInWords } from '../../contract/checked.ts';
import type { Id } from '../../contract/names.ts';
import type { PageName } from '../../contract/pages.ts';
import {
  addSpan,
  compareDates,
  type ExactDate,
  spanBetween,
  spanOf,
  toNanoseconds,
} from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import type { View, Window } from '../../contract/view.ts';
import { zoomTo } from '../../engine/brain/moves.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { Known } from '../../engine/plan/known.ts';
import type { LayerSeen, Plan, Shown } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { inPlacesOf, partOf, spotsIn, together } from './places.ts';
import { type OpenRelease, whileLate } from './release.ts';

/*
 * What there is to compare. Each step is one picture and the next, seen from one and the same place. Whatever only moves
 * from the one to the other is left out, so all that is left is a change of how something is drawn.
 */

export interface Step {
  /** Where on the way it is, in words. */
  readonly where: string;
  readonly before: Plan;
  readonly after: Plan;
  /** So many pixels something may jump in it. */
  readonly mayJump: number;
}

/** What fills a place in the picture may jump by so much, and what is thin, as a line is, by more. */
const [JUMP, THIN] = [limits.pictures.jump.atMostPixels, limits.pictures.strokes.jumpAtMostPixels];

/** Every mark in pixels counts in a picture that is so high, and a smooth picture is shown so many times a second. */
const [PIXELS, A_SECOND] = [limits.pictures.size.highPixels, 60];

/** The window that all of it is drawn in. */
export const WINDOW: Window = {
  across: PIXELS,
  down: PIXELS,
  quality: { across: PIXELS, down: PIXELS, pictures: A_SECOND },
  beat: 0,
};

/** A steady zoom makes so many pictures while the view halves. */
const A_DOUBLING = A_SECOND / limits.content.growing.doublingsPerSecond;

/** Where the same things are drawn from the same grids as in the picture before, every so many steps are enough. */
const SOME = 4;

/** A film of a steady zoom, from a view to a narrower one. It tells of the steps in which something is drawn differently. */
export async function* zoomSteps(release: OpenRelease, start: View, to: number): AsyncGenerator<Step> {
  const steps = Math.ceil(A_DOUBLING * Math.log2(start.width / to));
  let view = start;
  let before = await release.planned(view, WINDOW);
  for (let step = 1; step <= steps; step += 1) {
    const next = zoomTo(release.known, view, start.width * 2 ** (-step / A_DOUBLING));
    if (!next) throw new Error(`Nothing says yet what "${view.chosen}" is about.`);
    const after = await release.planned(next, WINDOW);
    if (step % SOME === 0 || bonesOf(before) !== bonesOf(after)) {
      yield* stepsOf(release.known, atWidth(next), [view, before], [next, after]);
    }
    [view, before] = [next, after];
  }
}

/** A view, and its plan. */
type Planned = readonly [View, Plan];

/**
 * One step from a picture to the next. What is there in both, and what goes, is seen in the places of the second one. What
 * comes is seen in those of the first, because that is where it stood then. If that was beside the picture, it has not
 * come at once, but in over the edge.
 */
function* stepsOf(known: Known, where: string, [from, one]: Planned, [to, other]: Planned): Generator<Step> {
  const before = inPlacesOf(one, other, spotsIn(known, to));
  yield* pairsOf(where, before, partOf(other, one, 'in both'));
  const comes = inPlacesOf(partOf(other, one, 'here alone'), one, spotsIn(known, from));
  yield* pairsOf(where, one, together(one, comes));
}

/**
 * Two pictures from one place. What fills a place in the picture is held against the mark of a crossing by itself. Lines
 * and marks are thin, and have a mark of their own.
 */
function* pairsOf(where: string, before: Plan, after: Plan): Generator<Step> {
  if (drawnBy(before) === drawnBy(after)) return;
  const [one, other] = withoutLines(before, after);
  if (drawnBy(one) !== drawnBy(other)) yield { where, before: one, after: other, mayJump: JUMP };
  const [lines, others] = [before, after].map((plan) => linesOf(plan));
  if (lines !== others) yield { where, before, after, mayJump: THIN };
}

/** Both plans without their lines and marks. Where a ball takes the place of the mark of its body, both of them stay. */
function withoutLines(before: Plan, after: Plan): readonly [Plan, Plan] {
  const [one, other] = [ballsIn(before), ballsIn(after)];
  const without = (plan: Plan): Plan => {
    const things = plan.things.map((thing) => {
      return one.get(thing.thing) === other.get(thing.thing) ? { ...thing, sign: 0 } : thing;
    });
    return { ...plan, orbits: [], things };
  };
  return [without(before), without(after)];
}

function ballsIn({ things }: Plan): Map<Id, boolean> {
  return new Map(things.map(({ thing, ball }) => [thing, ball !== undefined]));
}

function linesOf({ things, orbits }: Plan): string {
  const marks = things.map(({ thing, sign, strength, afar }) => [thing, sign, strength, afar]);
  return JSON.stringify([marks, orbits]);
}

/** The two sides of the crossings into globes, at one view: the ball as its parent holds it, and the globe out of tiles. */
export function sidesAt(plan: Plan, view: View): Step | undefined {
  if (plan.globes.length === 0) return undefined;
  const as = (gone: number) => ({ ...plan, globes: plan.globes.map((globe) => ({ ...globe, gone })) });
  return { where: atWidth(view), before: as(0), after: as(1), mayJump: JUMP };
}

/** What the last tiles of a picture change if they come late, all of them at once. */
export function lateAt(known: Known, plan: Plan, view: View): Step | undefined {
  const late = new Set(tilesIn(plan));
  if (late.size === 0) return undefined;
  const before = planOf(
    whileLate(known, (page) => late.has(page)),
    view,
    WINDOW,
  );
  return { where: atWidth(view), before, after: plan, mayJump: JUMP };
}

function* tilesIn({ globes }: Plan): Generator<PageName> {
  for (const { layers } of globes) {
    for (const { shown } of layers.flatMap(({ tiles }) => tiles)) yield* pagesOf(shown);
  }
}

function pagesOf(shown: Shown | undefined): PageName[] {
  return [shown?.now, shown?.next?.grid].flatMap((grid) => {
    return grid !== undefined && typeof grid !== 'string' ? [grid.page] : [];
  });
}

/** Between two instants at which something is known to change, so many more dates are looked at. */
const LOOKS = 8;

/** Things come into the picture and go out of it, and the faces of a globe turn to the eye and away. Two of each are enough. */
const ENOUGH = 2;

/**
 * The steps from one tick to the next at which something else is drawn: another grid, another look, one thing more or one
 * less. Between two of these ticks all that a picture shows goes over evenly. The view keeps its width and its angles.
 */
export async function* dateSteps(
  release: OpenRelease,
  view: View,
  instants: readonly ExactDate[],
  inWords: (date: ExactDate) => string,
): AsyncGenerator<Step> {
  const planAt = (date: ExactDate) => release.planned({ ...view, date }, WINDOW);
  const dates = instants.flatMap((from, at) => {
    const to = instants[at + 1];
    return to
      ? Array.from({ length: LOOKS }, (_, look) => between(from, to, BigInt(look), BigInt(LOOKS)))
      : [from];
  });
  const drawn = new Map<string, number>();
  for (const [at, to] of dates.entries()) {
    let from = dates[at - 1];
    if (!from) continue;
    const last = bonesOf(await planAt(to));
    // There may be more than one change between the two, so this goes on from each that it finds.
    for (let bones = bonesOf(await planAt(from)); bones !== last; ) {
      const [same, other] = await lastWith(bones, from, to);
      const before = await planAt(same);
      const after = await planAt(other);
      [from, bones] = [other, bonesOf(after)];
      const moves = comesAndGoes(before, after);
      const times = drawn.get(moves ?? '') ?? 0;
      if (moves !== undefined) drawn.set(moves, times + 1);
      if (times >= ENOUGH) continue;
      const [was, is] = withoutSwitches(release.known, before, after);
      yield* stepsOf(
        release.known,
        `On ${inWords(other)}`,
        [{ ...view, date: same }, was],
        [{ ...view, date: other }, is],
      );
    }
  }

  /** The last tick between two dates that still has these bones, and the one after it. */
  async function lastWith(bones: string, from: ExactDate, to: ExactDate): Promise<[ExactDate, ExactDate]> {
    let [same, other] = [from, to];
    for (;;) {
      const middle = between(same, other, 1n, 2n);
      if (compareDates(middle, same) === 0) return [same, other];
      if (bonesOf(await planAt(middle)) === bones) same = middle;
      else other = middle;
    }
  }
}

function between(from: ExactDate, to: ExactDate, share: bigint, of: bigint): ExactDate {
  return addSpan(from, spanOf((toNanoseconds(spanBetween(from, to)) * share) / of));
}

/**
 * Both plans without what a recipe begins, ends or switches between the two. That goes in one step, and nothing on the
 * other side stands for it (D-0048, D-0023). So it is no crossing, and has no pass mark.
 */
function withoutSwitches(known: Known, before: Plan, after: Plan): readonly [Plan, Plan] {
  const stays = (id: Id) => {
    const { life, body } = known.outside(id) ?? {};
    return [life, body?.life].every((life) => {
      return life === undefined || isThere(before.date, life) === isThere(after.date, life);
    });
  };
  const [one, other] = [layersIn(before), layersIn(after)];
  const isSwitched = (of: Id, layer: LayerSeen) => {
    const name = nameOf(of, layer);
    const [was, is] = [one.get(name), other.get(name)];
    if (!was || !is) return true;
    // A grid that goes over into another one says so. One that does not is held until the date of the next.
    return [...was].some(([piece, { now, next }]) => {
      const then = is.get(piece);
      return next === undefined && then !== undefined && JSON.stringify(then.now) !== JSON.stringify(now);
    });
  };
  const without = (plan: Plan): Plan => ({
    ...plan,
    things: plan.things.flatMap((thing) => {
      const { ball } = thing;
      if (!stays(thing.thing)) return [];
      const layers = ball?.layers.filter((layer) => !isSwitched(thing.thing, layer)) ?? [];
      return [ball ? { ...thing, ball: { ...ball, layers } } : thing];
    }),
    orbits: plan.orbits.filter(({ of }) => stays(of)),
    lamps: plan.lamps.filter(({ thing }) => stays(thing)),
    shadows: plan.shadows.filter(({ of, on }) => stays(of) && stays(on)),
    globes: plan.globes.map((globe) => {
      return { ...globe, layers: globe.layers.filter((layer) => !isSwitched(globe.of, layer)) };
    }),
  });
  return [without(before), without(after)];
}

/** What each layer of each map shows, piece by piece: on the faces of its coarse look, and on its tiles. */
function layersIn({ things, globes }: Plan): Map<string, Map<string, Shown>> {
  const layers = new Map<string, Map<string, Shown>>();
  const show = (of: Id, layer: LayerSeen, piece: string, shown: Shown | undefined) => {
    const name = nameOf(of, layer);
    const pieces = layers.get(name) ?? new Map<string, Shown>();
    layers.set(name, pieces);
    if (shown) pieces.set(piece, shown);
  };
  for (const { thing, ball } of things) {
    for (const layer of ball?.layers ?? []) {
      for (const [face, shown] of layer.faces.entries()) show(thing, layer, `face ${face}`, shown);
    }
  }
  for (const { of, layers } of globes) {
    for (const layer of layers) {
      for (const { tile, shown } of layer.tiles) show(of, layer, JSON.stringify(tile), shown);
    }
  }
  return layers;
}

function nameOf(of: Id, { map, layer, plate }: LayerSeen): string {
  return JSON.stringify([of, map, layer, plate]);
}

/** Everything of a plan that is drawn, as one word. Two plans with the same word make the same picture. */
export function drawnBy({ window, width, things, orbits, lamps, shadows, globes, stays, eye }: Plan): string {
  const { perspective } = eye ?? {};
  return JSON.stringify({ window, width, things, orbits, lamps, shadows, globes, stays, perspective });
}

/** The numbers of a plan that name something. All others say where something is, or how much of it. */
const NAMES = new Set(['grid', 'level', 'halved', 'reached', 'least', 'face', 'x', 'y']);

/** What of a plan can only change at once: which things there are, and what each of them is drawn from. */
function bonesOf({ things, orbits, lamps, shadows, globes, stays }: Partial<Plan>): string {
  return JSON.stringify([things, orbits, lamps, shadows, globes, stays], (name, value) => {
    return typeof value === 'number' && !NAMES.has(name) ? 0 : value;
  });
}

/** Which parts of a picture come, and which go. Without an answer, some part of it is drawn from something else. */
function comesAndGoes(before: Plan, after: Plan): string | undefined {
  const [one, other] = [partsOf(before), partsOf(after)];
  const moves: string[] = [];
  for (const name of new Set([...one.keys(), ...other.keys()])) {
    const [was, is] = [one.get(name), other.get(name)];
    if (was === is) continue;
    if (was !== undefined && is !== undefined) return undefined;
    moves.push(`${is === undefined ? 'less' : 'more'} ${name}`);
  }
  return moves.join(', ');
}

/** All that a picture is made of, each part under a name of its own. */
function partsOf({ things, orbits, lamps, shadows, globes }: Plan): Map<string, string> {
  return new Map([
    ...things.map((one) => [one.thing, bonesOf({ things: [one] })] as const),
    ...orbits.map((one) => [`the orbit of ${one.of}`, bonesOf({ orbits: [one] })] as const),
    ...lamps.map((one) => [`the light of ${one.thing}`, ''] as const),
    ...shadows.map(({ of, on, lamp }) => [`the shadow of ${of} on ${on} from ${lamp}`, ''] as const),
    ...globes.flatMap(({ of, layers }) => {
      return layers.flatMap(({ map, layer, plate, tiles }) => {
        return tiles.map(({ tile, ...rest }) => {
          return [JSON.stringify([of, map, layer, plate, tile]), JSON.stringify(rest)] as const;
        });
      });
    }),
  ]);
}

function atWidth({ width }: View): string {
  return `At a width of ${lengthInWords(width)}`;
}

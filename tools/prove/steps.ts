import { lengthInWords } from '../../contract/checked.ts';
import type { Id } from '../../contract/names.ts';
import type { PageName } from '../../contract/pages.ts';
import type { Theme } from '../../contract/theme.ts';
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
import { after, type OpenRelease, without } from './release.ts';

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
  /** How the ground close by is drawn in it. Without this, it is in ink and colour, as a visitor sees it at first. */
  readonly theme?: Theme;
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
    if (step % SOME === 0 || bonesOnTheWay(before) !== bonesOnTheWay(after)) {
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
 * and marks are thin, and have a mark of their own. Ink runs round everything on a ground close by, so there the first of
 * the two is drawn as a camera sees it, without any ink.
 */
function* pairsOf(where: string, before: Plan, after: Plan): Generator<Step> {
  if (drawnBy(before) === drawnBy(after)) return;
  const [one, other] = withoutLines(before, after);
  const isInked = before.lands.length + after.lands.length > 0;
  if (drawnBy(one) !== drawnBy(other)) {
    yield { where, before: one, after: other, mayJump: JUMP, ...(isInked && { theme: 'survey' }) };
  }
  const [lines, others] = [before, after].map((plan) => linesOf(plan));
  if (isInked || lines !== others) yield { where, before, after, mayJump: THIN };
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

/**
 * The steps in which the tiles of a picture come out that were not here in time, all of them at once. The way from what was
 * drawn before to what they show is even, so the first step, the last one and some between them are enough.
 */
export function* lateSteps(known: Known, plan: Plan, view: View): Generator<Step> {
  const late = new Set(tilesIn(plan));
  if (late.size === 0) return;
  const { beginsAfterSeconds, seconds } = limits.pictures.comesOut;
  const steps = Math.ceil(seconds * A_SECOND);
  const planAfter = (step: number) => {
    const here = after(known, beginsAfterSeconds + step / A_SECOND, late);
    return planOf(step === 0 ? without(known, late) : here, view, WINDOW);
  };
  for (let step = 1; step <= steps; step += 1) {
    if (step > 1 && step < steps && step % SOME !== 0) continue;
    yield { where: atWidth(view), before: planAfter(step - 1), after: planAfter(step), mayJump: JUMP };
  }
}

function* tilesIn({ globes }: Plan): Generator<PageName> {
  for (const { picture, layers } of globes) {
    for (const { tiles } of picture ? [picture, ...layers] : layers) {
      for (const { shown } of tiles) yield* pagesOf(shown);
    }
  }
}

function pagesOf(shown: Shown | undefined): PageName[] {
  return [shown?.now, shown?.next?.grid].flatMap((grid) => {
    return grid !== undefined && typeof grid !== 'string' ? [grid.page] : [];
  });
}

/**
 * Between two instants at which something is known to change, at least so many more dates are looked at, and at least so
 * many in all. Moons go round and come in and out of the picture at dates that no recipe names.
 */
const [LOOKS, IN_ALL] = [8, 200];

/** Things come into the picture and go out of it, and the faces of a globe turn to the eye and away. Two of each are enough. */
const ENOUGH = 2;

/** Where a picture changes at more dates than this, so many of them are looked at, spread evenly over all that time. */
const MOST = 48;
/** Most changes are of a kind that was looked at already. So the search is over once it has found so many of any kind. */
const FOUND = 2 * MOST;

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
  const looks = Math.max(LOOKS, Math.ceil(IN_ALL / Math.max(1, instants.length - 1)));
  const dates = instants.flatMap((from, at) => {
    const to = instants[at + 1];
    return to
      ? Array.from({ length: looks }, (_, look) => between(from, to, BigInt(look), BigInt(looks)))
      : [from];
  });
  const seen = new Map<string, number>();
  const changes: { readonly same: ExactDate; readonly other: ExactDate }[] = [];
  const stretches = spread(dates.slice(1).map((to, at) => ({ from: dates[at] as ExactDate, to })));
  let found = 0;
  for (const { from, to } of stretches) {
    if (found >= FOUND || changes.length >= MOST) break;
    const bones = bonesOf(await planAt(from));
    if (bones === bonesOf(await planAt(to))) continue;
    found += 1;
    const [same, other] = await lastWith(bones, from, to);
    // There may be more than one change between the two. So what is left waits until all others have had their turn.
    stretches.push({ from: other, to });
    const moves = comesAndGoes(await planAt(same), await planAt(other));
    const times = seen.get(moves ?? '') ?? 0;
    if (moves !== undefined) seen.set(moves, times + 1);
    if (times < ENOUGH) changes.push({ same, other });
  }
  changes.sort((one, next) => compareDates(one.other, next.other));
  for (const { same, other } of changes) {
    const [was, is] = withoutSwitches(release.known, await planAt(same), await planAt(other));
    yield* stepsOf(
      release.known,
      `On ${inWords(other)}`,
      [{ ...view, date: same }, was],
      [{ ...view, date: other }, is],
    );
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

/** The same list in an order in which the first few are spread evenly over all of it, however many one takes. */
function spread<One>(all: readonly One[]): One[] {
  const golden = (Math.sqrt(5) - 1) / 2;
  const places = all.map((one, at) => ({ one, place: (at * golden) % 1 }));
  return places.sort((one, next) => one.place - next.place).map(({ one }) => one);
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
    ...(plan.rings && { rings: plan.rings.filter(({ of }) => stays(of)) }),
    points: plan.points.filter(({ of }) => stays(of)),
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

/** Everything of a plan that is drawn before the stars, as one word. Two plans with the same word make the same picture. */
export function drawnBy(plan: Plan): string {
  const { window, width, things, orbits, lamps, shadows, rings, globes, points, exposure, lands, stays } =
    plan;
  const { perspective } = plan.eye ?? {};
  const bodies = {
    things,
    orbits,
    lamps,
    shadows,
    rings,
    globes,
    ...(points.length > 0 && { points, exposure }),
  };
  return JSON.stringify({ window, width, perspective, ...bodies, lands, stays });
}

/** The numbers of a plan that name something. All others say where something is, or how much of it. */
const NAMES = new Set(['grid', 'level', 'halved', 'reached', 'least', 'face', 'x', 'y']);

/** What of a plan can only change at once: which things there are, and what each of them is drawn from. */
function bonesOf(plan: Partial<Plan>): string {
  const { things, orbits, lamps, shadows, rings, globes, points, lands, stays } = plan;
  return JSON.stringify(
    [things, orbits, lamps, shadows, rings, globes, points, lands, stays],
    (name, value) => {
      return typeof value === 'number' && !NAMES.has(name) ? 0 : value;
    },
  );
}

/**
 * The same on the way in, where of all that stands on a ground only its sizes count, and not each page. Something at the edge
 * of a city comes or goes with nearly every picture, and whatever does so all the time is found in some of the steps too.
 */
function bonesOnTheWay(plan: Plan): string {
  const sizes = plan.stays.flatMap(({ of, plate, pages }) =>
    pages.map(({ tile }) => [of, plate, tile.level]),
  );
  return JSON.stringify([
    bonesOf({ ...plan, stays: [] }),
    [...new Set(sizes.map((one) => JSON.stringify(one)))].sort(),
  ]);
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
function partsOf({ things, orbits, lamps, shadows, rings = [], globes, points }: Plan): Map<string, string> {
  return new Map([
    ...things.map((one) => [one.thing, bonesOf({ things: [one] })] as const),
    ...orbits.map((one) => [`the orbit of ${one.of}`, bonesOf({ orbits: [one] })] as const),
    ...lamps.map((one) => [`the light of ${one.thing}`, ''] as const),
    ...shadows.map(({ of, on, lamp }) => [`the shadow of ${of} on ${on} from ${lamp}`, ''] as const),
    ...rings.map((one) => [`the rings of ${one.of}`, bonesOf({ rings: [one] })] as const),
    ...points.map(({ of }) => [`the point of light of ${of}`, ''] as const),
    ...globes.flatMap(({ of, layers, picture }) => {
      return (picture ? [picture, ...layers] : layers).flatMap(({ map, layer, plate, tiles }) => {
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

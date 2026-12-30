import type { TimeEntry } from '../../../contract/directory.ts';
import type { View, Window } from '../../../contract/view.ts';
import type { World } from '../../../contract/world.ts';
import type { Named } from '../../../engine/act/notices.ts';
import type { Size } from '../../../engine/act/threads.ts';
import { calledAround } from '../../../engine/brain/called.ts';
import { runToPace } from '../../../engine/brain/changing.ts';
import { flightAtPace, flightTo, flownOn } from '../../../engine/brain/flight.ts';
import { lineOfTime } from '../../../engine/brain/flow.ts';
import { facingPlace, stepIn } from '../../../engine/brain/moves.ts';
import { aimedFrom, zoomedAt } from '../../../engine/brain/pointer.ts';
import { joinOf } from '../../../engine/brain/stand.ts';
import { runIntoEnd } from '../../../engine/brain/stopping.ts';
import { runTo } from '../../../engine/brain/time.ts';
import { wholeRuler } from '../../../engine/brain/whole.ts';
import type { Known } from '../../../engine/plan/known.ts';
import type { Held, Moves, Parts } from '../../../engine/run/parts.ts';
import type { Painted } from '../../../engine/shared/theme.ts';
import { blockOf, knownIn } from '../../brain/known.ts';
import { aboutAt } from '../../oracles/about.ts';
import { paceIn } from '../../oracles/flow.ts';
import { ownWidth, wideWith } from '../../oracles/growth.ts';
import { draggedBy } from '../../oracles/hand.ts';
import { clicked, dated, grownTo, ran, zoomed } from '../../oracles/moves.ts';
import { namesIn } from '../../oracles/names.ts';
import { wayTo } from '../../worlds/way.ts';

/** How long the parts wait, each in turns of the loop, and what a picture comes to. */
export interface Waits {
  /** Until the root of the release is here. */
  readonly root?: number;
  /** Until the way to a thing is known, from the turn in which somebody first asks for it. */
  readonly way?: number;
  /** Until all that took place is known. Without it that never is. */
  readonly times?: number;
  readonly show?: (view: View, window: Window, painted: Painted) => Held;
  /** What the picture of a view tells of the things in it. The oracles name none. */
  readonly names?: (view: View) => readonly Named[];
}

/**
 * What each move makes of a view, by the oracles. No oracle knows a flight, what a step in goes to, what a zoom at a spot is
 * for, or how another pace comes in. Those are the brain's, and `flight.test.ts`, `step-in.test.ts`, `pointer.test.ts` and
 * `clock.test.ts` hold them against the oracles.
 */
export function movesIn(world: World): Moves {
  let held: Known | undefined;
  const known = () => {
    held ??= knownIn(blockOf(world));
    return held;
  };
  return {
    wholeRuler: (view) => wholeRuler(known(), view),
    aboutAt: ({ chosen, date }) => aboutAt(world, chosen, date),
    paceOf: (view) => paceIn(world, view),
    aroundAt: (view) => calledAround(known(), view),
    timeAt: (view) => lineOfTime(known(), view),
    chosen: (view, id) => clicked(world, view, id),
    turned: (view, hand, size) => draggedBy(world, view, hand, windowOf(size)),
    zoomed: (view, width) => zoomed(world, view, width),
    // The oracles know at once which plate carries a place, so nobody has to ask.
    dated: (view, date) => ({ view: dated(world, view, date) }),
    ran(view, run) {
      if (run.change) return runTo(known(), view, run);
      const { from, pictures, aSecond } = run;
      const { date, pace } = ran(world, { ...view, date: from }, aSecond, pictures);
      return { view: { ...dated(world, view, date), pace } };
    },
    toPace: (view, now, aSecond) => runToPace(known(), view, now, aSecond),
    intoEnd: (view, speed, aSecond) => runIntoEnd(known(), view, speed, aSecond),
    widened(view, from, inFull = ownWidth(world, view.chosen, view.width, from)) {
      const width = wideWith(world, view.chosen, inFull, view.date);
      const isAsWide = Math.abs(width / view.width - 1) < 1e-12;
      return { view: isAsWide ? view : grownTo(world, view, width), inFull };
    },
    facingPlace: (view) => facingPlace(known(), view),
    overGround: (view) => view.width < (joinOf(known(), view) ?? 0),
    riding: () => undefined,
    steppedIn: (view, width) => stepIn(known(), view, width),
    aimedFrom: (view, aim) => aimedFrom(known(), view, aim),
    zoomedAt: (view, width, aim, size) => zoomedAt(known(), view, width, windowOf(size), aim),
    flightTo: (view, goal, run) => flightTo(known(), view, goal, run),
    flownOn: (flight, view, before, now) => flownOn(known(), flight, view, before, now),
    flightAtPace: (flight, view, gone, run) => flightAtPace(known(), flight, view, gone, run),
  };
}

/** The other parts of the engine as the loop sees them, on the oracles. They load nothing and draw nothing. */
export function partsOn(
  world: World,
  { root = 0, way = 0, times, show = () => 'all', names = () => [] }: Waits = {},
): Parts {
  let turn = 0;
  let shown: View | undefined;
  /** The turn from which on each way is known, by the id of its thing. */
  const known = new Map<string, number>();
  return {
    takeIn() {
      turn += 1;
      return turn === root + 1 || [...known.values()].includes(turn);
    },
    get release() {
      return turn > root ? world.release : undefined;
    },
    get happened() {
      return times !== undefined && turn > times ? happenedIn(world) : undefined;
    },
    wayTo(id) {
      const from = known.get(id) ?? turn + way;
      known.set(id, from);
      return turn < from ? undefined : wayTo(world, id);
    },
    moves: movesIn(world),
    get names() {
      return shown ? names(shown) : [];
    },
    found: (typed) => namesIn(world).filter(({ name }) => name.toLowerCase().includes(typed)),
    drawnAt: (size) => size,
    show(view, window, painted) {
      shown = view;
      return show(view, window, painted);
    },
    moved: () => {},
  };
}

/** All that took place in a world, each with the way down to where it did. */
export function happenedIn({ happenings, ...world }: World): TimeEntry[] {
  return happenings.map(({ effects: _, evidence: _e, account: _a, ...happening }) => {
    const { where } = happening;
    if (where === 'everywhere') return happening;
    return { ...happening, way: wayTo({ happenings, ...world }, where.thing).map(({ id }) => id) };
  });
}

function windowOf(size: Size): Window {
  return { ...size, quality: { ...size, pictures: 60 }, beat: 0 };
}

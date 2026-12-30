import { describe, expect, test } from 'vitest';
import { addSpan, type ExactDate } from '../../contract/time/dates.ts';
import { isByFlow, STILL, timeCovered } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { Move } from '../../engine/act/actions.ts';
import { type Run, runWithChange } from '../../engine/brain/clock.ts';
import type { Moves } from '../../engine/run/parts.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { DAY, HAND, midnight, near, viewOf } from '../oracles/by-hand.ts';
import { ownWidth, widestOn, wideWith } from '../oracles/growth.ts';
import { clicked, ran, zoomed } from '../oracles/moves.ts';
import { dateIn, inOne } from '../oracles/time.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { movesIn } from './oracles/parts.ts';
import { asked, refusals, type Walk, walk } from './walk.ts';

/* What the actions of a person and the time make of a visit, one picture after another. The oracles know each move. */

const ONE = tinyWorld('one');
const FIRST = ONE.release.firstView;
const HOME = 'block:one/home';
const TOWN = 'block:one/town';

describe('before anything is shown', () => {
  test('the first view of the release opens where nothing else is asked for', () => {
    const visit = walk();
    expect(visit.next()).toMatchObject({ visit: { view: FIRST, picture: 1 }, done: [], hasJumped: true });
    expect(visit.next()).toMatchObject({ visit: { view: FIRST, picture: 2 }, hasJumped: false });
    expect(visit.next().visit.view).toBe(visit.now.view);
  });

  test('a view that is asked for opens in its place, once the way to its thing is known', () => {
    const view = { ...FIRST, chosen: TOWN, width: 2e7, release: 'last year' };
    const visit = walk({ unknown: [TOWN] });
    const waiting = visit.next([asked(1, { open: view }), asked(2, { zoom: 0.5 })]);
    expect(waiting.visit.view).toBeUndefined();
    expect(waiting).toMatchObject({ done: [], refused: [], hasJumped: false });
    // What came after it waits behind it.
    visit.next([asked(3, { zoom: 0.5 })]);
    visit.learns(TOWN);
    const opened = visit.next();
    expect(opened).toMatchObject({ done: [1, 2, 3], refused: [], hasJumped: true });
    expect(opened.visit).toMatchObject({
      view: { ...view, release: 'one', width: 5e6 },
      picture: 3,
      waits: [],
    });
  });

  test('a view that does not fit opens the first one, and is refused with the reasons', () => {
    const wrong: Partial<View>[] = [{ width: 1e30 }, { chosen: 'block:one/nowhere' }];
    for (const part of wrong) {
      const next = walk().next([asked(1, { open: { ...FIRST, ...part } })]);
      expect(next).toMatchObject({ visit: { view: FIRST }, done: [], hasJumped: true });
      expect(refusals(next)).toEqual([[1, 1]]);
    }
  });

  test('of several views the last one that is ready opens, and nobody waits for those before it', () => {
    const open = (chosen: string) => ({ open: { ...FIRST, chosen } });
    const visit = walk({ unknown: [TOWN] });
    visit.next([asked(1, open(TOWN)), asked(2, { zoom: 2 })]);
    const next = visit.next([asked(3, open(HOME)), asked(4, { zoom: 2 })]);
    expect(refusals(next)).toEqual([
      [1, 0],
      [2, 0],
    ]);
    expect(next).toMatchObject({ done: [3, 4], visit: { view: { chosen: HOME, width: 2 * FIRST.width } } });
  });

  test('whatever else is asked for is done to the first view', () => {
    const next = walk().next([asked(1, { zoom: 0.5 })]);
    expect(next).toMatchObject({ done: [1], hasJumped: true });
    expect(next.visit.view).toEqual(zoomed(ONE, FIRST, FIRST.width / 2));
  });
});

describe('what is asked for', () => {
  test('is done in its order, before the time goes on', () => {
    const visit = walk();
    visit.next();
    const date = { day: 0, nanoseconds: 0 };
    const next = visit.next([
      asked(1, { zoom: 0.5 }),
      asked(2, { choose: TOWN }),
      asked(3, { date }),
      asked(4, { pace: { days: 1, nanoseconds: 0 } }),
    ]);
    expect(next.done).toEqual([1, 2, 3, 4]);
    expect(next.visit.view).toMatchObject({ width: FIRST.width / 2, chosen: TOWN, date });
    expect(visit.next().visit.view?.date).toEqual({ day: 0, nanoseconds: 1_440_000_000_000 });
  });

  test('waits for the page of a thing, and all else goes on meanwhile', () => {
    const visit = walk({ unknown: [TOWN] });
    visit.next();
    const waiting = visit.next([asked(1, { choose: TOWN }), asked(2, { zoom: 0.5 })]);
    expect(waiting).toMatchObject({ done: [2], refused: [], visit: { view: { chosen: FIRST.chosen } } });
    expect(waiting.visit.waits.map(({ number }) => number)).toEqual([1]);
    visit.next([asked(3, { zoom: 0.5 })]);
    const { view } = visit.now;
    visit.learns(TOWN);
    const next = visit.next();
    expect(next).toMatchObject({ done: [1], hasJumped: false, visit: { waits: [] } });
    expect(next.visit.view).toEqual(clicked(ONE, view as View, TOWN));
  });

  test('makes no move while it is not known what the view is about, and then makes all of them in their order', () => {
    const [moves, running] = [movesIn(ONE), { ...FIRST, pace: { days: -1, nanoseconds: 0 } }];
    const unknown = { ...moves, zoomed: () => undefined, dated: () => undefined, ran: () => undefined };
    const late = walk({ from: { view: running }, moves: unknown });
    const date = dateIn(inOne(FIRST.date) - 1000n * inOne({ days: 1, nanoseconds: 0 }));
    const asks = [asked(1, { zoom: 0.5 }), asked(2, { turn: [0.1, 0] }), asked(3, { date })];
    for (const some of [asks.slice(0, 2), asks.slice(2)]) {
      const next = late.next(some);
      // Time runs on by the count of its pictures, and the view stays at its date.
      expect(next).toMatchObject({ done: [], refused: [], hasJumped: false, visit: { view: running } });
    }
    expect(late.now.waits).toEqual(asks);
    expect(late.now.run).toMatchObject({ from: FIRST.date, pictures: 1 });

    const next = walk({ from: late.now }).next();
    expect(next).toMatchObject({ done: [1, 2, 3], visit: { waits: [] } });
    expect(next.visit.view).toEqual(walk({ from: { view: running } }).next(asks).visit.view);
  });

  test('refuses a view that says that a click has kept what is not in the release', () => {
    const kept = { thing: 'block:one/nobody', since: 1e9 };
    const next = walk().next([asked(1, { open: { ...FIRST, kept } })]);
    expect(next.refused).toMatchObject([{ number: 1, why: [{ path: ['kept', 'thing'] }] }]);
    // While the way to it is not known, the view waits.
    const visit = walk({ unknown: [TOWN] });
    const open = asked(1, { open: { ...FIRST, kept: { thing: TOWN, since: 1e9 } } });
    expect(visit.next([open]).visit).toMatchObject({ waits: [{ number: 1 }] });
    visit.learns(TOWN);
    expect(visit.next()).toMatchObject({ done: [1], visit: { view: { kept: { thing: TOWN } } } });
  });

  test('waits no longer once something else is to be opened or chosen', () => {
    for (const other of [{ choose: HOME }, { open: { ...FIRST, width: 1e7 } }]) {
      const visit = walk({ unknown: [TOWN] });
      visit.next();
      visit.next([asked(1, { choose: TOWN })]);
      const next = visit.next([asked(2, other)]);
      expect(next).toMatchObject({ done: [2], visit: { waits: [], view: { chosen: HOME } } });
      expect(refusals(next)).toEqual([[1, 0]]);
      visit.learns(TOWN);
      expect(visit.next()).toMatchObject({ done: [], refused: [], visit: { view: { chosen: HOME } } });
    }
  });

  test('of two that wait, only the later one is done', () => {
    const [north, later] = ['block:one/moon', TOWN];
    const visit = walk({ unknown: [north, later] });
    visit.next();
    const next = visit.next([asked(1, { choose: north }), asked(2, { choose: later })]);
    expect(refusals(next)).toEqual([[1, 0]]);
    visit.learns(north);
    visit.learns(later);
    expect(visit.next()).toMatchObject({ done: [2], visit: { view: { chosen: later } } });
  });

  test('is refused with the reasons where it does not fit, and then changes nothing', () => {
    const visit = walk();
    visit.next([asked(1, { choose: HOME })]);
    const { view } = visit.now;
    const wrong: Move[] = [
      { choose: 'block:one/nowhere' },
      { open: { ...FIRST, width: 1e30 } },
      { open: { ...FIRST, chosen: 'block:one/nowhere' } },
      {
        date: FIRST.date,
        doubt: { days: 1, nanoseconds: 0 },
        over: { on: 'block:one/nowhere', at: [0, 0], width: 1e4 },
      },
    ];
    for (const action of wrong) {
      const next = visit.next([asked(9, action)]);
      expect(next).toMatchObject({ done: [], hasJumped: false });
      expect(refusals(next)).toEqual([[9, 1]]);
      expect(next.refused[0]?.refused).toBe(action);
      expect(next.visit.view).toBe(view);
    }
  });
});

describe('an answer to a picture', () => {
  test('counts for nothing once a person has done something since', () => {
    const visit = walk();
    visit.next();
    visit.next([asked(1, { zoom: 0.5 })]);
    const [before, at] = [visit.now.picture - 1, visit.now.picture];
    const next = visit.next([asked(2, { zoom: 0.5 }, before), asked(3, { zoom: 0.5 }, at)]);
    expect(next.done).toEqual([3]);
    expect(refusals(next)).toEqual([[2, 1]]);
    expect(next.visit.view?.width).toBe(FIRST.width / 4);
  });

  test('does not stand in the way of another answer, nor does what was opened again after a breakdown', () => {
    const visit = walk({ from: { picture: 40, touched: 40 } });
    visit.next([asked(0, { open: FIRST })]);
    visit.next([asked(1, { zoom: 0.5 }, 40)]);
    expect(visit.next([asked(2, { zoom: 0.5 }, 40)]).done).toEqual([2]);
    expect(visit.now.touched).toBe(40);
  });

  test('that waits counts for nothing either, once a person does something', () => {
    const visit = walk({ unknown: [TOWN] });
    visit.next();
    visit.next([asked(1, { choose: TOWN }, 1)]);
    visit.next([asked(2, { zoom: 0.5 })]);
    expect(refusals(visit.next())).toEqual([[1, 1]]);
    expect(visit.now.waits).toEqual([]);
  });
});

describe('time', () => {
  const pace = { days: 1, nanoseconds: 0 };
  const from = { day: 100, nanoseconds: 0 };

  test('runs by the count of the pictures, from the date at which it is let go', () => {
    const visit = walk();
    visit.next([asked(1, { date: from }), asked(2, { pace })]);
    expect(visit.now.view?.date).toEqual(from);
    for (const _ of Array(29)) visit.next();
    // One picture comes late, and takes the time of three.
    visit.next([], { passed: 3 });
    for (const _ of Array(28)) visit.next();
    expect(visit.now.view).toMatchObject({ date: { day: 101, nanoseconds: 0 }, pace });
  });

  test('goes on as before where a person zooms, turns or chooses', () => {
    const [visit, other] = [walk(), walk()];
    for (const one of [visit, other]) one.next([asked(1, { date: from }), asked(2, { pace })]);
    const actions: Move[] = [{ zoom: 0.9 }, { turn: [0.1, 0.05] }, { choose: TOWN }];
    for (const [at, action] of actions.entries()) {
      visit.next([asked(3 + at, action)]);
      other.next();
      expect(visit.now.view?.date).toEqual(other.now.view?.date);
    }
  });

  test('loses nothing where the screen changes how many pictures there are in a second', () => {
    const visit = walk();
    visit.next([asked(1, { date: from }), asked(2, { pace })]);
    for (const _ of Array(30)) visit.next();
    for (const _ of Array(36)) visit.next([], { aSecond: 72 });
    expect(visit.now.view?.date).toEqual({ day: 101, nanoseconds: 0 });
  });

  test('stands still from the end of the release on, and runs again from another date', () => {
    const visit = walk();
    const { present } = ONE.release;
    visit.next([asked(1, { date: { ...present, day: present.day - 2 } }), asked(2, { pace })]);
    // It goes on for a day at that pace, and takes two seconds over the last one, because it slows down.
    for (const _ of Array(60 + 120 - 1)) visit.next();
    expect(visit.now.view?.pace).toEqual(pace);
    visit.next();
    expect(visit.now.view).toMatchObject({ date: present, pace: STILL });
    expect(visit.now.run).toBeUndefined();
    const { view } = visit.now;
    expect(visit.next().visit.view).toBe(view);
    // At the end there is nowhere to go on to, so it stands still at once.
    expect(visit.next([asked(3, { pace })]).visit.view).toMatchObject({ date: present, pace: STILL });
    visit.next([asked(4, { pace: { days: -1, nanoseconds: 0 } })]);
    for (const _ of Array(60)) visit.next();
    expect(visit.now.view?.date).toEqual({ ...present, day: present.day - 1 });
  });

  test('comes to the same view as in the oracle, over everything that starts and ends on the way', () => {
    for (const name of WORLDS) {
      const world = tinyWorld(name);
      const { start, present, firstView } = world.release;
      const all = inOne(present) - inOne(start);
      const date = dateIn(inOne(present) - all / 1000n);
      const pace = { days: Math.floor(Number(all / 86_400_000_000_000n) / 1900), nanoseconds: 0 };
      const visit = walk({ world });
      const view = { ...firstView, date, pace };
      visit.next([asked(1, { open: view })]);
      let wanted: View = visit.now.view as View;
      for (let picture = 1; picture <= 20; picture += 1) {
        visit.next();
        wanted = ran(world, { ...view, date }, 60, picture);
        expect(visit.now.view).toEqual(wanted);
      }
    }
  });
});

test('a turn lets go of a thing on the ground that it takes out of the picture', () => {
  // So close to the ground the picture is flat, and all of it moves with the hand.
  const view = viewOf('village', 0.005, { stars: [0, 0], ground: [10, 15] }, { date: DAY });
  const visit = walk({ world: HAND });
  const chosenAfter = (number: number, action: Move) => {
    expect(visit.next([asked(number, action)]).done).toEqual([number]);
    return visit.now.view?.chosen;
  };
  expect(chosenAfter(1, { open: view })).toBe('block:hand/village');
  expect(chosenAfter(2, { turn: [0.1, 0] })).toBe('block:hand/village');
  expect(chosenAfter(3, { turn: [0.8, 0] })).toBe('block:hand/planet');
});

/** Moves that change what they are for, and nothing else. An oracle takes some milliseconds for each. */
const PLAIN: Moves = {
  wholeRuler: () => ONE.release.ruler,
  aboutAt: ({ chosen }) => ({ state: 'there', about: chosen }),
  paceOf: () => STILL,
  aroundAt: () => [],
  timeAt: () => undefined,
  chosen: (view, chosen) => ({ ...view, chosen }),
  turned: (view, [right, up]) => ({ ...view, angles: { stars: [90 * right, 45 * up] } }),
  zoomed: (view, width) => ({ ...view, width }),
  dated: (view, date) => ({ view: { ...view, date } }),
  ran: (view, run) => ({ view: { ...view, date: comeTo(view, run) } }),
  toPace: ({ date, pace }, { speed }, aSecond) => runWithChange(date, speed, pace, aSecond),
  intoEnd: () => undefined,
  widened: (view) => ({ view }),
  facingPlace: (view) => view,
  overGround: () => true,
  riding: () => undefined,
  steppedIn: (view, width) => ({ view: { ...view, width }, times: 1 }),
  aimedFrom: (_, aim) => aim,
  zoomedAt: () => undefined,
  flightTo: () => undefined,
  flownOn: () => undefined,
  flightAtPace: () => undefined,
};

/** The date that a run at a set pace comes to. */
function comeTo({ pace }: View, { from, pictures, aSecond }: Run): ExactDate {
  return isByFlow(pace) ? from : addSpan(from, timeCovered(pace, aSecond, pictures));
}

test('a place that the pin took up rides its plate as soon as a page says which, and another view forgets the question', () => {
  const taken = { of: HOME, view: FIRST };
  let plate: string | undefined;
  const moves: Moves = {
    ...PLAIN,
    dated: (view, date) => ({ view: { ...view, date }, takenUp: taken }),
    riding: (view, place) => {
      expect(place).toBe(taken);
      return plate === undefined ? undefined : { ...view, pin: { follows: 'place', rides: plate } };
    },
  };
  const visit = walk({ moves });
  visit.next([asked(1, { date: DAY })]);
  expect(visit.now).toMatchObject({ place: taken, view: { pin: FIRST.pin } });
  visit.next();
  expect(visit.now.place).toBe(taken);
  plate = 'south';
  visit.next();
  expect(visit.now.view?.pin).toEqual({ follows: 'place', rides: 'south' });
  expect(visit.now.place).toBeUndefined();

  // Where the page is here already, the answer comes in the same picture.
  visit.next([asked(2, { date: FIRST.date })]);
  expect(visit.now.place).toBeUndefined();

  plate = undefined;
  visit.next([asked(3, { date: DAY }), asked(4, { open: FIRST })]);
  expect(visit.now.place).toBeUndefined();
  expect(visit.now.view).toEqual(FIRST);
});

describe('choosing what carries a place through time', () => {
  // The lid turns 100 degrees east from day 1 to day 11. On day 6 the place
  // at 10 degrees on the lid is at longitude 60 on the planet.
  const planet = viewOf('planet', 0.01, { stars: [90, 0], ground: [60, 15] }, { date: midnight(6) });
  const fixed: View = { ...planet, pin: { follows: 'place' } };
  const carried: View = {
    ...fixed,
    pin: { follows: 'place', rides: 'lid' },
    angles: { ...fixed.angles, ground: [10, 15] },
  };
  const noLookup: Moves = {
    ...PLAIN,
    riding: () => {
      throw new Error('No plate lookup expected.');
    },
  };

  test('land takes up the existing point and keeps a plate already chosen', () => {
    let calls = 0;
    const moves: Moves = {
      ...PLAIN,
      riding: (view, place) => {
        calls++;
        expect(view).toEqual(fixed);
        expect(place).toMatchObject({ of: planet.chosen, view: fixed, latest: true });
        return carried;
      },
    };
    const visit = walk({ world: HAND, from: { view: planet }, moves });
    for (const number of [1, 2]) {
      expect(visit.next([asked(number, { follow: 'land' })]).done).toEqual([number]);
      expect(visit.view).toEqual(carried);
      expect(visit.now.place).toBeUndefined();
    }
    expect(calls).toBe(1);
  });

  test('a missing plate page leaves a usable pin until the answer arrives', () => {
    let ready = false;
    const moves: Moves = { ...PLAIN, riding: () => (ready ? carried : undefined) };
    const visit = walk({ world: HAND, from: { view: fixed }, moves });
    const next = visit.next([asked(1, { follow: 'land' })]);
    expect(next).toMatchObject({ done: [1], refused: [], visit: { waits: [] } });
    expect(visit.view).toEqual(fixed);
    expect(visit.now.place).toMatchObject({ of: planet.chosen, view: fixed, latest: true });
    ready = true;
    visit.next();
    expect(visit.view).toEqual(carried);
    expect(visit.now.place).toBeUndefined();
  });

  test('coordinates cancels a pending lookup even when its answer arrives later', () => {
    let ready = false;
    const moves: Moves = { ...PLAIN, riding: () => (ready ? carried : undefined) };
    const visit = walk({ world: HAND, from: { view: planet }, moves });
    visit.next([asked(1, { follow: 'land' })]);
    expect(visit.now.place).toBeDefined();
    expect(visit.next([asked(2, { follow: 'coordinates' })]).done).toEqual([2]);
    expect(visit.now.place).toBeUndefined();
    ready = true;
    visit.next();
    expect(visit.view).toEqual(fixed);
  });

  test('a late page cannot apply a scrub after a change to fixed, even in the turn it arrives', () => {
    for (const sameTick of [true, false]) {
      let ready = false;
      const moves = { ...PLAIN, riding: () => (ready ? carried : undefined) };
      const visit = walk({ world: HAND, from: { view: planet }, moves });
      const waiting = visit.next([asked(1, { follow: 'land' }), asked(2, { date: midnight(4) })]);
      expect(waiting.done).toEqual([1]);
      expect(waiting.hasJumped).toBe(false);
      expect(visit.view.date).toEqual(planet.date);
      ready = sameTick;
      const cancelled = visit.next([asked(3, { follow: 'coordinates' })]);
      expect(refusals(cancelled)).toEqual([[2, 0]]);
      expect(visit.now.pendingDate).toBeUndefined();
      ready = true;
      visit.next();
      expect(visit.view).toEqual(near(fixed));
      expect(visit.now.tracking).toBe('coordinates');
    }
  });

  test('a late outline resolves the last drag, and playback never counts the wait as elapsed time', () => {
    let ready = false;
    const moves: Moves = {
      ...PLAIN,
      turned: (view) => ({ ...view, pin: { follows: 'body' }, angles: { ...view.angles, ground: [63, 15] } }),
      riding: (view, place) => {
        if (!ready) return undefined;
        expect(place.view.angles.ground).toEqual([63, 15]);
        return { ...view, pin: carried.pin, angles: { ...view.angles, ground: [13, 15] } };
      },
    };
    const visit = walk({ world: HAND, from: { view: planet }, moves });
    visit.next([asked(1, { follow: 'land' }), asked(2, { pace: { days: -1, nanoseconds: 0 } })]);
    visit.next([asked(3, { turn: [0.01, 0] })], { passed: 120 });
    expect(visit.view.date).toEqual(planet.date);
    ready = true;
    visit.next();
    expect(visit.view.date).toEqual(planet.date);
    expect(visit.view.angles.ground).toEqual([13, 15]);
    expect(visit.view.pin).toEqual(carried.pin);
    visit.next([], { passed: 60 });
    expect(visit.view.date).toEqual(midnight(5));
  });

  test('coordinates keeps the current longitude and latitude when leaving a moving plate', () => {
    const visit = walk({ world: HAND, from: { view: carried }, moves: noLookup });
    expect(visit.next([asked(1, { follow: 'coordinates' })]).done).toEqual([1]);
    expect(visit.view).toEqual(near(fixed));
    expect(visit.now.place).toBeUndefined();
  });

  test('coordinates can pin the point directly without asking for any outlines', () => {
    const visit = walk({ world: HAND, from: { view: planet }, moves: noLookup });
    expect(visit.next([asked(1, { follow: 'coordinates' })]).done).toEqual([1]);
    expect(visit.view).toEqual(fixed);
    expect(visit.now.place).toBeUndefined();
  });

  test('the controls do nothing away from a globe, without a ground pair or inside matter', () => {
    const views = [
      viewOf('star', 100, planet.angles),
      viewOf('village', 0.01, planet.angles),
      viewOf('planet', 0.01),
      { ...planet, angles: { ...planet.angles, sample: [30, 40] as const } },
    ];
    for (const view of views) {
      for (const follow of ['land', 'coordinates'] as const) {
        const visit = walk({ world: HAND, from: { view }, moves: noLookup });
        expect(visit.next([asked(1, { follow })]).done).toEqual([1]);
        expect(visit.view).toEqual(view);
        expect(visit.now.place).toBeUndefined();
      }
    }
  });
});

describe('a whole that grows', () => {
  const WHOLE = 'block:one/all';
  const { ruler, start, present } = ONE.release;
  const widest = (visit: Walk) => widestOn(ONE, WHOLE, visit.view.date);
  /** The whole as large in the picture as it ever is, at the start of all time. */
  const opened = (pace: View['pace']) => {
    const visit = walk();
    const open: View = { ...FIRST, chosen: WHOLE, width: ruler.largest, date: start, pace };
    expect(visit.next([asked(1, { open })])).toMatchObject({ done: [1], refused: [] });
    return visit;
  };

  test('is in the picture from the start of all time to now, for whoever looks from the end of the ruler', () => {
    const visit = opened('flow');
    expect(visit.view.width).toBeLessThan(ruler.largest / 100);
    let seconds = 0;
    for (; visit.view.pace === 'flow'; seconds += 1) {
      expect(visit.view.width / widest(visit)).toBeCloseTo(1, 9);
      visit.next([], { aSecond: 1 });
    }
    expect(seconds).toBeGreaterThan(20);
    expect(visit.view).toMatchObject({ date: present, width: ruler.largest });
  });

  test('goes on being as large in the picture after a hand has zoomed in on it, for as long as most of it is seen', () => {
    const visit = opened(STILL);
    visit.next([asked(2, { zoom: 0.5 })]);
    visit.next([asked(3, { date: present })]);
    expect(visit.view.width).toBeCloseTo(ruler.largest / 2, -15);
    // What is still to go of a zoom counts on from there.
    visit.next([asked(4, { glide: { zoom: 0.5 } })]);
    visit.next([asked(5, { date: start })]);
    while (visit.now.glide) visit.next();
    // A zoom in goes on to what the first view is about. The width counts there, and that lies a little closer.
    expect(visit.view.chosen).toBe(FIRST.chosen);
    expect(visit.view.width / widest(visit)).toBeCloseTo(1 / 4, 4);
  });

  test('leaves any other view as wide as it is, and gives it back its width where it was too small for it', () => {
    const visit = walk({ from: { view: { ...FIRST, width: 1e25 } } });
    visit.next([asked(1, { date: start })]);
    const close = widest(visit) / limits.pictures.whole.goesAlongWithin;
    expect(visit.view.width / close).toBeCloseTo(1, 9);
    // Neither a turn nor another date makes it forget that. A zoom does.
    visit.next([asked(2, { turn: [0.1, 0] })]);
    visit.next([asked(3, { date: present })]);
    expect(visit.view.width).toBe(1e25);
    visit.next([asked(4, { date: start })]);
    visit.next([asked(5, { zoom: 0.5 })]);
    visit.next([asked(6, { date: present })]);
    expect(visit.view.width / close).toBeCloseTo(0.5, 9);
  });

  test('stops a zoom out where it ends on the date', () => {
    const visit = opened(STILL);
    visit.next([asked(2, { zoom: 0.01 })]);
    visit.next([asked(3, { glide: { zoom: 1e9 } })]);
    while (visit.now.glide) visit.next();
    expect(visit.view.width / widest(visit)).toBeCloseTo(1, 9);
  });
});

describe.for(WORLDS)('in tiny world %s', (name) => {
  test.for([
    { count: 10_000, by: 'plain moves', moves: PLAIN },
    { count: 300, by: 'the moves of the oracles', moves: undefined },
  ])(
    'nothing but a date changes the date, and nothing but a zoom, another choice or a whole of another size the width, over $count actions with $by',
    ({ count, moves }) => {
      const world = tinyWorld(name);
      const { firstView, start, present, ruler } = world.release;
      const whole = randomWholes(82n);
      const share = () => whole(0, 2 ** 53) / 2 ** 53;
      const all = inOne(present) - inOne(start);
      const visit = walk({ world, ...(moves && { moves }) });
      visit.next();
      let { width, date }: { width: number; date: ExactDate } = firstView;
      // How wide it is while the whole is at its largest. The plain moves know of no size.
      let own = width;
      const isPlain = moves !== undefined;
      for (let number = 1; number <= count; number += 1) {
        const { chosen } = visit.now.view as View;
        const [before, kind] = [width, whole(0, 5)];
        let action: Move | undefined;
        if (kind === 0) {
          // It stays on the ruler, where a zoom would stop.
          const largest = isPlain ? ruler.largest : widestOn(world, chosen, date);
          const to = ruler.smallest * (largest / ruler.smallest) ** share();
          action = { zoom: to / width };
          width *= action.zoom;
        } else if (kind === 1) {
          date = dateIn(inOne(start) + (all * BigInt(whole(0, 1_000_001))) / 1_000_000n);
          action = { date };
        } else if (kind === 2) action = { turn: [share() - 0.5, share() - 0.5] };
        else if (kind === 3) action = { choose: world.things[whole(0, world.things.length)]?.id ?? '' };
        visit.next(action && [asked(number, action)]);
        const now = visit.now.view as View;
        // The width is measured at what is chosen. A turn can let go of that, and so choose the body that it lies on.
        if (now.chosen !== chosen && (kind === 2 || kind === 3)) ({ width } = now);
        if (kind === 1 && !isPlain) {
          expect(now.width / wideWith(world, chosen, own, date)).toBeCloseTo(1, 9);
          ({ width } = now);
        } else if (width !== before) own = isPlain ? width : ownWidth(world, now.chosen, width, date);
        expect(now.width).toBe(width);
        expect(now.date).toEqual(date);
      }
    },
  );
});

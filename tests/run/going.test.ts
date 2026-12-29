import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import { addSpan, compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import type { Move } from '../../engine/act/actions.ts';
import { landing } from '../../engine/brain/racing.ts';
import type { Visit } from '../../engine/run/visit.ts';
import { JUMP, pixelsApart } from '../brain/apart.ts';
import { blockOf, knownIn } from '../brain/known.ts';
import { chances } from '../brain/views.ts';
import { widestOn } from '../oracles/growth.ts';
import { ran, zoomed } from '../oracles/moves.ts';
import { dateIn, inFinest, inOne } from '../oracles/time.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { asked, refusals, type Walk, walk } from './walk.ts';

/* What goes on by itself from picture to picture: a glide, a flight, and another pace of time that comes in. */

const ONE = tinyWorld('one');
const FIRST = ONE.release.firstView;
const [HOME, MOON, GIANT, TOWN] = ['block:one/home', 'block:one/moon', 'block:one/giant', 'block:one/town'];
const [DAY, DAY_BACK] = [
  { days: 1, nanoseconds: 0 },
  { days: -1, nanoseconds: 0 },
];

/** Goes on until nothing is on its way any more, and gives after how many seconds that was. */
function untilThere(visit: Walk, aSecond = 60): number {
  let pictures = 0;
  while (visit.now.glide || visit.now.flight) {
    visit.next([], { aSecond });
    pictures += 1;
    if (pictures > 60 * aSecond) throw new Error('It never comes to its end.');
  }
  return pictures / aSecond;
}

/** The date after so many days, which need not be whole. */
function daysAfter(date: ExactDate, days: number): ExactDate {
  return dateIn(inOne(date) + BigInt(Math.round(days * 86_400)) * 1_000_000_000n);
}

/** Whether a date is the last one of the block. */
function isOver(date: ExactDate): boolean {
  return compareDates(date, ONE.release.present) >= 0;
}

function apart(world: World, one: View, other: View): number {
  return pixelsApart(world, one, other);
}

describe('a glide', () => {
  test.for([24, 60, 144])(
    'zooms to where the hand asked and never past it, with %i pictures in a second',
    (aSecond) => {
      const visit = walk();
      visit.next([], { aSecond });
      const first = visit.next([asked(1, { glide: { zoom: 0.25 } })], { aSecond });
      expect(first).toMatchObject({ done: [1], refused: [], hasJumped: false });
      const widths = [FIRST.width, visit.view.width];
      while (visit.now.glide) {
        visit.next([], { aSecond });
        widths.push(visit.view.width);
      }
      // The first picture after the hand moves already, each one goes on, and the last one is there to the last digit.
      expect(widths).toEqual([...new Set(widths)].toSorted((one, other) => other - one));
      expect(widths.at(-1)).toBe(FIRST.width / 4);
      const gone = (seconds: number) => {
        return Math.log2(FIRST.width / (widths[Math.round(seconds * aSecond)] as number)) / 2;
      };
      expect(gone(0.25)).toBeGreaterThan(0.63);
      expect(gone(1)).toBeGreaterThan(0.99);
      expect(widths.length / aSecond).toBeLessThan(2.5);
    },
  );

  test('turns the picture as far as the hand went, to the same side however many pictures there are', () => {
    const turn = [0.2, -0.1] as const;
    const ends = [24, 60, 144].map((aSecond) => {
      const visit = walk();
      expect(visit.next([asked(1, { glide: { turn } })], { aSecond })).toMatchObject({ done: [1] });
      expect(visit.view.angles).not.toEqual(FIRST.angles);
      untilThere(visit, aSecond);
      return visit.view;
    });
    // A hand that goes slowly does the same in many small steps.
    const slowly = walk();
    for (let step = 0; step < 1000; step += 1) {
      slowly.next([asked(step + 1, { turn: [turn[0] / 1000, turn[1] / 1000] })]);
    }
    for (const view of ends) {
      expect(view).toMatchObject({ chosen: FIRST.chosen, width: FIRST.width });
      // It goes round a ball, so two ways of the hand do not simply add up. That makes some pixels of 160.
      expect(apart(ONE, view, slowly.view)).toBeLessThan(5);
    }
  });

  test('takes more of the same into what is still to go, and goes on through whatever else is done', () => {
    const visit = walk();
    visit.next([asked(1, { glide: { zoom: 0.5 } }), asked(2, { glide: { turn: [0.1, 0] } })]);
    for (const _ of Array(5)) visit.next();
    visit.next([asked(3, { glide: { zoom: 0.5 } }), asked(4, { date: { day: 0, nanoseconds: 0 } })]);
    visit.next([asked(5, { zoom: 3 }), asked(6, { pace: DAY })]);
    // Another thing is chosen, so the width counts at that from here on. What is still to go is as much as before.
    const before = visit.view.width;
    const { now } = visit;
    const [other, anew] = [walk({ from: now }), walk({ from: now })];
    anew.next([asked(7, { choose: GIANT })]);
    other.next();
    const counted = anew.view.width / other.view.width;
    expect(before).toBeGreaterThan(other.view.width);
    for (const one of [other, anew]) untilThere(one);
    expect(other.view.width).toBeCloseTo(0.75 * FIRST.width, -1);
    expect(anew.view.width / other.view.width).toBeCloseTo(counted, 9);
  });

  test('goes on into the middle while the pointer rests there from far off, and holds what somebody points at then', () => {
    const { away: _, ...first } = FIRST;
    const from: View = { ...first, width: 10 * FIRST.width };
    /** Turns the wheel in by so many steps, with the pointer at some spot. */
    const goneIn = (
      steps: number,
      at?: readonly [number, number],
      before: Partial<Visit> = { view: from },
    ) => {
      const visit = walk({ from: before });
      visit.next();
      for (let step = 1; step <= steps; step += 1) {
        visit.next([asked(step, { glide: { zoom: 0.8, ...(at && { at }) } })]);
        untilThere(visit);
      }
      return visit;
    };
    const [resting, middle] = [goneIn(20, [0.1, 0.05]), goneIn(20)];
    expect(resting.view.width).toBeLessThan(FIRST.width);
    expect(resting.view).toEqual(middle.view);
    // The same spot goes on pointing at nothing, and another one points at what lies there.
    expect(goneIn(2, [0.1, 0.05], resting.now).view).toEqual(goneIn(2, undefined, middle.now).view);
    expect(goneIn(2, [0.2, 0.05], resting.now).view.angles).not.toEqual(resting.view.angles);
    // So does a pointer that comes to the page only once the globe is close by.
    expect(goneIn(2, [0.1, 0.05], { view: resting.view }).view.angles).not.toEqual(resting.view.angles);
  });

  test('is over at an end of the ruler, and where another view is opened', () => {
    const { smallest, largest } = ONE.release.ruler;
    for (const [zoom, end] of [
      [1e60, largest],
      [1e-60, smallest],
    ] as const) {
      const visit = walk();
      visit.next([asked(1, { glide: { zoom } })]);
      untilThere(visit);
      expect(visit.view.width).toBe(end);
    }
    const visit = walk();
    visit.next([asked(1, { glide: { zoom: 0.5 } })]);
    visit.next([asked(2, { open: { ...FIRST, width: 3e7 } })]);
    expect(visit.now.glide).toBeUndefined();
    expect(visit.view.width).toBe(3e7);
  });

  test.for([
    ['long before the present', -4e10],
    ['where the flow slows down toward the present', -4e5],
  ] as const)(
    'lets time run by the flow of the width that each picture has, and goes over to another flow by and by: %s',
    ([, days]) => {
      const visit = walk({
        from: { view: { ...FIRST, date: daysAfter(ONE.release.present, days), pace: 'flow' } },
      });
      visit.next();
      visit.next([asked(1, { glide: { zoom: 1e4 } })]);
      const goneIn = (from: ExactDate, to: ExactDate) => Number(inFinest(to) - inFinest(from));
      const count = { 'by one flow': 0, 'on the way to another': 0 };
      let [before, gone] = [visit.view.date, 0];
      while (visit.now.glide) {
        const { date } = visit.view;
        const { run: last } = visit.now;
        visit.next();
        const { run, view } = visit.now;
        // What the flow of this picture covers from this date on, and from the last one.
        const byFlow = (from: ExactDate) => ran(ONE, { ...(view as View), date: from }, 60, 1).date;
        const [now, then] = [goneIn(date, byFlow(date)), goneIn(before, byFlow(before))];
        if (run?.change) count['on the way to another'] += 1;
        else {
          expect(visit.view.date).toEqual(byFlow(date));
          count['by one flow'] += 1;
        }
        // It is never faster or slower at once. In each picture it goes over by one part of what is left of the way.
        const covers = goneIn(date, visit.view.date);
        const parts = Math.max(1, ((run ?? last)?.change?.halves ?? 2) / 2);
        if (gone > 0)
          expect(Math.abs(covers - gone)).toBeLessThan(
            Math.abs(now - then) + (1.05 * Math.max(gone, now)) / parts,
          );
        [before, gone] = [date, covers];
      }
      expect(count['by one flow']).toBeGreaterThan(5);
      expect(count['on the way to another']).toBeGreaterThan(5);
      expect(isOver(visit.view.date)).toBe(false);
    },
  );
});

describe('a pick', () => {
  test('is a ring round a thing, and changes nothing else', () => {
    const visit = walk({ unknown: [MOON] });
    visit.next();
    // It does not wait for the page of the thing.
    expect(visit.next([asked(1, { pick: MOON })])).toMatchObject({ done: [1], hasJumped: false });
    expect(visit.view).toEqual({ ...FIRST, picked: MOON });
    visit.next([asked(2, { pick: TOWN })]);
    expect(visit.view).toEqual({ ...FIRST, picked: TOWN });
    visit.next([asked(3, { pick: 'nothing' })]);
    expect(visit.view).toEqual(FIRST);
    const { view } = visit;
    const next = visit.next([asked(4, { pick: 'block:one/nowhere' })]);
    expect(refusals(next)).toEqual([[4, 1]]);
    expect(visit.view).toBe(view);
  });

  test('is what the first step in goes to, and no step out', () => {
    const wide = walk({ from: { view: { ...FIRST, width: 1e9 } } });
    wide.next([asked(1, { pick: MOON }), asked(2, { glide: { zoom: 2 } })]);
    untilThere(wide);
    expect(wide.view).toMatchObject({ chosen: HOME, picked: MOON, width: 2e9 });
    wide.next([asked(3, { glide: { zoom: 0.5 } })]);
    expect(wide.view.chosen).toBe(MOON);
    expect(wide.view.picked).toBeUndefined();
    const { width } = wide.view;
    untilThere(wide);
    // The width counts at the moon from then on. The first picture had gone some of the way there already.
    expect(wide.view.width).toBeGreaterThan(width / 2);
    expect(wide.view.width).toBeLessThan(width);
  });
});

describe('a flight', () => {
  /** A visit that has set off to somewhere. */
  function onFlight(action: Move, from: Partial<View> = {}, aSecond = 60): Walk {
    const visit = walk({ from: { view: { ...FIRST, ...from } } });
    visit.next([], { aSecond });
    expect(visit.next([asked(1, action)], { aSecond })).toMatchObject({ done: [1], hasJumped: false });
    return visit;
  }

  test.for([24, 60, 144])('ends at its thing after its time, with %i pictures in a second', (aSecond) => {
    const visit = onFlight({ fly: { to: GIANT } }, { picked: GIANT }, aSecond);
    const { flight } = visit.now.flight ?? {};
    // The first picture has moved already, and the ring is gone.
    expect(visit.view.width).toBeGreaterThan(FIRST.width);
    expect(visit.view.picked).toBeUndefined();
    const seconds = untilThere(visit, aSecond);
    expect(Math.abs(seconds - (flight?.seconds ?? 0))).toBeLessThan(2 / aSecond);
    expect(visit.view).toMatchObject({ chosen: GIANT, width: flight?.end.width, date: FIRST.date });
    expect(apart(ONE, visit.view, flight?.end as View)).toBeLessThan(JUMP);
    const { view } = visit;
    expect(visit.next().visit.view).toBe(view);
  });

  test('leads to a place on a ground as well, at which nothing stands', () => {
    const place = { on: HOME, at: [-72.5, 13], width: 4000 } as const;
    for (const from of [{}, { chosen: GIANT, width: 1e9 }, { chosen: MOON, width: 1e5 }]) {
      const visit = onFlight({ fly: { place } }, from);
      untilThere(visit);
      const { chosen, width, angles, date, pin } = visit.view;
      expect({ chosen, width, date, pin }).toEqual({
        chosen: HOME,
        width: 4000,
        date: FIRST.date,
        pin: { follows: 'body' },
      });
      const [longitude, latitude] = place.at;
      expect(angles.ground).toEqual([expect.closeTo(longitude, 9), expect.closeTo(latitude, 9)]);
    }
  });

  test('leads to a width as well, and changes nothing but that', () => {
    const visit = onFlight({ fly: { width: 1e12 } });
    untilThere(visit);
    const { width, angles: _, ...rest } = FIRST;
    expect(visit.view).toMatchObject({ ...rest, width: 1e12 });
    expect(width).toBeLessThan(1e12);
    expect(apart(ONE, visit.view, zoomed(ONE, FIRST, 1e12))).toBeLessThan(JUMP);
  });

  test('holds up no time: the date is the one that it would be without it', () => {
    const date = daysAfter(ONE.release.present, -3000);
    for (const pace of [DAY, DAY_BACK, { days: 30, nanoseconds: 0 }]) {
      const [visit, other] = [
        onFlight({ fly: { to: GIANT } }, { date, pace }),
        onFlight({ pick: GIANT }, { date, pace }),
      ];
      while (visit.now.flight) {
        for (const one of [visit, other]) one.next();
        expect(visit.view.date).toEqual(other.view.date);
      }
      expect(visit.view).toMatchObject({ chosen: GIANT, pace });
    }
  });

  test('to a whole that grows on the way ends where that is well seen by then', () => {
    const { start, ruler } = ONE.release;
    const [WHOLE, date] = ['block:one/all', addSpan(start, { days: 1e8, nanoseconds: 0 })];
    const wide = { chosen: WHOLE, width: ruler.largest, date, pace: 'flow' } as const;
    const visit = walk();
    visit.next([asked(1, { open: { ...FIRST, ...wide } }), asked(2, { zoom: 1e-6 })]);
    visit.next([asked(3, { fly: { to: WHOLE } })]);
    untilThere(visit);
    const [then, now] = [date, visit.view.date].map((date) => widestOn(ONE, WHOLE, date)) as [number, number];
    expect(now / then).toBeGreaterThan(1.1);
    // This whole fills the picture at the end of the ruler, so the eye goes out as far as that.
    expect(visit.view.width / now).toBeCloseTo(1, 9);
  });

  test('waits for the page of its thing, and all else goes on meanwhile', () => {
    const visit = walk({ unknown: [MOON] });
    visit.next();
    const waiting = visit.next([asked(1, { fly: { to: MOON } }), asked(2, { zoom: 0.5 })]);
    expect(waiting).toMatchObject({ done: [2], refused: [], visit: { waits: [{ number: 1 }] } });
    expect(visit.now.flight).toBeUndefined();
    visit.learns(MOON);
    expect(visit.next()).toMatchObject({ done: [1], visit: { waits: [] } });
    expect(visit.now.flight).toBeDefined();
    // Whoever asks for something else no longer waits for it.
    const other = walk({ unknown: [MOON] });
    other.next();
    other.next([asked(1, { fly: { to: MOON } })]);
    expect(refusals(other.next([asked(2, { fly: { to: GIANT } })]))).toEqual([[1, 0]]);
  });

  test('is refused with the reasons to a thing that the release does not have', () => {
    const nowhere = 'block:one/nowhere';
    for (const goal of [{ to: nowhere }, { place: { on: nowhere, at: [0, 0], width: 1e4 } }] as const) {
      const visit = walk();
      visit.next();
      const next = visit.next([asked(1, { fly: goal })]);
      expect(refusals(next)).toEqual([[1, 1]]);
      expect(next.visit.view).toEqual(FIRST);
      expect(next.visit.flight).toBeUndefined();
    }
  });

  test('is ended by a hand in the very picture that is seen, which is then about where it was going', () => {
    const lot = chances(77n);
    const ways: Move[] = [{ zoom: 1 }, { turn: [0, 0] }, { glide: { zoom: 1 } }, { glide: { turn: [0, 0] } }];
    for (let at = 0; at < 40; at += 1) {
      const visit = onFlight({ fly: { to: lot.oneOf([MOON, GIANT]) } });
      const to = visit.now.flight?.flight.end.chosen;
      for (const _ of Array(lot.whole(0, 150))) if (visit.now.flight) visit.next();
      if (!visit.now.flight) continue;
      const before = visit.view;
      const next = visit.next([asked(2, lot.oneOf(ways))]);
      expect(next.done).toEqual([2]);
      expect(visit.now.flight).toBeUndefined();
      expect(visit.view.chosen).toBe(to);
      expect(apart(ONE, before, visit.view)).toBeLessThan(JUMP);
    }
  });

  test('is ended by another choice, another view and another date, and gives way to another flight', () => {
    const others: [Move, Id][] = [
      [{ choose: HOME }, HOME],
      [{ open: FIRST }, HOME],
      [{ date: { day: 5, nanoseconds: 0 } }, GIANT],
    ];
    for (const [action, chosen] of others) {
      const visit = onFlight({ fly: { to: GIANT } });
      for (const _ of Array(90)) visit.next();
      visit.next([asked(2, action)]);
      expect(visit.now.flight).toBeUndefined();
      expect(visit.view.chosen).toBe(chosen);
    }
    const visit = onFlight({ fly: { to: GIANT } });
    for (const _ of Array(40)) visit.next();
    const before = visit.view.width;
    visit.next([asked(2, { fly: { to: MOON } })]);
    expect(Math.abs(Math.log2(visit.view.width / before))).toBeLessThan(1);
    untilThere(visit);
    expect(visit.view.chosen).toBe(MOON);
  });

  test('goes on where somebody picks a thing or sets another pace, and ends at the date to which that leads', () => {
    const date = daysAfter(ONE.release.present, -3000);
    const minute = { days: 0, nanoseconds: 60_000_000_000 };
    for (const pace of [{ pace: minute }, { glide: { pace: minute } }] as const) {
      const visit = onFlight({ fly: { to: GIANT } }, { date });
      for (const _ of Array(30)) visit.next();
      visit.next([asked(2, { pick: MOON }), asked(3, pace)]);
      expect(visit.view.picked).toBe(MOON);
      const { end } = visit.now.flight?.flight ?? {};
      const seconds = untilThere(visit);
      expect(visit.view).toMatchObject({ chosen: GIANT, picked: MOON, pace: minute, width: end?.width });
      const minutes = Number(inOne(visit.view.date) - inOne(date)) / 60e9;
      expect(Math.abs(minutes - ('pace' in pace ? seconds : seconds - 0.5))).toBeLessThan(0.05);
      // So the loader knows at once what to fetch. The giant turns on by a hundredth of a degree in a picture.
      expect(apart(ONE, visit.view, end as View)).toBeLessThan(0.2);
    }
  });
});

describe('another pace', () => {
  const date = { day: 100, nanoseconds: 0 };

  test('comes in over a second, and a pause over half a second, however many pictures there are', () => {
    for (const aSecond of [24, 60, 144]) {
      const visit = walk({ from: { view: { ...FIRST, date } } });
      const goOn = (seconds: number) => {
        for (const _ of Array(Math.round(seconds * aSecond))) visit.next([], { aSecond });
      };
      visit.next([asked(1, { glide: { pace: DAY } })], { aSecond });
      // The page can say at once what was asked for.
      expect(visit.view.pace).toEqual(DAY);
      goOn(1 - 1 / aSecond);
      expect(visit.view.date).toEqual(daysAfter(date, 0.5));
      goOn(2);
      expect(visit.view.date).toEqual(daysAfter(date, 2.5));
      visit.next([asked(2, { glide: { pace: STILL } })], { aSecond });
      expect(visit.view.pace).toEqual(STILL);
      goOn(0.5 - 1 / aSecond);
      expect(visit.view.date).toEqual(daysAfter(date, 2.75));
      expect(visit.now.run).toBeUndefined();
      const { view } = visit;
      goOn(0.5);
      expect(visit.view).toBe(view);
    }
  });

  test('ends at speed with a pause on a date that looks the same, so the light does not swing round', () => {
    const known = knownIn(blockOf(ONE));
    for (const days of [10, 100, 5000, -5000]) {
      const pace = { days, nanoseconds: 0 };
      const visit = walk({ from: { view: { ...FIRST, date: daysAfter(date, -100_000) } } });
      visit.next([asked(1, { glide: { pace } })]);
      for (const _ of Array(120)) visit.next();
      visit.next([asked(2, { glide: { pace: STILL } })]);
      let pictures = 1;
      for (; visit.now.run; pictures += 1) visit.next();
      expect(pictures / 60).toBeGreaterThan(0.3);
      expect(pictures / 60).toBeLessThan(1);
      // At speed it is the same hour of the day and the same day of the year there, so nobody would have to go further.
      const lands = landing(known, { ...visit.view, pace });
      expect(Math.abs(Number(inOne(lands) - inOne(visit.view.date))) / 86_400e9).toBeLessThan(0.01);
    }
  });

  test('never makes the speed of the date jump, whatever is set while another one comes in', () => {
    const lot = chances(78n);
    const visit = walk({ from: { view: { ...FIRST, date } } });
    const days = [visit.view.date, visit.view.date].map((date) => Number(inOne(date)) / 86_400e9);
    for (let picture = 0; picture < 1500; picture += 1) {
      const pace = { days: lot.whole(-3, 4), nanoseconds: 0 };
      visit.next(lot.isSo(20) ? [asked(picture + 1, { glide: { pace } })] : []);
      days.push(Number(inOne(visit.view.date)) / 86_400e9);
      const [one, two, three] = days.slice(-3) as [number, number, number];
      // From 3 days a second back to 3 on in a second, or to none in half of one: 6 days a second more in each second.
      expect(Math.abs(three - 2 * two + one)).toBeLessThan(6.1 / 3600);
    }
  });

  test('goes on along the same curve where the screen changes how many pictures there are in a second', () => {
    const visit = walk({ from: { view: { ...FIRST, date } } });
    visit.next([asked(1, { glide: { pace: DAY } })]);
    for (const _ of Array(29)) visit.next();
    for (const _ of Array(180)) visit.next([], { aSecond: 120 });
    const days = Number(inOne(visit.view.date) - inOne(date)) / 86_400e9;
    expect(days).toBeCloseTo(1.5, 6);
  });

  test('is over at the end of the release, on the way in as well', () => {
    const { present } = ONE.release;
    const visit = walk({ from: { view: { ...FIRST, date: daysAfter(present, -0.1) } } });
    visit.next([asked(1, { glide: { pace: DAY } })]);
    // After a tenth of a second it runs so fast that it has to slow down for the two seconds that are left.
    for (const _ of Array(140)) visit.next();
    expect(visit.view).toMatchObject({ date: present, pace: STILL });
    expect(visit.now.run).toBeUndefined();
  });

  describe('slows down into an end of the release', () => {
    const { start, present } = ONE.release;
    const WEEKS = { days: 30, nanoseconds: 0 };
    const WEEKS_BACK = { days: -30, nanoseconds: 0 };

    /** A visit in which time runs at a pace, and comes to an end after so many seconds if nothing slows it down. */
    function runningInto(pace: typeof DAY, seconds: number): Walk {
      const end = pace.days < 0 ? start : present;
      const visit = walk({ from: { view: { ...FIRST, date: daysAfter(end, -pace.days * seconds) } } });
      visit.next([asked(1, { pace })]);
      return visit;
    }

    /** By how many days the date goes on with each picture, until it is at rest. */
    function stepsOf(visit: Walk): number[] {
      const steps: number[] = [];
      while (visit.now.run) {
        const { date } = visit.view;
        visit.next();
        steps.push(Number(inOne(visit.view.date) - inOne(date)) / 864e11);
        if (steps.length > 1000) throw new Error('It never comes to rest.');
      }
      return steps;
    }

    test.for([WEEKS, WEEKS_BACK])('evenly, over two seconds, at $days days a second', (pace) => {
      const visit = runningInto(pace, 2);
      const steps = stepsOf(visit);
      const end = pace.days < 0 ? start : present;
      expect(visit.view).toMatchObject({ date: end, pace: STILL });
      // It goes on for a second. Then all of the way that is left takes twice as long as it would have at that pace.
      expect(steps.length).toBeGreaterThan(60 + 120 - 2);
      expect(steps.length).toBeLessThan(60 + 120 + 2);
      const [before, after] = [steps.slice(0, 58), steps.slice(62)];
      for (const step of before) expect(step).toBeCloseTo(pace.days / 60, 9);
      for (const [at, step] of after.entries()) {
        const last = after[at - 1] ?? steps[61] ?? 0;
        expect((last - step) / pace.days).toBeCloseTo(1 / 60 / 120, 4);
      }
    });

    test('and comes to the same dates where pictures are late', () => {
      for (const passed of [2, 7, 45, 90]) {
        const [late, inTime] = [runningInto(WEEKS, 2), runningInto(WEEKS, 2)];
        for (let at = 0; at < 200; at += passed) {
          late.next([], { passed });
          for (const _ of Array(passed)) inTime.next();
          const off = Number(inOne(late.view.date) - inOne(inTime.view.date)) / 864e11;
          // No more than what goes by in a picture.
          expect(Math.abs(off)).toBeLessThan(WEEKS.days / 60);
        }
        expect(late.now).toEqual(inTime.now);
      }
    });

    test('or turns round, and stops where somebody asks for that', () => {
      const [back, stops] = [runningInto(WEEKS, 1.2), runningInto(WEEKS, 1.2)];
      for (const visit of [back, stops]) for (const _ of Array(60)) visit.next();
      expect(back.now.run?.change?.rest).toEqual(present);
      back.next([asked(2, { glide: { pace: WEEKS_BACK } })]);
      for (const _ of Array(120)) back.next();
      expect(back.view.pace).toEqual(WEEKS_BACK);
      expect(inOne(back.view.date)).toBeLessThan(inOne(daysAfter(present, -30)));
      stops.next([asked(2, { glide: { pace: STILL } })]);
      const { length } = stepsOf(stops);
      expect(length).toBeLessThan(120);
      expect(stops.view.pace).toEqual(STILL);
    });

    test('while a flight goes on, and that ends where it would at that date', () => {
      const visit = runningInto(WEEKS, 1.5);
      visit.next([asked(2, { fly: { to: GIANT } })]);
      untilThere(visit);
      expect(visit.view).toMatchObject({ chosen: GIANT, date: present, pace: STILL });
      const direct = walk({ from: { view: { ...FIRST, date: present } } });
      direct.next([asked(1, { fly: { to: GIANT } })]);
      untilThere(direct);
      expect(visit.view.width / direct.view.width).toBeCloseTo(1, 6);
    });
  });
});

describe('in a picture that comes late', () => {
  /** What a hand can set going, and how many pixels the steps in which it goes may matter. */
  const MOVES: [Move, number][] = [
    [{ glide: { zoom: 0.3 } }, JUMP],
    // It goes round a ball, so two ways of the hand do not simply add up. That may make a tenth of the 230 pixels.
    [{ glide: { turn: [0.3, 0.1] } }, 23],
    [{ glide: { pace: DAY } }, JUMP],
    [{ fly: { to: GIANT } }, JUMP],
  ];

  test('what a hand has asked for begins with the time of that one picture', () => {
    for (const [action] of MOVES) {
      const [late, inTime] = [walk(), walk()];
      for (const visit of [late, inTime]) visit.next();
      late.next([asked(1, action)], { passed: 12 });
      inTime.next([], { passed: 11 });
      inTime.next([asked(1, action)]);
      expect(late.now).toEqual(inTime.now);
    }
  });

  test('what was on its way has gone as far as in all the pictures that were left out', () => {
    for (const [action, pixels] of MOVES) {
      const [late, inTime] = [walk(), walk()];
      for (const visit of [late, inTime]) visit.next([asked(1, action)]);
      for (let at = 0; at < 8; at += 1) {
        late.next([], { passed: 9 });
        for (const _ of Array(9)) inTime.next();
        expect(late.view.date).toEqual(inTime.view.date);
        expect(late.view.width / inTime.view.width).toBeCloseTo(1, 9);
        expect(apart(ONE, late.view, inTime.view)).toBeLessThan(pixels);
      }
    }
  });
});

describe.for(WORLDS)('a session in tiny world %s', { timeout: 60_000 }, (name) => {
  test('ends in the same picture when it is played again with another count of pictures in a second', () => {
    const world = tinyWorld(name);
    const { firstView, present, start } = world.release;
    const lot = chances(79n);
    const anyThing = () => lot.oneOf(world.things).id;
    const balls = world.parts.flatMap((part) => (part.kind === 'body' ? [part.of] : []));
    const anyPlace = () => {
      const at = [lot.between(-180, 180), lot.between(-85, 85)] as const;
      return { on: lot.oneOf(balls), at, width: 10 ** lot.between(2, 9) };
    };
    const actions = Array.from({ length: 120 }, (_, at): Move => {
      const kinds: readonly (() => Move)[] = [
        () => ({ glide: { zoom: 2 ** lot.between(-8, 6) } }),
        () => ({ turn: [lot.between(-0.5, 0.5), lot.between(-0.5, 0.5)] }),
        () => ({ fly: { to: anyThing() } }),
        () => ({ fly: { width: 10 ** lot.between(5, 14) } }),
        () => ({ fly: { place: anyPlace() } }),
        () => ({ pick: anyThing() }),
        () => ({ date: at % 2 ? present : lot.oneOf([start, firstView.date]) }),
      ];
      return lot.oneOf(kinds)();
    });
    const [one, other] = [walk({ world }), walk({ world })];
    for (const [at, action] of actions.entries()) {
      one.next([asked(at + 1, action)]);
      untilThere(one);
      other.next([asked(at + 1, action)], { aSecond: 144 });
      untilThere(other, 144);
      const { chosen, picked, width, date } = one.view;
      expect(other.view).toMatchObject({
        chosen,
        width: expect.closeTo(width, -Math.log10(width) + 9),
        date,
      });
      expect(other.view.picked).toBe(picked);
      expect(apart(world, one.view, other.view), JSON.stringify(action)).toBeLessThan(JUMP);
    }
  });
});

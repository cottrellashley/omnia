import type { Outside } from '../../contract/outside.ts';
import { compareSpans, reversed } from '../../contract/time/dates.ts';
import { isStill, type Pace, STILL } from '../../contract/time/pace.ts';
import type { PaceShare, View } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import { halvesIn, type Run, runWithChange } from './clock.ts';
import { type Fixed, farAt, fixedIn } from './fixed.ts';
import { paceOf } from './flow.ts';
import { hourSeen } from './racing.ts';
import { goneRoundOn, whirls } from './rounds.ts';
import { type Stand, standOf } from './stand.ts';
import { runToRest } from './stopping.ts';
import { dateAfter, goTo } from './time.ts';
import { asLongitude } from './vectors.ts';
import { strengthOfOrbit } from './widths.ts';

/*
 * How time goes over from one pace to another, by decision note D-0213.
 *
 * At speed the light stands at one hour, and whatever goes round fast becomes its ring (D-0190). At rest both are as they
 * are at the date. So when time starts, stops, or runs faster or slower, the picture has a way to go as well. It goes it
 * by and by, while time still runs at the slower of the two paces, or does so again. At any other speed between the two,
 * whatever is on that way would go round many times and flicker.
 */

const { turnsInSeconds } = limits.pictures.changeOfPace;

/** How time runs in a picture. */
export interface PaceNow {
  readonly speed: Pace;
  /** By which paces the picture shows whatever goes round, and how much each of them counts. */
  readonly roundsBy: readonly PaceShare[];
}

/** Time that stands still. */
export const STOPPED: PaceNow = { speed: STILL, roundsBy: [{ pace: STILL, counts: 1 }] };

/** The run that brings time to the pace of a view, from the one at which it runs until now. */
export function runToPace(known: Known, view: View, now: PaceNow, aSecond: number): Run {
  const { date, pace } = view;
  const run = isStill(pace)
    ? runToRest(known, view, now.speed, aSecond, now.roundsBy)
    : runWithChange(date, now.speed, pace, aSecond);
  const { change } = run;
  if (!change) return run;
  const isFirst = !isStill(pace) && isAsFast(paceOf(known, view), now.speed);
  const there = isFirst ? view : viewAfter(known, view, { ...run, pictures: change.halves / 2 });
  const roundsBy = [{ pace: paceOf(known, there), counts: 1 }];
  const halves = halvesIn(turnsInSeconds * apartBy(known, there, now.roundsBy, roundsBy), aSecond);
  return { ...run, change: { ...change, turn: { from: now.roundsBy, halves, gone: 0, isFirst } } };
}

/** A view once a run is over. While a page is not here that says so, it is the view as it is. */
function viewAfter(known: Known, view: View, run: Run): View {
  return (
    goTo(known, view, dateAfter(known, view, { ...run, pictures: Math.ceil(run.pictures) }))?.view ?? view
  );
}

/** Whether time runs at least as fast at one pace as at another, on or back. */
function isAsFast(pace: Pace, other: Pace): boolean {
  const [one, two] = [pace, other].map((pace) => {
    return compareSpans(pace, STILL) < 0 ? reversed(pace) : pace;
  }) as [Pace, Pace];
  return compareSpans(one, two) >= 0;
}

/**
 * How far a picture has to go from how it shows whatever goes round by some paces to how it does by others, from 0 up to 1.
 * That is 1 where the light goes half of the way round a ground, where what the view is about goes half of the way round on
 * its orbit, or where a ring comes in that shows in full. The one that has furthest to go counts.
 */
export function apartBy(
  known: Known,
  view: View,
  from: readonly PaceShare[],
  to: readonly PaceShare[],
): number {
  const [one, other] = [from, to].map((roundsBy) => standOf(known, { ...view, roundsBy }));
  if (!one || !other) return 0;
  const [before, after] = [one, other].map((stand) => hourSeen(known, view, stand));
  const light = before === undefined || after === undefined ? 0 : roundFrom(before, after);
  return Math.max(light, ...one.subject.way.flatMap((_, depth) => orbitsApart(known, depth, one, other)));
}

/** The same for something on the way to what a view is about, and for the rings of whatever goes round it. */
function orbitsApart(known: Known, depth: number, one: Stand, other: Stand): readonly number[] {
  const { subject, fixed, width, rounds } = one;
  const [thing, lies] = [subject.way[depth], fixed[depth]] as [Outside, Fixed];
  const { id, place, inside } = thing;
  const { circle, axes } = lies;
  const both = [rounds, other.rounds];
  const beside = inside === undefined ? undefined : known.children(inside);
  const rings = (beside ?? []).flatMap(({ outside }) => {
    if (!outside.place || !('orbit' in outside.place)) return [];
    const { orbit } = outside.place;
    const [before, after] = both.map((rounds) => whirls(orbit, rounds)) as [number, number];
    const far = farAt(outside, fixedIn(lies, outside, thing), rounds.date);
    return [Math.abs(after - before) * strengthOfOrbit(far, width, width)];
  });
  if (!circle || !place || !('orbit' in place)) return rings;
  const { orbit } = place;
  const [before, after] = both.map((rounds) => goneRoundOn(circle, axes[2], id, orbit, rounds));
  return [...rings, roundFrom(before as number, after as number)];
}

/** How far it is from one place on a round to another by the shorter way, where half of the way round is 1. */
function roundFrom(one: number, other: number): number {
  return Math.abs(asLongitude(other - one)) / 180;
}

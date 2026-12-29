import type { Outside } from '../../contract/outside.ts';
import { compareSpans, type ExactDate, inNanoseconds, reversed } from '../../contract/time/dates.ts';
import { isStill, type Pace, STILL } from '../../contract/time/pace.ts';
import type { PaceShare, View } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import { byOne, halvesIn, type Run, runWithChange, secondsInto } from './clock.ts';
import { type Fixed, farAt, fixedIn } from './fixed.ts';
import { paceOf } from './flow.ts';
import { oftenAt } from './gone-round.ts';
import { hourSeen } from './racing.ts';
import { goneRoundOn, whirls } from './rounds.ts';
import { type Stand, standOf } from './stand.ts';
import { runToRest } from './stopping.ts';
import { dateAfter, goTo } from './time.ts';
import { asLongitude } from './vectors.ts';
import { strengthOfOrbit } from './widths.ts';

/*
 * How time goes over from one pace to another, by decision note D-0220.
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
  /** By which paces the picture shows whatever goes round. */
  readonly roundsBy: readonly PaceShare[];
}

/** Time that stands still at a date. */
export function stoppedAt(date: ExactDate): PaceNow {
  return { speed: STILL, roundsBy: byOne(STILL, date) };
}

/** The run that brings time to the pace of a view, from the one at which it runs until now. */
export function runToPace(known: Known, view: View, now: PaceNow, aSecond: number): Run {
  const { date, pace } = view;
  const isFirst = !isStill(pace) && isAsFast(paceOf(known, view), now.speed);
  const run = isStill(pace)
    ? runToRest(known, view, now.speed, aSecond, now.roundsBy)
    : runWithChange(date, now.speed, pace, aSecond, isFirst ? undefined : untilEnd(known, date, now.speed));
  const { change } = run;
  if (!change) return run;
  const there = isFirst
    ? { ...view, pace: now.speed }
    : viewAfter(known, view, { ...run, pictures: change.halves / 2 });
  const from = now.roundsBy;
  const to = byOne(paceOf(known, isFirst ? view : there), there.date);
  const halves = halvesIn(turnsInSeconds * wayOver(known, there, from, to), aSecond);
  return { ...run, change: { ...change, turn: { from, since: there.date, halves, gone: 0, isFirst } } };
}

/** After how many seconds time would come to an end of the release if it went on at the speed that it has. */
function untilEnd({ release: { start, present } }: Known, date: ExactDate, speed: Pace): number {
  return secondsInto(date, compareSpans(speed, STILL) < 0 ? start : present, speed) / 2;
}

/** A view once a run is over. While a page is not here that says so, it is the view as it is. */
function viewAfter(known: Known, view: View, run: Run): View {
  const over = { ...run, pictures: Math.ceil(run.pictures) };
  return goTo(known, view, dateAfter(known, view, over))?.view ?? view;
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
function wayOver(known: Known, view: View, from: readonly PaceShare[], to: readonly PaceShare[]): number {
  const [one, other] = [from, to].map((roundsBy) => standOf(known, { ...view, roundsBy }));
  if (!one || !other) return 0;
  const speed = Math.abs(inNanoseconds(paceOf(known, view)));
  const [before, after] = [one, other].map((stand) => hourSeen(known, view, stand));
  const { eastward = 0 } = one.rounds.hour ?? other.rounds.hour ?? {};
  const light = before === undefined || after === undefined ? 0 : wayRound(after - before, eastward * speed);
  return Math.max(light, ...one.subject.way.flatMap((_, depth) => onOrbits(known, depth, one, other, speed)));
}

/** The same for something on the way to what a view is about, and for the rings of whatever goes round it. */
function onOrbits(known: Known, depth: number, one: Stand, other: Stand, speed: number): readonly number[] {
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
  const [before, after] = both.map((rounds) => goneRoundOn(circle, axes[2], id, orbit, rounds)) as [
    number,
    number,
  ];
  return [...rings, wayRound(after - before, oftenAt(orbit, rounds.date) * speed)];
}

/**
 * The same for something that has so many degrees to go, by the shorter way. It may go on by itself meanwhile, so many
 * times round in a second of watching. Then it has that to go as well.
 */
function wayRound(degrees: number, aSecond: number): number {
  const apart = Math.abs(asLongitude(degrees)) / 180;
  // Less than this nobody sees, and what is told in the same place by all paces has nowhere to go.
  return apart < 1e-6 ? 0 : Math.min(1, apart + 2 * Math.abs(aSecond) * turnsInSeconds);
}

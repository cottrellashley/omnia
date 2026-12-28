import type { Thread } from '../../engine/act/threads.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { JourneyRead, Numbers } from './numbers.ts';
import type { Spread } from './spread.ts';
import { TIMED_ON_CHIP, TRIALS } from './trials/trial.ts';

/** One limit, held against what a run has read. */
export interface Verdict {
  /** What is limited, and to what, in the words of docs/limits.md. */
  readonly what: string;
  readonly limit: string;
  readonly unit: string;
  /** What was read with the chip driven from each thread. */
  readonly from: Readonly<Record<Thread, Judged>>;
}

export interface Judged {
  readonly read?: number;
  readonly said: Said;
}

/** What was read and what is said of it, for a person. */
export function wordsOf({ read, said }: Judged, unit: string): string {
  if (read === undefined) return said;
  // A limit has one place after its point at most. With two here, it is seen why a number just beyond it is missed.
  return `${read.toFixed(read < 100 ? 2 : 1)}${unit === '%' ? '' : ' '}${unit}, ${said}`;
}

/**
 * A number is not offered where the browser has no timer to tell it, and not measured where its step gave none. In a run
 * that is no measure of a laptop, a number does not count.
 */
export type Said = 'held' | 'missed' | 'does not count' | 'not offered' | 'not measured';

/**
 * No screen refreshes at exactly 60 times a second. So a limit on the time between two pictures leaves this much room.
 */
const ROOM = 1.01;

/** Holds a run against the number of each trial. */
export function judgeTrials(numbers: Numbers): Verdict[] {
  return TRIALS.map((name) => {
    const { trial, theNumber, atMostMs, forPercent } = limits.trials[name];
    const most = name === 'held' ? ROOM * atMostMs : atMostMs;
    return verdictOn(numbers, {
      what: trial,
      limit: theNumber,
      unit: 'ms',
      read: (thread) => {
        const { ms } = numbers.trials.find((one) => one.trial === name && one.thread === thread) ?? {};
        return ms && share(ms, forPercent);
      },
      holds: (ms) => ms <= most,
      needsTimer: TIMED_ON_CHIP.includes(name),
    });
  });
}

/** A limit on a journey, and how it is read out of a ride. */
interface JourneyLimit extends Omit<Limited, 'read'> {
  readonly read: (ride: JourneyRead) => number | undefined;
  /** Whether a ride has what is limited. A film answers no input, and only some films have strokes that lie on things. */
  readonly isFor?: (ride: JourneyRead) => boolean;
}

const { onTime, interval, longestGap, answer, chip } = limits.time;
const { strokes } = limits.pictures;
const { surfacesMs, inkMs } = limits.chipShares.townThroughHistory;

function forChip(atMost: number, percent: number): JourneyLimit {
  return {
    what: chip.limit,
    limit: `${atMost} ms or less, for ${percent}%`,
    unit: 'ms',
    // What the chip took as the journey went is no less than this, and it may be far more on a chip with room to spare.
    read: (ride) => ride.needed && share(ride.needed, percent),
    holds: (ms) => ms <= atMost,
    needsTimer: true,
  };
}

function forShare(name: 'surfaces' | 'ink', what: string, atMost: number): JourneyLimit {
  return {
    ...{ what, limit: `${atMost} ms or less, for ${chip.forPercent}%`, unit: 'ms', needsTimer: true },
    isFor: ({ shares }) => shares !== undefined,
    read: ({ shares }) => shares && share(shares[name], chip.forPercent),
    holds: (ms) => ms <= atMost,
  };
}

const ON_JOURNEYS: readonly JourneyLimit[] = [
  {
    what: onTime.limit,
    limit: onTime.proposed,
    unit: '%',
    read: ({ punctual }) => punctual,
    holds: (percent) => percent >= onTime.atLeastPercent,
  },
  {
    what: interval.limit,
    limit: interval.proposed,
    unit: 'ms',
    read: (ride) => share(ride.interval, interval.forPercent),
    holds: (ms) => ms <= ROOM * interval.atMostMs,
  },
  {
    what: longestGap.limit,
    limit: `None above ${longestGap.atMostMs} ms by the engine`,
    unit: 'ms',
    read: ({ gaps }) => {
      return Math.max(0, ...gaps.filter(({ cause }) => cause === 'engine').map(({ ms }) => ms));
    },
    holds: (ms) => ms <= ROOM * longestGap.atMostMs,
  },
  {
    what: answer.limit,
    limit: answer.proposed,
    unit: 'ms',
    isFor: ({ parts }) => parts === undefined,
    read: (ride) => ride.answer && share(ride.answer, answer.forPercent),
    holds: (ms) => ms <= answer.atMostMs,
  },
  forChip(chip.atMostMs, chip.forPercent),
  forChip(chip.hardestAtMostMs, chip.hardestForPercent),
  forShare('surfaces', 'Of that, surfaces and direct light in a town', surfacesMs),
  forShare('ink', 'Of that, ink and the final picture in a town', inkMs),
  {
    what: strokes.limit,
    limit: `Stray ${strokes.strayAtMostPixels} pixel or less, for ${strokes.forPercent}%`,
    unit: 'pixels',
    isFor: (ride) => ride.strokes !== undefined,
    read: (ride) => ride.strokes && share(ride.strokes.stray, strokes.forPercent),
    holds: (pixels) => pixels <= strokes.strayAtMostPixels,
  },
  {
    what: strokes.limit,
    limit: `None jumps more than ${strokes.jumpAtMostPixels} pixel without a cause`,
    unit: 'pixels',
    isFor: (ride) => ride.strokes !== undefined,
    read: (ride) => ride.strokes?.jump.most,
    holds: (pixels) => pixels <= strokes.jumpAtMostPixels,
  },
  {
    what: limits.memory.chip.limit,
    limit: limits.memory.chip.proposed,
    unit: 'MiB',
    read: ({ held }) => held,
    holds: (mebibytes) => mebibytes <= limits.memory.chip.atMostMiB,
  },
];

/** Holds one journey of a run against the limits of a journey. They are meant for the finished engine. */
export function judgeJourney(numbers: Numbers, journey: string): Verdict[] {
  const rides = numbers.journeys.filter((one) => one.journey === journey);
  return ON_JOURNEYS.filter(({ isFor = () => true }) => rides.some(isFor)).map(
    ({ isFor: _, read, ...limited }) => {
      const readFrom = (thread: Thread) => {
        const ride = rides.find((one) => one.thread === thread);
        return ride && read(ride);
      };
      return verdictOn(numbers, { ...limited, read: readFrom });
    },
  );
}

/** Holds the loss of the chip against its limit. */
export function judgeLoss(numbers: Numbers): Verdict {
  const { limit, proposed, withinSeconds } = limits.time.lostDevice;
  return verdictOn(numbers, {
    what: limit,
    limit: proposed,
    unit: 's',
    read: (thread) => {
      const lost = numbers.lost.find((one) => one.thread === thread);
      return lost && lost.ms / 1000;
    },
    holds: (seconds) => seconds <= withinSeconds,
  });
}

/** The names of the journeys that a run has played, each once. */
export function journeysIn({ journeys }: Numbers): string[] {
  return [...new Set(journeys.map(({ journey }) => journey))];
}

/** A limit, how it is read out of the numbers, and when it holds. */
interface Limited extends Pick<Verdict, 'what' | 'limit' | 'unit'> {
  readonly read: (thread: Thread) => number | undefined;
  readonly holds: (read: number) => boolean;
  /** Whether only the timer of the chip can tell it. */
  readonly needsTimer?: boolean;
}

function verdictOn(numbers: Numbers, { read, holds, needsTimer = false, ...words }: Limited): Verdict {
  const isMeasure = whyNoMeasure(numbers).length === 0;
  const judged = (thread: Thread): Judged => {
    const found = read(thread);
    if (found !== undefined) {
      return { read: found, said: !isMeasure ? 'does not count' : holds(found) ? 'held' : 'missed' };
    }
    return { said: needsTimer && !numbers.chip.timer ? 'not offered' : 'not measured' };
  };
  return { ...words, from: { worker: judged('worker'), page: judged('page') } };
}

/** The reading that so many of every hundred do not pass. */
function share({ p95, p99, most }: Spread, percent: number): number {
  const known: Readonly<Record<number, number>> = { 95: p95, 99: p99, 100: most };
  const reading = known[percent];
  if (reading === undefined)
    throw new RangeError(`The rig keeps no reading for ${percent} of every hundred.`);
  return reading;
}

/** Why the numbers of a run are no measure of a laptop. With no reason given, they are one. */
export function whyNoMeasure({ chip, size, engine, disturbed }: Numbers): string[] {
  const reasons: string[] = [];
  if (chip.software === true) {
    reasons.push('This ran on a software chip, so its numbers say nothing of any laptop.');
  }
  if (chip.software === undefined) {
    reasons.push(
      'The browser does not say whether its chip is a software one, so its numbers cannot be trusted.',
    );
  }
  if (size === 'tiny') reasons.push('This was a tiny run, which only shows that the page runs to its end.');
  if (!isCommit(engine))
    reasons.push('The page was not the published one, so nobody can tell which engine ran.');
  return [...reasons, ...disturbed];
}

/** Whether some words are the name of a commit, which is all that says which engine ran. */
function isCommit(words: string): boolean {
  return /^[0-9a-f]{40}$/.test(words);
}

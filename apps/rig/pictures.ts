import { type Spread, spreadOf } from './spread.ts';

/** One picture, as the thread that drew it saw it. Its instants are in milliseconds, on the clock of that thread. */
export interface Drawn {
  /** The refresh of the screen that it was drawn for, and when the thread took it up. */
  readonly refresh: number;
  readonly began: number;
  /** When its work had been handed to the chip, and when the chip was done with it. */
  readonly sent: number;
  readonly done: number;
  /** How many pictures were left out just before it, because the chip still had too many to do. */
  readonly leftOut: number;
  /** How long the chip worked on it, and on each of its passes. Some pictures go untimed. */
  readonly chip?: ChipTimes;
  /** What the engine did for it in its own thread, by name, in milliseconds. */
  readonly doings: Readonly<Record<string, number>>;
}

export interface ChipTimes {
  readonly whole: number;
  readonly passes: Readonly<Record<string, number>>;
}

/** How the screen refreshes, and how often a picture is drawn. */
export interface Rhythm {
  /** The time from one refresh to the next, in milliseconds. */
  readonly refresh: number;
  /** A picture is drawn at every refresh, or at every second or third one. */
  readonly every: number;
  /**
   * How many refreshes after the one that it was drawn for a picture is on the screen, at the soonest. Some browsers
   * tell this of words on a page. Where none is told, the next refresh is taken, because no screen is faster.
   */
  readonly soonest?: number;
}

/** When a picture was on the screen. */
export interface Shown {
  /** Which refresh it was, counted from the one that the first picture was drawn for. */
  readonly turn: number;
  /** The same as an instant, on the clock of the thread that drew it. */
  readonly at: number;
}

/** A stretch without a new picture that was longer than it should be. */
export interface Gap {
  /** When it ended, in seconds from the first picture. */
  readonly at: number;
  readonly ms: number;
  /**
   * The engine, where its own work round the gap was long enough to make it. Otherwise the browser, the system or another
   * program held the picture up.
   */
  readonly cause: 'engine' | 'system';
  /** Where the time went, by name, in milliseconds. */
  readonly doing: Readonly<Record<string, number>>;
}

export interface Smoothness {
  /** Of every hundred refreshes that should have shown a new picture, how many did. */
  readonly punctual: number;
  /** From one picture to the next, as they were shown. */
  readonly interval: Spread;
  /** From one picture to the next, as the browser asked for them. */
  readonly asked: Spread;
  /** How many gaps each of the two causes made. */
  readonly causes: Readonly<Record<Gap['cause'], number>>;
  /** The longest gaps of each cause, in the order in which they came. Where there are few, this is all of them. */
  readonly gaps: readonly Gap[];
}

/** So many gaps of each cause are told one by one. A slow laptop has thousands of them, and they are all alike. */
const TOLD = 100;

/**
 * When each of some pictures was on the screen. No browser tells this of a canvas, so it is worked out from what a
 * browser does. At each refresh it takes the newest picture that was handed over. It shows what it took in turn, each
 * at the first refresh after the chip was done with it, and never two at once.
 */
export function shown(pictures: readonly Drawn[], { refresh: length, soonest = 1 }: Rhythm): Shown[] {
  let [turn, before, last] = [0, pictures[0]?.refresh ?? 0, 0];
  const turns = pictures.map(({ refresh }) => {
    turn += Math.round((refresh - before) / length);
    before = refresh;
    return turn;
  });
  const taken = pictures.map(({ refresh, sent }, at) => {
    return (turns[at] ?? 0) + Math.floor((sent - refresh) / length);
  });
  // What the browser and the screen need beyond the least is the same for each picture.
  const beyond = soonest - 1;
  const seen = pictures.map(({ refresh, done }, at): Shown | undefined => {
    if (taken[at] === taken[at + 1]) return undefined;
    const drawnFor = turns[at] ?? 0;
    last = Math.max(last + 1, drawnFor + Math.max(1, Math.ceil((done - refresh) / length)));
    return { turn: last + beyond, at: refresh + (last + beyond - drawnFor) * length };
  });
  // What was on a picture that was never taken is first seen in the one that took its place.
  let next: Shown = { turn: 0, at: 0 };
  return seen
    .toReversed()
    .map((one) => {
      next = one ?? next;
      return next;
    })
    .toReversed();
}

export function smoothnessOf(pictures: readonly Drawn[], rhythm: Rhythm): Smoothness {
  const { refresh, every } = rhythm;
  const seen = shown(pictures, rhythm);
  const [first = { turn: 0, at: 0 }] = seen;
  const steps = seen.flatMap(({ turn, at }, picture) => {
    const step = turn - (seen[picture - 1]?.turn ?? turn);
    return step > 0 ? [{ picture, at, step }] : [];
  });
  if (steps.length === 0)
    throw new Error('Fewer than two pictures were shown, so no time lies between them.');

  // It is a gap from half a picture beyond the time that a picture has.
  const gaps = steps
    .filter(({ step }) => 2 * step >= 3 * every)
    .map(({ picture, at, step }): Gap => {
      const near = pictures.slice(Math.max(0, picture - 1), picture + 2);
      return { at: (at - first.at) / 1000, ms: step * refresh, ...whoseFault(near, step, rhythm) };
    });
  const by = (cause: Gap['cause']) => gaps.filter((gap) => gap.cause === cause);
  const longest = (cause: Gap['cause']) => {
    return by(cause)
      .sort((one, other) => other.ms - one.ms)
      .slice(0, TOLD);
  };
  const beat = ({ turn }: Shown) => Math.round((turn - first.turn) / every);
  return {
    punctual: (100 * new Set(seen.map(beat)).size) / (beat(seen.at(-1) ?? first) + 1),
    interval: spreadOf(steps.map(({ step }) => step * refresh)),
    asked: spreadOf(stepsIn(pictures.map((picture) => picture.refresh))),
    causes: { engine: by('engine').length, system: by('system').length },
    gaps: [...longest('engine'), ...longest('system')].sort((one, other) => one.at - other.at),
  };
}

/**
 * Who made a gap of so many refreshes, out of the pictures round it: the one before it, which may have kept the chip or
 * the thread busy, the one that ended it, and the one after it. The engine did only where its own work on one of them
 * was long enough for such a gap. A chip with room to spare slows itself down, until light work seems just too long.
 */
function whoseFault(
  near: readonly Drawn[],
  step: number,
  { refresh: length, every }: Rhythm,
): Pick<Gap, 'cause' | 'doing'> {
  const parts = near.map((picture, at) => {
    const { refresh, began, sent, done, leftOut, doings, chip } = picture;
    const waited = leftOut * every * length;
    const passed = at === 0 ? 0 : refresh - (near[at - 1]?.refresh ?? refresh) - waited - every * length;
    const late = {
      'refreshes that the browser left out': passed,
      'until the thread was free': began - refresh,
    };
    const own = { 'waiting for the chip': waited, ...doings, 'the chip': chip?.whole ?? done - sent };
    return {
      late: passed + began - refresh,
      ours: waited + (sent - began) + own['the chip'],
      doing: Object.fromEntries(Object.entries({ ...late, ...own }).filter(([, ms]) => ms > 0.05)),
    };
  });
  const [slowest] = parts.toSorted((one, other) => other.ours - one.ours);
  const enough = Math.max(every, step - every) * length;
  if (slowest && slowest.ours > enough) return { cause: 'engine', doing: slowest.doing };
  const [latest] = parts.toSorted((one, other) => other.late - one.late);
  return { cause: 'system', doing: latest?.doing ?? {} };
}

/** From each to the next. */
export function stepsIn(instants: readonly number[]): number[] {
  return instants.slice(1).map((instant, before) => instant - (instants[before] ?? instant));
}

import { fixPasses, type Pass } from '../../engine/gpu/passes.ts';
import type { PictureTimes } from '../../engine/gpu/timers.ts';
import { amount, type Bench } from './bench.ts';
import type { ChipTimes } from './pictures.ts';
import { type Spread, spreadOf } from './spread.ts';

/*
 * How long the chip needs for a piece of work. A chip with room to spare slows itself down to save power, until it is
 * busy for most of each picture. So the time that it takes over a light picture says little of what it can do. Here it
 * is given one load of work after another, with no regard to the screen, and the next load always waits already. A chip
 * that never rests goes at its full speed.
 */

/** Some work, so many times over. */
export type Work = (times: number) => readonly Pass[];

/** What the timer of the chip says, where there is one, and what the clock of the thread says of the same work. */
export interface Took {
  readonly ms?: Spread;
  readonly also: Readonly<Record<string, number>>;
}

/**
 * In one load a piece of work is done once, or twice, or four times and so on, until that takes the chip so many
 * milliseconds or more. Then the time is shared out, so it matters little that a timer is rounded.
 */
const LOAD = 20;
/** The most times that a piece of work is done in one load. With three passes it is as many as can be timed at once. */
const MOST = 128;
/** So many loads are handed over at once. The thread may be held up for as long as two of them, and the chip goes on. */
const WAITING = 3;
/** A chip that has rested is given so long to reach its full speed, before a load counts. */
const SETTLING = 1500;

/** So many loads are timed in a trial. A slow chip has done enough with fewer, once so long has passed. */
const [LOADS, FEWEST, LONG] = [150, 20, 10_000];
/** The same for one view of a scene. So many views are timed, or fewer once so long has passed in all. */
const [LOADS_A_VIEW, FEWEST_A_VIEW, LONG_FOR_A_VIEW] = [20, 3, 3000];
const [VIEWS, LONG_FOR_ALL] = [8, 20_000];

/** One load of work, and how it went. Times are in milliseconds, here and above. */
interface Load {
  /** How often the piece of work is done in it. */
  readonly times: number;
  /** Which view of a scene it shows. In a trial there is only one. */
  readonly view: number;
  /** When the thread heard that the chip was done with it, and how long that was after it heard of the last one. */
  end: number;
  step: number;
  /** What the timer of the chip says. It may be heard of a little later than the end. */
  timed?: PictureTimes;
}

/** A load that the timer of the chip tells of, and of the one before it too. */
interface Told extends Load {
  readonly timed: PictureTimes;
  /** How long the chip worked on it alone. */
  readonly whole: number;
  /** How long the chip did nothing for us before it. Below 0, it started on it before it was done with the last one. */
  readonly rest: number;
}

/** Times one piece of work, for a trial. */
export async function timeOne(bench: Bench, work: Work): Promise<Took> {
  const wanted = amount(bench, LOADS, 2);
  const { loads, counted } = await timeAtFullSpeed(bench, work, (counted, passed) => {
    return counted >= (passed > LONG ? FEWEST : wanted) || passed > 2 * LONG;
  });
  const each = counted.slice(0, wanted).map(({ whole, times }) => whole / times);
  const middle = (some: readonly number[]) => spreadOf(some).middle;
  return {
    ...(each.length > 0 && { ms: spreadOf(each) }),
    also: {
      'ms by the clock of the thread': middle(eachByThread(loads)),
      'how often the work was done at once': loads.at(-1)?.times ?? 0,
      // A chip that had not yet settled, or that grew too hot, took longer at one end than at the other.
      ...(each.length > 0 && {
        'ms when the timing began': middle(each.slice(0, 10)),
        'ms when the timing ended': middle(each.slice(-10)),
      }),
    },
  };
}

/**
 * How long the chip needs for one whole picture, at some views along the way through a scene. `look` turns the eye to the
 * view at a share of that way. Without a timer on the chip there is no answer.
 */
export async function timeScene(
  bench: Bench,
  passes: readonly Pass[],
  look: (share: number) => void,
): Promise<Spread | undefined> {
  const views = amount(bench, VIEWS, 2);
  // Five is prime to their number, so the first few already lie all along the way.
  const needed = await timeViews(bench, passes, views, (view) => look((((5 * view) % views) + 0.5) / views));
  return needed && spreadOf(needed.map(({ whole }) => whole));
}

/** What the chip needs for one picture at its full speed, and which view the picture shows. */
export interface Needed extends ChipTimes {
  readonly view: number;
}

/**
 * What the chip needs for whole pictures at some views of a scene, which are counted from 0. `look` turns the eye to one
 * of them. A slow laptop gets no further than the first few. Without a timer on the chip there is no answer.
 */
export async function timeViews(
  bench: Bench,
  passes: readonly Pass[],
  views: number,
  look: (view: number) => void,
): Promise<readonly Needed[] | undefined> {
  if (!bench.chip.about.hasTimer) return undefined;
  const wanted = amount(bench, LOADS_A_VIEW, 2);
  let [view, before, since] = [0, 0, SETTLING];
  look(view);
  const isEnough = (counted: number, passed: number) => {
    if (passed > LONG_FOR_ALL) return true;
    if (counted - before < (passed - since > LONG_FOR_A_VIEW ? FEWEST_A_VIEW : wanted)) return false;
    if (view + 1 === views) return true;
    // The loads that wait already still show the last view. As many of this one will come after the next turn.
    view += 1;
    look(view);
    [before, since] = [counted, passed];
    return false;
  };
  const { counted } = await timeAtFullSpeed(bench, again(...passes), isEnough, () => view);
  return counted.map((load) => {
    const [{ view, whole, times }, added] = [load, addedBy(load)];
    const share = (pass: number) => sumOf(added.filter((_, at) => at % passes.length === pass)) / times;
    return {
      view,
      whole: whole / times,
      passes: Object.fromEntries(passes.map(({ name }, pass) => [name, share(pass)])),
    };
  });
}

/**
 * What each pass adds to a load, in the order of the work. Where the chip started on the load before it was done with the
 * last one, no moment counts for two. So that much is taken off the passes that came first.
 */
function addedBy({ timed, rest }: Told): number[] {
  let shared = Math.max(0, -rest);
  return Object.values(timed.passes).map((ms) => {
    const taken = Math.min(ms, shared);
    shared -= taken;
    return ms - taken;
  });
}

/**
 * Times a piece of work on a chip that never rests. `isEnough` is asked after each load, with how many count by now and
 * how many milliseconds have passed. Gives back all loads since the chip was given time to settle, and those of them that
 * count. Without a timer on the chip there are none of these.
 */
async function timeAtFullSpeed(
  bench: Bench,
  work: Work,
  isEnough: (counted: number, passed: number) => boolean,
  viewNow?: () => number,
): Promise<{ readonly loads: readonly Load[]; readonly counted: readonly Told[] }> {
  const { chip, isTiny } = bench;
  const { hasTimer } = chip.about;
  const settling = isTiny ? 0 : SETTLING;
  const from = performance.now();
  const enough = (loads: readonly Load[]) => {
    const passed = performance.now() - from;
    if (!hasTimer) return passed > 1.5 * settling;
    return isEnough(countedIn(loads, from + settling, settling).length, passed);
  };
  const all = await keepBusy(bench, work, enough, viewNow);
  const loads = all.filter(({ end }) => end >= from + settling);
  if (!hasTimer) return { loads, counted: [] };

  const told = toldOf(all);
  if (2 * told.length < all.length) {
    throw new Error(`The timer of the chip told a time for ${told.length} of ${all.length} loads only.`);
  }
  const counted = countedIn(all, from + settling, settling);
  if (counted.length === 0) {
    const rested = told.filter(hasRested);
    const middle = (ms: readonly number[]) => spreadOf(ms).middle.toFixed(1);
    throw new Error(
      'Again and again the chip had nothing to do, or it worked for another program: ' +
        `before ${rested.length} of ${told.length} loads, for ${middle(rested.map(({ rest }) => rest))} ms in the ` +
        `middle case, where a load takes it ${middle(told.map(({ whole }) => whole))} ms. ` +
        'So nobody knows how fast it went, and no number is given.',
    );
  }
  // A tiny run has too little work for two readings of it to agree.
  if (!isTiny) {
    compareClocks(countedIn(all, from, 0));
    compareRepeats(counted);
  }
  return { loads, counted };
}

/**
 * How often a piece of work has to be done to keep the chip at it for about so many milliseconds, once the chip goes at
 * its full speed.
 */
export async function timesToFill(bench: Bench, work: Work, ms: number): Promise<number> {
  if (bench.isTiny) return 1;
  const from = performance.now();
  const loads = await keepBusy(bench, work, () => performance.now() - from > 2 * SETTLING);
  // A chip that has not settled takes longer, and so does one whose thread is held up. So the shortest time is right.
  const each = Math.min(...eachByThread(loads));
  return Math.min(MOST, Math.max(1, Math.round(ms / each)));
}

/** The loads that the timer of the chip tells of. */
function toldOf(loads: readonly Load[]): Told[] {
  return loads.flatMap((load, at) => {
    const [own, last] = [load.timed, loads[at - 1]?.timed];
    if (own === undefined || last === undefined) return [];
    // Some chips start on a load before they are done with the last one. No moment counts for two.
    const whole = own.until - Math.max(own.from, last.until);
    return [{ ...load, timed: own, whole, rest: own.from - last.until }];
  });
}

/** Whether the chip had nothing to do before a load, for so long that it may have slowed itself down. */
function hasRested({ whole, rest }: Told): boolean {
  return rest > 0.1 * whole;
}

/**
 * The loads that count, from an instant on. Where the thread was held up for too long the chip had nothing to do. Then
 * no load counts until it has had some time to settle again.
 */
function countedIn(loads: readonly Load[], from: number, settling: number): Told[] {
  let settled = from;
  return toldOf(loads).filter((load) => {
    if (hasRested(load)) settled = Math.max(settled, load.end + settling);
    return load.end >= settled;
  });
}

/**
 * Hands one load of the same work over after another, with no regard to the screen, so that the next one always waits
 * already. How much work is in a load is fitted as it goes. `isEnough` is asked after each, with all the loads that the
 * chip is done with. `viewNow` tells which view the next one shows.
 */
async function keepBusy(
  { chip, screen, format, isTiny }: Bench,
  work: Work,
  isEnough: (loads: readonly Load[]) => boolean,
  viewNow = () => 0,
): Promise<Load[]> {
  const { device } = chip;
  const { width, height } = screen.canvas;
  // It stands in for the screen, so that a pass onto the screen has as much to do here.
  const nowhere = device.createTexture({
    label: 'nowhere',
    size: [width, height],
    format,
    usage: GPUTextureUsage.RENDER_ATTACHMENT,
  });
  /** Fixes the passes of a load. Gives back what hands one over, and waits until the chip is done with it. */
  const fixLoad = (times: number) => {
    const handedOver: Load[] = [];
    const draw = fixPasses(chip, work(times), (timed) => {
      const load = handedOver[timed.picture - 1];
      if (load) load.timed = timed;
    });
    return async () => {
      const load: Load = { times, view: viewNow(), end: 0, step: 0 };
      handedOver.push(load);
      draw(nowhere);
      await device.queue.onSubmittedWorkDone();
      load.end = performance.now();
      return load;
    };
  };
  // Each of these has timers of its own, and some chips have room for a few dozen only. So they are kept and used again.
  const fixed = new Map<number, () => Promise<Load>>();
  // What a lost chip is given is over at once. Without this the thread would go on for ever, and do nothing else.
  const lost = device.lost.then(({ message }) => {
    throw new Error(`The chip was lost. ${message}`);
  });

  const from = performance.now();
  const loads: Load[] = [];
  const waiting: Promise<Load>[] = [];
  const hear = async (next: Promise<Load>) => {
    const load = await Promise.race([next, lost]);
    load.step = load.end - (loads.at(-1)?.end ?? from);
    loads.push(load);
  };
  let times = 1;
  do {
    const handOver = fixed.get(times) ?? fixLoad(times);
    fixed.set(times, handOver);
    while (waiting.length < WAITING) waiting.push(handOver());
    for (const next of waiting.splice(0, 1)) await hear(next);
    const [each = LOAD] = eachByThread(loads.slice(-WAITING));
    if (!isTiny) times = timesInLoad(each);
  } while (!isEnough(loads));
  for (const next of waiting) await hear(next);
  nowhere.destroy();
  return loads;
}

/** How often a piece of work is done in one load, where each time takes the chip so many milliseconds. */
function timesInLoad(each: number): number {
  return Math.min(MOST, 2 ** Math.max(0, Math.ceil(Math.log2(LOAD / each))));
}

/** What one piece of work took in some loads, by the clock of the thread. */
function eachByThread(loads: readonly Load[]): number[] {
  const done = together(loads, ({ times }) => times);
  return together(loads, ({ step }) => step).map((ms, at) => ms / (done[at] ?? 1));
}

/** The thread may hear of several loads at one moment, so its time for a single one says nothing. For so many it does. */
const TOGETHER = 10;

/** The average over each ten loads that followed on each other, or over all where there are fewer. */
function together<Some extends Load>(loads: readonly Some[], of: (load: Some) => number): number[] {
  const some = Math.min(TOGETHER, loads.length);
  return loads.slice(some - 1).map((_, at) => sumOf(loads.slice(at, at + some).map(of)) / some);
}

function sumOf(numbers: readonly number[]): number {
  return numbers.reduce((sum, number) => sum + number, 0);
}

/** Below so many milliseconds the clock of the thread sees mostly the asking, and not the work. */
const TOO_LITTLE = 3;

/**
 * Holds the timer of the chip against the clock of the thread, for the same loads on a chip that never rests. The clock
 * of the thread sees the asking as well. Beyond that the two agree, or one of them is wrong.
 */
function compareClocks(loads: readonly Told[]): void {
  const wholes = together(loads, ({ whole }) => whole);
  const long = together(loads, ({ step }) => step).flatMap((byThread, at) => {
    return byThread < TOO_LITTLE ? [] : [{ byThread, byTimer: wholes[at] ?? 0 }];
  });
  if (long.length === 0) return;
  const share = spreadOf(long.map(({ byTimer, byThread }) => byTimer / byThread)).middle;
  if (share > 0.65 && share < 1.5) return;
  const ms = spreadOf(long.map(({ byThread }) => byThread)).middle;
  throw new Error(
    `The timer of the chip says ${(share * ms).toFixed(2)} ms, and the clock of the thread says ` +
      `${ms.toFixed(2)} ms for the same work. One of the two is wrong, so no number is given.`,
  );
}

/**
 * Holds the passes of one piece of work against its share of the time of a load. A driver may notice that what is drawn
 * is drawn over by the next, and leave it out. The time would then be shared out over work that was never done.
 */
function compareRepeats(loads: readonly Told[]): void {
  const share = spreadOf(loads.map(({ whole, times }) => whole / times)).middle;
  const passes = loads.map(({ timed }) => Object.values(timed.passes));
  const count = (passes[0]?.length ?? 0) / (loads[0]?.times ?? 1);
  const each = Array.from({ length: count }, (_, pass) => {
    return spreadOf(passes.flatMap((ms) => ms.filter((_, at) => at % count === pass))).middle;
  });
  if (sumOf(each) > 0.3 * share) return;
  throw new Error(
    `Most passes took ${sumOf(each).toFixed(3)} ms where their share of a load is ${share.toFixed(3)} ms. ` +
      'The chip has left some of them out, so no number is given.',
  );
}

/** Some passes so many times over, each time under names of their own. */
export function again(...passes: readonly Pass[]): Work {
  return (times) => {
    return Array.from({ length: times }, (_, at) => {
      return passes.map((pass) => ({ ...pass, name: `${pass.name} ${at + 1}` }));
    }).flat();
  };
}

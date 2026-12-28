import type { Chip } from '../../engine/gpu/chip.ts';
import { fixPasses, type Pass } from '../../engine/gpu/passes.ts';
import type { Bench } from './bench.ts';
import { film } from './film.ts';
import { type Spread, spreadOf } from './spread.ts';

/* How long the chip takes over one piece of work. */

/** The work, so many times over in one picture. */
export type Work = (times: number) => readonly Pass[];

/** What the timer of the chip says, where there is one, and what the clock of the thread says of the same work. */
export interface Took {
  readonly ms?: Spread;
  readonly also: Readonly<Record<string, number>>;
}

/**
 * A chip slows down when it has little to do, and its timer is rounded. So the work is done again and again in each
 * picture until it fills most of the time that a picture has, and the time is shared out. In milliseconds.
 */
const LOAD = 12;
/** The most times that one piece of work is done in a picture. */
const MOST = 64;
/** The chip is kept busy for so long to find how much it takes, and then to hold its timer against, in milliseconds. */
const [TRY, BUSY] = [100, 400];
/** So many pictures are timed. A slow chip has done enough with fewer, once so many milliseconds have passed. */
const [PICTURES, FEWEST, LONG] = [150, 20, 10_000];

export async function timeOne(bench: Bench, work: Work): Promise<Took> {
  const { chip, isTiny } = bench;
  const times = await timesToFill(bench, work, LOAD);
  const busy = await keepBusy(chip, work(times), isTiny ? 0 : BUSY);
  const also = { 'ms by the clock of the thread, with the chip kept busy': busy / times };
  if (!chip.about.hasTimer) return { also };

  const from = performance.now();
  const pictures = await film(bench, {
    passes: work(times),
    waiting: 1,
    warm: isTiny ? 0 : 10,
    enough: (drawn) =>
      drawn >= (isTiny ? 2 : PICTURES) || (drawn >= FEWEST && performance.now() - from > LONG),
  });
  const timed = pictures.flatMap(({ chip }) => (chip ? [chip] : []));
  if (2 * timed.length < pictures.length) {
    throw new Error(
      `The timer of the chip told a time for ${timed.length} of ${pictures.length} pictures only.`,
    );
  }
  const whole = spreadOf(timed.map(({ whole }) => whole));
  // A tiny run has too little work for two readings of it to agree.
  if (!isTiny) {
    compareClocks(whole.middle, busy);
    compareRepeats(
      spreadOf(timed.flatMap(({ passes }) => Object.values(passes))).middle,
      whole.middle / times,
    );
  }
  return { ms: sharedOut(whole, times), also };
}

/** How often a piece of work has to be done to keep the chip at it for so many milliseconds in each picture. */
export async function timesToFill({ chip, isTiny }: Bench, work: Work, ms: number): Promise<number> {
  let times = 1;
  // What little work takes is mostly the asking for it. So the answer is tried, and mended twice.
  for (let round = 0; round < 3 && !isTiny; round += 1) {
    const took = await keepBusy(chip, work(times), TRY);
    times = Math.min(MOST, Math.max(1, Math.round((times * ms) / took)));
  }
  return times;
}

/**
 * Has the chip do the same passes again and again, with no regard to the screen, and gives back how long it took over
 * them once, by the clock of the thread. The next work always waits already, so the chip never rests.
 */
async function keepBusy(
  { device, about, ...chip }: Chip,
  passes: readonly Pass[],
  ms: number,
): Promise<number> {
  const nowhere = device.createTexture({
    label: 'nowhere',
    size: [1, 1],
    format: 'rgba8unorm',
    usage: GPUTextureUsage.RENDER_ATTACHMENT,
  });
  const draw = fixPasses({ ...chip, device, about: { ...about, hasTimer: false } }, passes, () => {});
  const once = () => {
    draw(nowhere);
    return device.queue.onSubmittedWorkDone();
  };
  const ends: number[] = [];
  let running = once();
  for (const from = performance.now(); ends.length < 3 || performance.now() - from < ms; ) {
    const next = once();
    await running;
    ends.push(performance.now());
    running = next;
  }
  await running;
  nowhere.destroy();
  const [first = 0] = ends;
  return (performance.now() - first) / ends.length;
}

/** Below so many milliseconds the clock of the thread sees mostly the asking, and not the work. */
const TOO_LITTLE = 3;

/**
 * Holds the timer of the chip against the clock of the thread. A chip that is not kept busy runs more slowly, and the
 * clock of the thread sees the asking as well. Beyond that the two agree, or one of them is wrong.
 */
export function compareClocks(byTimer: number, byThread: number): void {
  if (byThread < TOO_LITTLE || (byTimer > 0.6 * byThread && byTimer < 4 * byThread)) return;
  throw new Error(
    `The timer of the chip says ${byTimer.toFixed(2)} ms, and the clock of the thread says ` +
      `${byThread.toFixed(2)} ms for the same work. One of the two is wrong, so no number is given.`,
  );
}

/**
 * Holds one pass of many that are alike against its share of the time of all. A driver may notice that what a pass
 * draws is drawn over by the next, and leave it out. The time would then be shared out over work that was never done.
 */
export function compareRepeats(onePass: number, share: number): void {
  if (onePass > 0.3 * share) return;
  throw new Error(
    `Most passes took ${onePass.toFixed(3)} ms where their share of the picture is ${share.toFixed(3)} ms. ` +
      'The chip has left some of them out, so no number is given.',
  );
}

function sharedOut({ count, middle, p95, p99, most }: Spread, times: number): Spread {
  return { count, middle: middle / times, p95: p95 / times, p99: p99 / times, most: most / times };
}

/** The same work so many times over, each time under a name of its own. */
export function again(pass: (name: string) => Pass, name: string): Work {
  return (times) => Array.from({ length: times }, (_, at) => pass(`${name} ${at + 1}`));
}

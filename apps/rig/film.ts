import { fixPasses, type Pass } from '../../engine/gpu/passes.ts';
import type { PictureTimes } from '../../engine/gpu/timers.ts';
import { everyRefresh } from '../../engine/run/loop.ts';
import type { Bench } from './bench.ts';
import type { ChipTimes, Drawn } from './pictures.ts';

/** Does some work in the thread of the engine, and writes down under a name how long it took. */
export type Doing = <Done>(what: string, work: () => Done) => Done;

export interface Filming {
  /** The passes of each picture. */
  readonly passes: readonly Pass[];
  /** Whether there are enough pictures, asked before each one with how many there are. */
  readonly enough: (drawn: number) => boolean;
  /** So many pictures are drawn first and not given back, because the browser and the chip have to get going. */
  readonly warm?: number;
  /**
   * What else the engine does in its thread for a picture, before it hands the picture over. Pictures are counted from
   * 0, and the ones that are not given back have numbers below that.
   */
  readonly before?: (picture: number, doing: Doing) => void;
}

/**
 * How many pictures may wait for the chip at once. While so many wait, no new one is drawn. With fewer than two the chip
 * would rest whenever a picture takes it a little longer than a refresh, and so slow itself down.
 */
const WAITING = 2;
/** How long the last times may take to arrive after the last picture, in milliseconds. */
const LAST_TIMES = 250;

/** Draws one picture after another at the rhythm of the bench, and gives back how each went. */
export async function film(
  bench: Pick<Bench, 'chip' | 'screen' | 'rhythm'>,
  filming: Filming,
): Promise<Drawn[]> {
  const { chip, screen, rhythm } = bench;
  const { passes, enough, warm = 0, before } = filming;
  const times = new Map<number, PictureTimes>();
  const pictures: Omit<Drawn, 'chip'>[] = [];
  const drawPicture = fixPasses(chip, passes, (timed) => times.set(timed.picture, timed));
  let doings: Record<string, number> = {};
  const doing: Doing = (what, work) => {
    const from = performance.now();
    try {
      return work();
    } finally {
      doings[what] = (doings[what] ?? 0) + performance.now() - from;
    }
  };

  await new Promise<void>((finish, fail) => {
    let [turn, due, handedOver, inFlight, leftOut] = [0, 0, 0, 0, 0];
    let last: number | undefined;
    let isOver = false;
    const loop = everyRefresh((refresh) => {
      const began = performance.now();
      // The browser may leave a refresh out. So the refreshes are counted by the clock, and not by the calls.
      turn += Math.round((refresh - (last ?? refresh)) / rhythm.refresh);
      last = refresh;
      if (turn < due) return;
      due = (Math.floor(turn / rhythm.every) + 1) * rhythm.every;
      isOver ||= enough(handedOver - warm);
      if (isOver && inFlight === 0) end(finish);
      if (isOver) return;
      if (inFlight >= WAITING) {
        leftOut += 1;
        return;
      }
      try {
        draw(refresh, began);
      } catch (error) {
        end(() => fail(error));
      }
    });
    // Without its chip the loop would go on for ever, under whatever the same thread does next.
    void chip.device.lost.then(({ message }) => end(() => fail(new Error(`The chip was lost. ${message}`))));

    function draw(refresh: number, began: number): void {
      const picture = handedOver;
      before?.(picture - warm, doing);
      doing('drawing', () => drawPicture(screen.getCurrentTexture()));
      const own = { refresh, began, sent: performance.now(), leftOut, doings };
      [doings, leftOut] = [{}, 0];
      handedOver += 1;
      inFlight += 1;
      void chip.device.queue.onSubmittedWorkDone().then(() => {
        inFlight -= 1;
        pictures[picture] = { ...own, done: performance.now() };
      });
    }

    function end(then: () => void): void {
      loop.stop();
      then();
    }
  });
  for (const end = performance.now() + LAST_TIMES; chip.about.hasTimer && performance.now() < end; ) {
    if (times.has(pictures.length)) break;
    await new Promise((later) => setTimeout(later, 10));
  }
  return pictures.slice(warm).map((drawn, at) => {
    // The passes count their pictures from 1.
    const worked = workOn(warm + at + 1, times);
    return worked ? { ...drawn, chip: worked } : drawn;
  });
}

/**
 * How long the chip worked on a picture. Some chips start on a picture before they are done with the last one. Only the
 * time after the last one counts then, so that no moment counts for two pictures.
 */
function workOn(picture: number, times: ReadonlyMap<number, PictureTimes>): ChipTimes | undefined {
  const [own, last] = [times.get(picture), times.get(picture - 1)];
  if (own === undefined || (last === undefined && picture > 1)) return undefined;
  const whole = own.until - Math.max(own.from, last?.until ?? own.from);
  return whole < 0 ? undefined : { whole, passes: own.passes };
}

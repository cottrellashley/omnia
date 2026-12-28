import { openChip } from '../../engine/gpu/chip.ts';
import type { Start } from '../../engine/run/threads.ts';
import { FILMS, type FilmName } from '../look/films.ts';
import { type ChipSeen, seeChip } from './about.ts';
import { type Bench, openScreen } from './bench.ts';
import { fromShared, type Stretch } from './clock.ts';
import { play } from './journeys/films.ts';
import plain from './journeys/plain.yaml?raw';
import { type Ridden, ride } from './journeys/ride.ts';
import { journeyIn } from './journeys/way.ts';
import { loseChip } from './lost.ts';
import type { Rhythm } from './pictures.ts';
import { ground } from './trials/ground.ts';
import { held } from './trials/held.ts';
import { pixel } from './trials/pixel.ts';
import { sending } from './trials/sending.ts';
import { shaders } from './trials/shaders.ts';
import { copies, filling, gas, heights } from './trials/shapes.ts';
import type { Readings, Trial, TrialName } from './trials/trial.ts';
import { unpacking } from './trials/unpacking.ts';

/** The trials that run in the thread that drives the chip. The page itself runs the one of a first picture. */
const TRIALS = {
  filling,
  copies,
  gas,
  heights,
  sending,
  shaders,
  pixel,
  unpacking,
  ground,
  held,
} satisfies Record<Exclude<TrialName, 'first'>, Trial>;

/** What each thing that the page can ask for gives back. */
export interface Answers extends Record<keyof typeof TRIALS, Readings>, Record<FilmName, Ridden> {
  readonly 'the chip': ChipSeen;
  readonly 'the journey': Ridden;
  /** From having a chip again to having the picture again, in milliseconds. */
  readonly 'a lost chip': number;
}

export type Task = keyof Answers;

/** Something to do. A thread is given one of these, and then no other. */
export interface Asked {
  readonly task: Task;
  readonly rhythm: Rhythm;
  readonly isTiny: boolean;
}

/** What the page says to the thread that draws. An instant that goes from one to the other is a shared one. */
export type ToThread =
  | Asked
  /** An input came at this instant. */
  | { readonly input: number }
  /** The thread of the page was kept busy, as it was asked to be. */
  | { readonly held: Stretch }
  /** Nobody waits for the answer any more. */
  | { readonly giveUp: true };

/** What the thread says to the page. */
export type ToPage =
  { readonly did: Answers[Task] } | { readonly failed: string } | { readonly holdPage: number };

/** Does the one thing that the page asks. The same code runs in a worker and in the page. */
export function serve({ canvas, port }: Start): void {
  const givenUp = new AbortController();
  const inputs: number[] = [];
  let wasHeld = (_: Stretch) => {};
  const tell = (message: ToPage) => port.postMessage(message);
  const holdPage = (ms: number) => {
    tell({ holdPage: ms });
    return new Promise<Stretch>((answer) => {
      wasHeld = answer;
    });
  };
  port.onmessage = ({ data }: MessageEvent<ToThread>) => {
    if ('input' in data) inputs.push(fromShared(data.input));
    else if ('held' in data) wasHeld([fromShared(data.held[0]), fromShared(data.held[1])]);
    else if ('giveUp' in data) givenUp.abort();
    else {
      const { task, rhythm, isTiny } = data;
      const answer: Promise<Answers[Task]> =
        task === 'a lost chip'
          ? loseChip(canvas, givenUp.signal)
          : onBench(canvas, { inputs, rhythm, isTiny, holdPage }, givenUp.signal, (bench) =>
              workOf(task, bench),
            );
      void answer.then(
        (did) => tell({ did }),
        (error) => tell({ failed: error instanceof Error ? error.message : String(error) }),
      );
    }
  };
}

function workOf(task: Exclude<Task, 'a lost chip'>, bench: Bench): Promise<Answers[Task]> {
  if (task === 'the chip') return seeChip(bench);
  if (task === 'the journey') return ride(bench, journeyIn(plain));
  return isFilm(task) ? play(bench, task) : TRIALS[task](bench);
}

function isFilm(task: Task): task is FilmName {
  return FILMS.some((film) => film === task);
}

/** Opens a chip for one task alone, so that nothing of the task before is left on it. */
export async function onBench<Answer>(
  canvas: Start['canvas'],
  given: Pick<Bench, 'inputs' | 'rhythm' | 'isTiny' | 'holdPage'>,
  givenUp: AbortSignal,
  work: (bench: Bench) => Promise<Answer>,
): Promise<Answer> {
  const chip = await openChip();
  const { device } = chip;
  const wrong: string[] = [];
  device.addEventListener('uncapturederror', ({ error }) => wrong.push(error.message));
  // Whatever still draws stops when it loses its chip.
  givenUp.addEventListener('abort', () => device.destroy());
  try {
    givenUp.throwIfAborted();
    const answer = await work({ ...given, chip, ...openScreen(chip, canvas) });
    // The chip tells of a mistake no later than of the work that comes after it.
    await device.queue.onSubmittedWorkDone();
    if (wrong.length > 0) throw new Error(`The chip was asked for something wrong. ${wrong[0]}`);
    return answer;
  } finally {
    device.destroy();
  }
}

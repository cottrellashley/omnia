import { startInPage, startInWorker, type Thread } from '../../engine/run/threads.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { FILMS, type FilmName } from '../look/films.ts';
import { type Stretch, toShared } from './clock.ts';
import type { FirstTold } from './first/page.ts';
import { framed, within } from './frames.ts';
import Hand from './hand.ts?worker&inline';
import { seeBrowser, seeRhythm, seeSoonest } from './machine.ts';
import { HEAD, type JourneyRead, type Numbers, type TrialRead } from './numbers.ts';
import type { Rhythm } from './pictures.ts';
import { spreadOf } from './spread.ts';
import { type Answers, serve, type Task, type ToPage, type ToThread } from './thread.ts';
import { type Readings, TRIALS } from './trials/trial.ts';
import { changedRhythm, tooSmall, watchOver, wrongRhythm } from './watch.ts';
import RigWorker from './worker.ts?worker&inline';

/** What a run is given by the page that it runs in. */
export interface Wanted {
  readonly laptop: string;
  readonly engine: string;
  readonly isTiny: boolean;
  /** The names of the only steps to run. With none given, every step runs. */
  readonly only: readonly string[];
  /** Where on the page the pictures are shown. */
  readonly stage: HTMLElement;
  /** Is told of each step before it starts. */
  readonly tell: (step: Step) => void;
}

export interface Step {
  /** Which step it is, counted from 1, and how many there are. */
  readonly at: number;
  readonly of: number;
  readonly doing: string;
  readonly thread: Thread;
}

/** What every step is given. */
interface Place extends Pick<Wanted, 'stage' | 'isTiny'> {
  readonly rhythm: Rhythm;
}

/** One thing that is measured, once from each of some threads. */
interface Work {
  readonly name: string;
  readonly doing: string;
  readonly threads: readonly Thread[];
  readonly run: (thread: Thread) => Promise<unknown>;
}

/** Plain shapes are drawn once with the chip driven from a worker, and once from the page. */
const THREADS = ['worker', 'page'] as const satisfies readonly Thread[];
/** The chip rests for so long before each step, in milliseconds. */
const REST = 1000;
/** A step that takes longer than this hangs, and so does a page in a frame, in milliseconds. */
const [PATIENCE, PATIENCE_FOR_FIRST] = [240_000, 60_000];
/** So many first pictures are made. A slow laptop has done enough with fewer, once so many milliseconds have passed. */
const [STARTS, FEWEST, LONG] = [20, 8, 40_000];

/** What the page says while it plays a film. */
const PLAYING: Readonly<Record<FilmName, string>> = {
  town: 'The town, with its ink at the size of the screen',
  'town-enlarged': 'The town, drawn small and enlarged',
  cloud: 'The cloud of the Sun',
};

/** Does the whole run, one step after another, and gathers what was read. A step that fails does not end it. */
export async function run({ laptop, engine, isTiny, only, stage, tell }: Wanted): Promise<Numbers> {
  const begun = new Date();
  const refreshes = isTiny ? 10 : 120;
  const { refresh, every } = await seeRhythm(refreshes);
  const soonest = await seeSoonest(stage, refresh);
  const rhythm: Rhythm = { refresh, every, ...(soonest !== undefined && { soonest }) };
  const place: Place = { stage, isTiny, rhythm };
  const screen = { ...sizeOf(stage), ratio: devicePixelRatio, ...rhythm };
  // Some browsers cannot draw from a worker. If the page cannot either, there is nothing to measure.
  const { chip, engineThread } = await ask(place, 'the chip', 'worker').then(
    (seen) => ({ chip: seen, engineThread: 'worker' as const }),
    async () => ({ chip: await ask(place, 'the chip', 'page'), engineThread: 'page' as const }),
  );

  const trials: TrialRead[] = [];
  const journeys: JourneyRead[] = [];
  const lost: { thread: Thread; ms: number }[] = [];
  /** Plays one journey. What it told is kept, even where the timing at its end gave no number. */
  const goThrough = async (journey: 'the journey' | FilmName, thread: Thread) => {
    const { trouble, ...ride } = await ask(place, journey, thread);
    journeys.push({ thread, ...ride });
    if (trouble !== undefined) throw new Error(trouble);
  };
  const works: readonly Work[] = [
    ...TRIALS.map((trial) => ({
      name: trial,
      doing: limits.trials[trial].trial,
      threads: THREADS,
      async run(thread: Thread) {
        const readings = await (trial === 'first' ? firstPictures(place, thread) : ask(place, trial, thread));
        trials.push({ trial, thread, ...readings });
      },
    })),
    {
      name: 'journey',
      doing: 'A journey over a plain field',
      threads: THREADS,
      run: (thread) => goThrough('the journey', thread),
    },
    // A film takes a minute, so each is played once, from where the engine draws.
    ...FILMS.map((film) => ({
      name: film,
      doing: PLAYING[film],
      threads: [engineThread],
      run: (thread: Thread) => goThrough(film, thread),
    })),
    {
      name: 'lost',
      doing: 'Losing the chip, and getting it back',
      threads: THREADS,
      run: async (thread) => lost.push({ thread, ms: await ask(place, 'a lost chip', thread) }),
    },
  ];
  const steps = works
    .filter(({ name }) => only.length === 0 || only.includes(name))
    .flatMap((work) => work.threads.map((thread) => ({ ...work, thread })));
  const troubles: string[] = [];
  const watch = await watchOver();
  for (const [at, { doing, thread, run }] of steps.entries()) {
    tell({ at: at + 1, of: steps.length, doing, thread });
    if (!isTiny) await new Promise((rested) => setTimeout(rested, REST));
    try {
      await run(thread);
    } catch (error) {
      troubles.push(
        `${doing}, drawn from ${wordsFor(thread)}: ${error instanceof Error ? error.message : error}`,
      );
    }
  }
  watch.stop();
  const whole = { width: window.screen.width, height: window.screen.height };
  const disturbed = [
    ...watch.seen,
    wrongRhythm(rhythm),
    changedRhythm(rhythm, await seeRhythm(refreshes)),
    tooSmall({ width: stage.clientWidth, height: stage.clientHeight }, whole),
  ];

  const { vendor, architecture, description, isSoftware, hasTimer, timerStep, offers } = chip;
  return {
    ...HEAD,
    laptop,
    begun: begun.toISOString(),
    lasted: (Date.now() - begun.getTime()) / 1000,
    engine,
    size: isTiny ? 'tiny' : 'full',
    browser: await seeBrowser(),
    screen,
    chip: {
      ...{ vendor, architecture, description },
      ...(isSoftware !== undefined && { software: isSoftware }),
      timer: hasTimer,
      ...(timerStep && { step: timerStep }),
      ...offers,
    },
    trials,
    journeys,
    lost,
    troubles,
    disturbed: disturbed.filter((words) => words !== undefined),
  };
}

export function wordsFor(thread: Thread): string {
  return thread === 'worker' ? 'a worker' : 'the page';
}

/** Has a thread of its own do one task, on a canvas of its own. */
async function ask<Name extends Task>(place: Place, task: Name, thread: Thread): Promise<Answers[Name]> {
  const { stage, rhythm, isTiny } = place;
  const canvas = document.createElement('canvas');
  stage.replaceChildren(canvas);
  Object.assign(canvas, sizeOf(stage));
  const worker = thread === 'worker' ? new RigWorker() : undefined;
  const port = worker ? startInWorker(canvas, worker) : startInPage(canvas, serve);
  const say = (message: ToThread) => port.postMessage(message);
  const hand = task === 'the journey' ? new Hand() : undefined;
  // What a hand does reaches the engine through the page, and waits where the page is busy.
  hand?.addEventListener('message', ({ data }: MessageEvent<number>) => say({ input: data }));
  try {
    return await within(
      PATIENCE,
      new Promise((answer, fail) => {
        worker?.addEventListener('error', ({ message }) => {
          fail(new Error(message ? `The worker broke. ${message}` : 'The worker did not start.'));
        });
        port.onmessage = ({ data }: MessageEvent<ToPage>) => {
          if ('holdPage' in data) say({ held: hold(data.holdPage) });
          else if ('failed' in data) fail(new Error(data.failed));
          else answer(data.did as Answers[Name]);
        };
        say({ task, rhythm, isTiny });
      }),
    );
  } finally {
    // A worker can be ended from outside. What runs in the page has to end itself, or it would go on under the next step.
    say({ giveUp: true });
    worker?.terminate();
    hand?.terminate();
    canvas.remove();
  }
}

/** Opens the page that makes a first picture from nothing, again and again. */
async function firstPictures(place: Place, thread: Thread): Promise<Readings> {
  const { stage, isTiny } = place;
  const starts: FirstTold[] = [];
  const from = performance.now();
  while (starts.length < (isTiny ? 1 : STARTS)) {
    if (starts.length >= FEWEST && performance.now() - from > LONG) break;
    starts.push(await framed<FirstTold>(stage, 'first/', { ...place, thread }, PATIENCE_FOR_FIRST));
    // The browser clears the last frame away before the next one is opened.
    if (!isTiny) await new Promise((cleared) => setTimeout(cleared, 200));
  }
  return {
    ms: spreadOf(starts.map(({ whole, line }) => whole - line)),
    also: { 'ms with the time of the line, for 95%': spreadOf(starts.map(({ whole }) => whole)).p95 },
  };
}

/** Keeps the thread of the page busy, as a slow program on top of the engine would. */
function hold(ms: number): Stretch {
  const from = performance.now();
  while (performance.now() < from + ms);
  return [toShared(from), toShared(performance.now())];
}

function sizeOf(stage: HTMLElement): { width: number; height: number } {
  const pixels = (length: number) => Math.round(length * devicePixelRatio);
  return { width: pixels(stage.clientWidth), height: pixels(stage.clientHeight) };
}

import type { JourneyRead, Numbers } from '../../apps/rig/numbers.ts';
import type { Spread } from '../../apps/rig/spread.ts';
import { TRIALS, type TrialName } from '../../apps/rig/trials/trial.ts';
import type { Thread } from '../../engine/act/threads.ts';
import limits from '../../limits/limits.json' with { type: 'json' };

/** Many readings of one thing that all came out the same. */
export function all(value: number): Spread {
  return { count: 100, middle: value, p95: value, p99: value, most: value };
}

/** A run on a laptop that never was. It is whole, nothing disturbed it, and it holds every limit with room to spare. */
export const GOOD_RUN: Numbers = {
  format: 'omnia rig',
  version: 1,
  laptop: 'MacBook Air, M1, 8 GB',
  begun: '2027-01-02T09:05:30.250Z',
  lasted: 341.5,
  engine: '0123456789abcdef0123456789abcdef01234567',
  size: 'full',
  browser: {
    agent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36',
    version: 'Google Chrome 146.0.1.2, Chromium 146.0.1.2',
    system: 'macOS 26.1.0 arm',
    cores: 8,
    memory: 8,
    clock: 0.005,
    isolated: true,
  },
  screen: { width: 2560, height: 1600, ratio: 2, refresh: 16.6667, every: 1, soonest: 2 },
  chip: {
    vendor: 'apple',
    architecture: 'metal-3',
    description: '',
    software: false,
    timer: true,
    step: 100_000,
    features: ['timestamp-query'],
    limits: { maxTextureDimension2D: 16_384 },
  },
  trials: TRIALS.flatMap((trial) => [
    { trial, thread: 'worker', ms: all(limits.trials[trial].atMostMs / 2), also: { 'something else': 1.25 } },
    { trial, thread: 'page', ms: all(limits.trials[trial].atMostMs / 2) },
  ]),
  journeys: [rideFrom('worker'), rideFrom('page')],
  lost: [
    { thread: 'worker', ms: 240 },
    { thread: 'page', ms: 260 },
  ],
  troubles: [],
  disturbed: [],
};

function rideFrom(thread: Thread): JourneyRead {
  return {
    thread,
    journey: 'over the plain field',
    seconds: 60,
    pictures: 3600,
    punctual: 99.9,
    interval: all(16.667),
    asked: all(16.667),
    answer: all(30),
    // A chip with room to spare that has slowed itself down, as most do.
    chip: all(14.2),
    passes: { surfaces: all(6.3), 'ink and the last picture': all(3.2) },
    needed: { ...all(9), count: 160 },
    doings: { drawing: all(0.4) },
    held: 210.5,
    causes: { engine: 0, system: 1 },
    gaps: [{ at: 12.5, ms: 33.333, cause: 'system', doing: { 'until the thread was free': 18.2 } }],
  };
}

/** The same run, with a film of a town that was drawn from the worker alone, as the rig plays its films. */
export function withFilm(other: Partial<JourneyRead> = {}): Numbers {
  const { answer: _, ...ride } = rideFrom('worker');
  const film: JourneyRead = {
    ...{ ...ride, journey: FILM, seconds: 72 },
    passes: { surfaces: all(3), 'ink and paper': all(2) },
    parts: [
      { shows: 'a zoom', needed: all(6), passes: { surfaces: all(4), 'ink and paper': all(2) } },
      { shows: 'a day and a night', needed: all(4), passes: { surfaces: all(2), 'ink and paper': all(2) } },
    ],
    shares: { surfaces: all(4), ink: all(2) },
    strokes: { stray: { ...all(0.2), p95: 0.4, p99: 0.5, most: 0.55 }, jump: { ...all(0), most: 0.02 } },
    ...other,
  };
  return { ...GOOD_RUN, journeys: [...GOOD_RUN.journeys, film] };
}
export const FILM = 'through a made-up town';

/** The same run, with something else read by one trial from one thread. */
export function withTrial(trial: TrialName, thread: Thread, ms: Spread | undefined): Numbers {
  const others = GOOD_RUN.trials.filter((one) => one.trial !== trial || one.thread !== thread);
  return { ...GOOD_RUN, trials: [...others, { trial, thread, ...(ms && { ms }) }] };
}

/** The same run, with something else about its journey from one thread. */
export function withRide(thread: Thread, other: Partial<JourneyRead>): Numbers {
  const journeys = GOOD_RUN.journeys.map((one) => (one.thread === thread ? { ...one, ...other } : one));
  return { ...GOOD_RUN, journeys };
}

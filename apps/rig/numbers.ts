import {
  type Given,
  list,
  number,
  oneOf,
  optional,
  type Reader,
  read,
  record,
  refuse,
  text,
  under,
} from '../../contract/reading.ts';
import { type LineFault, readRecipes } from '../../contract/recipes.ts';
import type { Thread } from '../../engine/act/threads.ts';
import type { AboutChip } from '../../engine/gpu/chip.ts';
import type { PartRead, Ride } from './journeys/ride.ts';
import type { Browser } from './machine.ts';
import type { Gap, Rhythm } from './pictures.ts';
import type { Spread } from './spread.ts';
import type { Strays } from './strays.ts';
import { type Readings, TRIALS, type TrialName } from './trials/trial.ts';

/** The one name of this form of file, and its version. The version goes up when an older file can no longer be read. */
const FORMAT = 'omnia rig';
const VERSION = 1;

/**
 * What one run of the rig has read. It is written as a file of JSON, and docs/measurements keeps those files. Times are
 * in milliseconds where nothing else is said.
 */
export interface Numbers {
  readonly format: typeof FORMAT;
  readonly version: typeof VERSION;
  /** The maker and the model of the laptop, as the person at it wrote them. */
  readonly laptop: string;
  /** The instant that the run began, by the clock of the laptop, and how many seconds it took. */
  readonly begun: string;
  readonly lasted: number;
  /** The commit of the engine that ran. */
  readonly engine: string;
  /** A tiny run only shows that the rig runs to its end, and measures nothing. */
  readonly size: Size;
  readonly browser: Browser;
  readonly screen: Screen;
  readonly chip: ChipRead;
  readonly trials: readonly TrialRead[];
  readonly journeys: readonly JourneyRead[];
  /** From having a chip again, after one was lost, to having the picture again. */
  readonly lost: readonly { readonly thread: Thread; readonly ms: number }[];
  /** Each step that gave no numbers, and why, in plain words. */
  readonly troubles: readonly string[];
  /** What made the numbers say too little or too much of the laptop, in plain words. With none, they are a measure. */
  readonly disturbed: readonly string[];
}

export type Size = 'full' | 'tiny';

/** How large the picture was, in pixels of the screen, and how the screen refreshes. */
export interface Screen extends Rhythm {
  readonly width: number;
  readonly height: number;
  /** How many pixels of the screen lie along one of the page. */
  readonly ratio: number;
}

export interface ChipRead extends Pick<AboutChip, 'vendor' | 'architecture' | 'description'> {
  /** Whether it is a software chip. A browser that does not say leaves this out. */
  readonly software?: boolean;
  /** Whether the browser offers a timer on the chip, and in steps of how many nanoseconds it is seen to count. */
  readonly timer: boolean;
  readonly step?: number;
  /** What the chip could give if it were asked, by the names of WebGPU. */
  readonly features: readonly string[];
  readonly limits: Readonly<Record<string, number>>;
}

/** What a trial has read, with the chip driven from one of the two threads. */
export interface TrialRead extends Readings {
  readonly trial: TrialName;
  readonly thread: Thread;
}

export interface JourneyRead extends Ride {
  readonly thread: Thread;
}

/** What every file starts with, so that the page that makes one need not know the form. */
export const HEAD = { format: FORMAT, version: VERSION } as const;

const positive = number('a number, 0 or more', (value) => value >= 0);
const whole = number('a whole number, 0 or more', (value) => value >= 0 && Number.isInteger(value));
const thread = oneOf<Thread>('worker', 'page');

const yesOrNo: Reader<boolean> = (given) =>
  typeof given.value === 'boolean' ? given.value : refuse(given, 'Give true or false.');

/** Words that a browser may leave empty. */
const maybeEmpty: Reader<string> = (given) => (given.value === '' ? '' : text(given));

/** Reads one value for each name, whatever the names are. */
function byName<Value>(reader: Reader<Value>): Reader<Readonly<Record<string, Value>>> {
  return (given: Given) => {
    const { value } = given;
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return refuse(given, 'Give a record with a value for each name.');
    }
    return Object.fromEntries(Object.keys(value).map((name) => [name, reader(under(given, name))]));
  };
}

const spread = record<Spread>({
  count: number('a whole number, 1 or more', (value) => value >= 1 && Number.isInteger(value)),
  middle: positive,
  p95: positive,
  p99: positive,
  most: positive,
});

const gap = record<Gap>({
  at: positive,
  ms: positive,
  cause: oneOf<Gap['cause']>('engine', 'system'),
  doing: byName(positive),
});

const numbers = record<Numbers>({
  format: oneOf(FORMAT),
  version: () => VERSION,
  laptop: text,
  begun: text,
  lasted: positive,
  engine: text,
  size: oneOf<Size>('full', 'tiny'),
  browser: record<Browser>({
    agent: text,
    version: optional(text),
    system: optional(text),
    cores: whole,
    memory: optional(positive),
    clock: positive,
    isolated: yesOrNo,
  }),
  screen: record<Screen>({
    width: whole,
    height: whole,
    ratio: positive,
    refresh: positive,
    every: whole,
    soonest: optional(whole),
  }),
  chip: record<ChipRead>({
    vendor: maybeEmpty,
    architecture: maybeEmpty,
    description: maybeEmpty,
    software: optional(yesOrNo),
    timer: yesOrNo,
    step: optional(whole),
    features: list(text, 0),
    limits: byName(positive),
  }),
  trials: list(
    record<TrialRead>({
      trial: oneOf(...TRIALS),
      thread,
      ms: optional(spread),
      also: optional(byName(positive)),
    }),
    0,
  ),
  journeys: list(
    record<JourneyRead>({
      journey: text,
      thread,
      seconds: positive,
      pictures: whole,
      punctual: positive,
      interval: spread,
      asked: spread,
      answer: optional(spread),
      chip: optional(spread),
      passes: byName(spread),
      needed: optional(spread),
      doings: byName(spread),
      held: positive,
      causes: record<JourneyRead['causes']>({ engine: whole, system: whole }),
      gaps: list(gap, 0),
      parts: optional(list(record<PartRead>({ shows: text, needed: spread, passes: byName(spread) }), 0)),
      shares: optional(record<Required<JourneyRead>['shares']>({ surfaces: spread, ink: spread })),
      strokes: optional(record<Strays>({ stray: spread, jump: spread })),
    }),
    0,
  ),
  lost: list(record<Numbers['lost'][number]>({ thread, ms: positive }), 0),
  troubles: list(text, 0),
  disturbed: list(text, 0),
});

/** The numbers of a file, or everything that is wrong with it. */
export type NumbersRead =
  | { readonly value: Numbers; readonly faults?: undefined }
  | { readonly value?: undefined; readonly faults: readonly LineFault[] };

/** Reads a file of numbers, or says on which line it is wrong. */
export function readNumbers(file: string): NumbersRead {
  const { recipes, faults } = readRecipes(file);
  const [found] = recipes;
  if (faults.length > 0) return { faults };
  const { format, version } = (found?.given ?? {}) as { format?: unknown; version?: unknown };
  if (found === undefined || format !== FORMAT) {
    return { faults: [{ line: 1, said: 'This is no file of numbers from the measuring page.' }] };
  }
  if (version !== VERSION) {
    const said =
      typeof version === 'number' && version > VERSION
        ? `This file is of version ${version}, and this copy of the repository reads version ${VERSION}. Bring the copy up to date.`
        : `This file is of an older version than ${VERSION}, which is the one that is read now. Open the measuring page again, let it run, and use the file that it makes.`;
    return { faults: [{ line: found.lineOf(['version']), said }] };
  }
  const { value, faults: wrong } = read(numbers, found.given);
  if (value) return { value };
  return { faults: wrong.map(({ path, said }) => ({ line: found.lineOf(path), said })) };
}

/** The name that a file of numbers is kept under: when the run began, the laptop and the browser. */
export function nameOf({ begun, laptop, browser: { agent } }: Numbers): string {
  const found =
    /(?<name>Edg|Firefox)\/(?<version>\d+)/.exec(agent) ??
    /(?<name>Chrome)\/(?<version>\d+)/.exec(agent) ??
    /Version\/(?<version>\d+).*(?<name>Safari)/.exec(agent);
  const { name = 'browser', version = '' } = found?.groups ?? {};
  const [day, minute] = [begun.slice(0, 10), begun.slice(11, 16).replace(':', '')];
  const words = [day, minute, laptop, name, version].join(' ').toLowerCase();
  return `${words.replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')}.json`;
}

/** Lines are kept this short where they can be. */
const LONGEST = 118;

/** The numbers as the text of a file. What belongs together stands on one line, so that a person can read it as well. */
export function textOf(numbers: Numbers): string {
  return `${write(numbers, '')}\n`;
}

function write(value: unknown, indent: string): string {
  const flat = JSON.stringify(value, shortened, 1).replace(/\n\s*/g, ' ');
  if (typeof value !== 'object' || value === null || indent.length + flat.length <= LONGEST) return flat;
  const inner = `${indent}  `;
  const [open, close] = Array.isArray(value) ? '[]' : '{}';
  const parts = Array.isArray(value)
    ? value.map((item) => write(item, inner))
    : Object.entries(value).flatMap(([name, held]) => {
        return held === undefined ? [] : [`${JSON.stringify(name)}: ${write(held, inner)}`];
      });
  return `${open}\n${parts.map((part) => inner + part).join(',\n')}\n${indent}${close}`;
}

/** No clock here tells more than a tenth of a microsecond. */
function shortened(_: string, value: unknown): unknown {
  return typeof value === 'number' ? Number(value.toFixed(4)) : value;
}

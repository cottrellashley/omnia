import { everyRefresh } from '../../engine/run/loop.ts';
import { type Rhythm, stepsIn } from './pictures.ts';
import { spreadOf } from './spread.ts';

/** What the browser says of itself and of the laptop it runs on. */
export interface Browser {
  /** The name that the browser gives itself to every page. */
  readonly agent: string;
  /** Its exact version, and the system under it, where it tells them. */
  readonly version?: string;
  readonly system?: string;
  /** How many threads the laptop runs at once, and its memory in GiB. A browser rounds the memory. */
  readonly cores: number;
  readonly memory?: number;
  /** The clock of the page counts in steps of so many milliseconds. */
  readonly clock: number;
  /** Whether the page is kept apart from every other page. Only then is the clock a fine one. */
  readonly isolated: boolean;
}

/** What only some browsers have. */
interface Telling {
  readonly deviceMemory?: number;
  readonly userAgentData?: {
    getHighEntropyValues(names: readonly string[]): Promise<{
      readonly platform: string;
      readonly platformVersion?: string;
      readonly architecture?: string;
      readonly fullVersionList?: readonly { readonly brand: string; readonly version: string }[];
    }>;
  };
  getBattery?(): Promise<Battery>;
}

/** What a browser tells of the battery. It says that the battery is charging whenever the laptop is plugged in. */
export interface Battery extends EventTarget {
  readonly charging: boolean;
}

export async function seeBrowser(): Promise<Browser> {
  const { deviceMemory, userAgentData } = navigator as Telling;
  const about = ['platformVersion', 'architecture', 'fullVersionList'];
  const told = await userAgentData?.getHighEntropyValues(about);
  // One of the names is made up by the browser, and stands for nothing.
  const names = told?.fullVersionList?.filter(({ brand }) => !/not.a.brand/i.test(brand));
  const versions = names?.map(({ brand, version }) => `${brand} ${version}`).join(', ');
  return {
    agent: navigator.userAgent,
    ...(versions && { version: versions }),
    ...(told && {
      system: [told.platform, told.platformVersion, told.architecture].filter(Boolean).join(' '),
    }),
    cores: navigator.hardwareConcurrency,
    ...(deviceMemory && { memory: deviceMemory }),
    clock: stepOfClock(),
    isolated: crossOriginIsolated,
  };
}

/** The battery, where the browser tells of one. */
export async function seeBattery(): Promise<Battery | undefined> {
  return (navigator as Telling).getBattery?.().catch(() => undefined);
}

/** The smallest step that the clock is seen to take within a few moments, in milliseconds. */
function stepOfClock(): number {
  const start = performance.now();
  let step = Number.POSITIVE_INFINITY;
  for (let before = start; before < start + 20; ) {
    const now = performance.now();
    if (now > before) step = Math.min(step, now - before);
    before = now;
  }
  return step;
}

/** Watches the screen refresh so many times, and settles how often a picture is drawn. */
export async function seeRhythm(refreshes: number): Promise<Rhythm> {
  const refresh = lengthOf(await refreshesSeen(refreshes, () => {}));
  return { refresh, every: everyFor(refresh) };
}

/** The time from one refresh to the next, out of the instants at which some of them came. */
export function lengthOf(instants: readonly number[]): number {
  const steps = stepsIn(instants);
  const { middle } = spreadOf(steps);
  // The clock is rounded, and a refresh may have been left out. The whole time, shared out over all of them, is finer.
  const passed = steps.reduce((sum, step) => sum + Math.round(step / middle), 0);
  return steps.reduce((sum, step) => sum + step, 0) / passed;
}

/** Of how many refreshes one shows a new picture, so that there are 60 pictures a second or just above. */
export function everyFor(refresh: number): number {
  // No screen refreshes at exactly 60, so one that is a little slower counts as well.
  return Math.max(1, Math.floor(1000 / 60 / refresh + 0.1));
}

/** Chrome rounds the instant at which something was shown up to a multiple of this, in milliseconds. */
const ROUNDED = 4;

/**
 * How many refreshes after the one that they were drawn for words on the page are seen, by what the browser tells of
 * them. No browser tells this of a canvas. Gives nothing where the browser does not tell it of words either.
 */
export async function seeSoonest(on: HTMLElement, refresh: number): Promise<number | undefined> {
  if (!PerformanceObserver.supportedEntryTypes.includes('element')) return undefined;
  const drawnFor = new Map<string, number>();
  const took: number[] = [];
  const listener = new PerformanceObserver((list) => {
    for (const { identifier, renderTime } of list.getEntries() as unknown as readonly WordsShown[]) {
      const from = drawnFor.get(identifier);
      if (from !== undefined && renderTime > from) took.push(renderTime - from);
    }
  });
  listener.observe({ type: 'element' });
  await refreshesSeen(30, (now, at) => {
    const words = document.createElement('p');
    words.textContent = 'Getting ready';
    words.setAttribute('elementtiming', `words ${at}`);
    on.replaceChildren(words);
    drawnFor.set(`words ${at}`, now);
  });
  // What was drawn last is told of a little later.
  await new Promise((later) => setTimeout(later, 200));
  listener.disconnect();
  on.replaceChildren();
  return took.length === 0 ? undefined : soonestOf(took, refresh);
}

/** What a browser tells of words that carry a mark, once they are on the screen. */
interface WordsShown {
  readonly identifier: string;
  readonly renderTime: number;
}

/** A whole number of refreshes, out of times that were each rounded up. */
export function soonestOf(took: readonly number[], refresh: number): number {
  return Math.max(1, Math.round((spreadOf(took).middle - ROUNDED / 2) / refresh));
}

/** Takes a turn at so many refreshes and at one more, and gives back when they came. */
function refreshesSeen(count: number, turn: (now: number, at: number) => void): Promise<number[]> {
  return new Promise((done) => {
    const instants: number[] = [];
    const loop = everyRefresh((now) => {
      turn(now, instants.length);
      instants.push(now);
      if (instants.length <= count) return;
      loop.stop();
      done(instants);
    });
  });
}

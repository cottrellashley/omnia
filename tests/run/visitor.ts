import { vi } from 'vitest';
import type { TimeEntry } from '../../contract/directory.ts';
import type { View, Window } from '../../contract/view.ts';
import type { Action } from '../../engine/act/actions.ts';
import type { AboutLine, Found, Notice, Refused, Shown } from '../../engine/act/notices.ts';
import type { Asked, Size, ToEngine } from '../../engine/act/threads.ts';
import type { Places } from '../../engine/run/held.ts';
import { runEngine } from '../../engine/run/run.ts';
import type { Screen } from '../../engine/run/screen.ts';
import { type Wired, wire } from '../../engine/run/wire.ts';
import type { Host } from './host.ts';

const SIZE: Size = { across: 1280, down: 720 };

export interface Arrival {
  /** What the link of the page opens. */
  readonly first?: View;
  /** How many pages the room of the engine takes. */
  readonly places?: Places;
  /** What draws. Without it nothing does, and the engine only makes plans. */
  readonly screen?: Screen;
  /** The chip of that screen is open only after so many ms. */
  readonly opensAfter?: number;
  /** Is told of each picture right as it is shown, before anything else can come. */
  readonly sees?: (shown: Shown, parts: Wired) => void;
}

/**
 * Someone who visits a release: a page and a screen that are made up, the engine as it is wired behind them, and an
 * imitated host in the place of the network. The screen refreshes 60 times in each second of the host.
 */
export class Visitor {
  readonly parts: Wired;
  readonly refused: Refused[] = [];
  /** What came of each search. */
  readonly found: Found[] = [];
  /** All that was told of the line. */
  readonly lines: AboutLine[] = [];
  /** What was told of all that took place, each time that it was. */
  readonly happened: (readonly TimeEntry[])[] = [];
  shown: Shown | undefined;
  readonly #sees: Arrival['sees'];
  readonly #host: Host;
  readonly #port: MessagePort;
  #refresh: ((now: number) => void) | undefined;
  #refreshes: number;
  #size = SIZE;
  #asked = 0;
  /** What was asked and has no answer yet. */
  readonly #waits = new Set<number>();

  constructor(host: Host, release: string, arrival: Arrival = {}) {
    const { first, places, screen, sees, opensAfter = 0 } = arrival;
    const opens = host.now + opensAfter;
    this.#host = host;
    this.#sees = sees;
    this.#refreshes = Math.ceil((host.now * 60) / 1000);
    this.parts = wire({
      release,
      ...(first && { link: first }),
      ...(places && { places }),
      ...(screen && { screen: () => (host.now < opens ? undefined : screen) }),
      fetchersFor: (hear) => host.fetchersFor(hear),
      now: () => host.now,
    });
    this.#port = {
      onmessage: null,
      postMessage: (notice: Notice) => this.#hear(notice),
    } as unknown as MessagePort;
    vi.stubGlobal('addEventListener', () => {});
    this.#takeScreen();
    runEngine(this.#port, () => this.parts);
    const asked = first ? [this.#number({ open: first })] : [];
    this.#say({ opening: { release: '', size: SIZE, first: asked, picture: 0, theme: 'ink' } });
  }

  get view(): View {
    if (!this.shown) throw new Error('Nothing is shown yet.');
    return this.shown.view;
  }

  get window(): Window {
    return { ...this.#size, quality: { ...this.#size, pictures: 60 }, beat: 0 };
  }

  /** How many of the actions have no answer yet. */
  get waiting(): number {
    return this.#waits.size;
  }

  /** Does something, and gives its number. */
  act(action: Action): number {
    const asked = this.#number(action);
    this.#say(asked);
    return asked.number;
  }

  /** Whether an action still waits for its page. */
  isWaiting(number: number): boolean {
    return this.#waits.has(number);
  }

  resize(size: Size): void {
    this.#size = size;
    this.#say({ size });
  }

  /** Goes on for so many ms. Something can be done before each refresh. */
  goOn(ms: number, each: () => void = () => {}): void {
    for (const end = this.#host.now + ms; this.#host.now < end; ) {
      if (this.#host.now >= (1000 * this.#refreshes) / 60) {
        this.#refreshes += 1;
        each();
        this.#takeScreen();
        this.#refresh?.((1000 * this.#refreshes) / 60);
      }
      this.#host.step();
    }
  }

  /** Until all that is shown is here and nothing waits, and how many ms that took. It gives up after a minute. */
  untilSettled(): number {
    const from = this.#host.now;
    do {
      this.goOn(1);
      if (this.#host.now - from > 60_000) return Number.POSITIVE_INFINITY;
    } while (this.shown?.settled !== 'yes' || this.#waits.size > 0);
    return this.#host.now - from;
  }

  /** The pages of a picture, by their names. */
  get pages(): readonly string[] {
    return this.parts.plan?.restsOn.pages ?? [];
  }

  #number(action: Action): Asked {
    this.#asked += 1;
    this.#waits.add(this.#asked);
    return { action, number: this.#asked };
  }

  #say(message: ToEngine): void {
    this.#port.onmessage?.({ data: structuredClone(message) } as MessageEvent);
  }

  #hear(notice: Notice): void {
    if ('refused' in notice) {
      this.refused.push(notice);
      this.#waits.delete(notice.number);
    } else if ('view' in notice) {
      this.shown = notice;
      for (const number of notice.done) this.#waits.delete(number);
      this.#sees?.(notice, this.parts);
    } else if ('found' in notice) {
      this.found.push(notice);
      this.#waits.delete(notice.number);
    } else if ('line' in notice) this.lines.push(notice);
    else if ('happened' in notice) this.happened.push(notice.happened);
  }

  /** The screen is one for all, and the last who asked it for a refresh has it. */
  #takeScreen(): void {
    vi.stubGlobal('requestAnimationFrame', (refresh: (now: number) => void) => {
      this.#refresh = refresh;
      return 1;
    });
  }
}

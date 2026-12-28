import type { View, Window } from '../../contract/view.ts';
import type { Action } from '../../engine/act/actions.ts';
import type { Refused } from '../../engine/act/notices.ts';
import type { Asked, Size } from '../../engine/act/threads.ts';
import type { Held } from '../../engine/run/parts.ts';
import { nextVisit, type Visit } from '../../engine/run/visit.ts';
import { type Wired, wire } from '../../engine/run/wire.ts';
import type { Host } from './host.ts';

const SIZE: Size = { across: 1280, down: 720 };

/** Someone who visits a release, with the engine as it is wired and a host in the place of the network. */
export class Visitor {
  visit: Visit = { picture: 0, touched: 0, waits: [] };
  held: Held = 'not here yet';
  readonly refused: Refused[] = [];
  readonly parts: Wired;
  size = SIZE;
  /** How long the longest turn took on this machine, in ms. */
  longest = 0;
  readonly #host: Host;
  #asked: Asked[] = [];
  #count = 0;
  #stood = Number.POSITIVE_INFINITY;
  #shown: { readonly view: View; readonly size: Size } | undefined;
  #turns: number;

  constructor(host: Host, release: string, first?: View) {
    this.#host = host;
    this.#turns = Math.ceil((host.now * 60) / 1000);
    this.parts = wire({
      release,
      ...(first && { link: first.chosen }),
      fetchersFor: (hear) => host.fetchersFor(hear),
      now: () => host.now,
    });
    if (first) this.ask({ open: first });
  }

  get view(): View {
    if (!this.visit.view) throw new Error('Nothing is shown yet.');
    return this.visit.view;
  }

  get window(): Window {
    return { ...this.size, quality: { ...this.size, pictures: 60 }, beat: 0 };
  }

  ask(action: Action): void {
    this.#count += 1;
    this.#asked.push({ action, number: this.#count });
  }

  /** Goes on for so many ms, and takes 60 turns in each second. */
  goOn(ms: number, each: () => void = () => {}): void {
    for (const end = this.#host.now + ms; this.#host.now < end; ) {
      if (this.#host.now >= (1000 * this.#turns) / 60) {
        this.#turns += 1;
        each();
        const start = performance.now();
        this.#turn();
        this.longest = Math.max(this.longest, performance.now() - start);
      }
      this.#host.step();
    }
  }

  /** Until all that is shown is here and nothing waits, in ms. It gives up after a minute. */
  untilSettled(): number {
    const from = this.#host.now;
    this.goOn(20);
    while (this.held !== 'all' || this.visit.waits.length > 0) {
      if (this.#host.now - from > 60_000) return Number.POSITIVE_INFINITY;
      this.goOn(1);
    }
    return this.#host.now - from;
  }

  /** One turn of the loop, as `engine/run/run.ts` takes it. */
  #turn(): void {
    const { parts } = this;
    const hasNews = parts.takeIn();
    const { release, moves } = parts;
    const asked = this.#asked;
    this.#asked = [];
    if (!release) {
      this.visit = { ...this.visit, picture: this.visit.picture + 1, waits: [...this.visit.waits, ...asked] };
      parts.moved(false, false);
      return;
    }
    const between = { aSecond: 60, passed: 1, asked, size: this.size };
    const next = nextVisit(this.visit, between, { release, moves, wayTo: (id) => parts.wayTo(id) });
    this.#stood = next.hasJumped
      ? Number.POSITIVE_INFINITY
      : next.visit.view === this.visit.view
        ? this.#stood + 1
        : 0;
    this.visit = next.visit;
    this.refused.push(...next.refused);
    const { view } = this.visit;
    if (view && (hasNews || view !== this.#shown?.view || this.size !== this.#shown.size)) {
      this.held = parts.show(view, this.window);
      this.#shown = { view, size: this.size };
      moves.aboutAt(view);
    }
    parts.moved(this.#stood < 6, next.hasJumped);
  }
}

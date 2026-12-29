import type { Errand, Fetchers, Told, Wanted } from '../../engine/load/fetching.ts';
import { keyOf } from '../../engine/load/fetching.ts';
import { Loader } from '../../engine/load/loader.ts';
import type { Stop } from '../../engine/plan/plan.ts';
import { HomeLine } from '../home-line.ts';

/** What becomes of an errand: a page that is as it has to be, or one of the ways in which it can fail. */
export type Fate = 'sound' | 'wrong' | 'not there';

/** A page as heavy as a tile may be, and what it takes on the chip. */
const [PACKED, UNPACKED] = [24_000, 2 ** 18];
/** How long a page takes to unpack, in ms. */
const UNPACKING = 5;

/** Pages of content, by numbers. */
export function pages(from: number, count: number, bytes = PACKED): Wanted[] {
  return Array.from({ length: count }, (_, at) => ({ page: `page ${from + at}`, bytes }));
}

/**
 * The loader of the engine over an imitated line, with a room that holds so many pages. It goes on by steps of 1 ms and
 * draws a picture 60 times a second, as the engine does.
 */
export class Rehearsal {
  /** What is wanted now, first things first. */
  wanted: readonly Wanted[] = [];
  /** What is wanted before all that as soon as another page is held, by the key of that page. */
  names: ReadonlyMap<string, Wanted> = new Map();
  /** The order pauses after so many pages of that, each time that it is gone through. */
  pauses: ReadonlySet<number> = new Set();
  /** How long the order looks for each page of that, in ms. It takes a breath before each. */
  looking = 0;
  /** How often the order was begun. */
  orders = 0;
  isMoving = false;
  /** While the line is cut, every request fails at once. */
  isCut = false;
  fateOf: (key: string) => Fate = () => 'sound';
  /** How long it takes to send a page to the chip, in ms. */
  sending = 0;
  now = 0;
  readonly loader: Loader<string>;
  readonly line: HomeLine<number>;
  /** The keys of all that is held, the one that came first at the front. */
  readonly held = new Set<string>();
  /** The addresses at which nothing lies, as far as the room was told. */
  readonly nothing: string[] = [];
  /** Every errand that may use the line, with its key and its time. */
  readonly sent: { readonly key: string; readonly at: number; readonly from: Errand['from'] }[] = [];
  readonly calledBack = new Set<number>();
  /** What the fetchers have kept, so that it comes again without the line. */
  readonly kept = new Set<string>();
  /** The bytes that went to the chip for each picture. */
  readonly pictures: number[] = [];
  readonly #places: number;
  readonly #errands = new Map<number, string>();
  readonly #news: { readonly at: number; readonly told: Told<string> }[] = [];
  #hasJumped = true;
  /** How long this picture has spent on sending and on looking so far, in ms. */
  #spent = 0;
  /** The longest that looking has taken of one picture, in ms. */
  longest = 0;

  constructor([megabits, roundTrip] = [30, 60], places = Number.POSITIVE_INFINITY) {
    this.line = new HomeLine(megabits, roundTrip);
    this.#places = places;
    this.loader = new Loader<string>({
      now: () => this.now + this.#spent,
      order: () => this.#inOrder(),
      fetchers: this.#fetchers(),
      room: {
        has: (key) => this.held.has(key) || this.nothing.includes(key),
        hasPlaceFor: (key) =>
          this.#isWanted(key) && (this.held.size < this.#places || this.#oldest() !== undefined),
        letIn: (key, wanted) => {
          const oldest = this.held.size < this.#places ? undefined : this.#oldest();
          if (oldest !== undefined) this.held.delete(oldest);
          this.held.add(key);
          if (!('page' in wanted)) return 0;
          this.#spent += this.sending;
          this.pictures[this.pictures.length - 1] = (this.pictures.at(-1) ?? 0) + UNPACKED;
          return UNPACKED;
        },
        nothingAt: (key) => {
          this.nothing.push(key);
          return true;
        },
      },
    });
  }

  *#inOrder(): Generator<Wanted | Stop, void> {
    this.orders += 1;
    for (const [at, wanted] of this.#allWanted.entries()) {
      if (this.pauses.has(at)) yield 'pause';
      yield 'breath';
      this.#spend(this.looking);
      yield wanted;
    }
  }

  #spend(ms: number): void {
    this.#spent += ms;
    this.longest = Math.max(this.longest, this.#spent);
  }

  get #allWanted(): readonly Wanted[] {
    return [...[...this.held].flatMap((key) => this.names.get(key) ?? []), ...this.wanted];
  }

  /** The view goes elsewhere at once, and wants other pages. */
  jumpTo(wanted: readonly Wanted[]): void {
    this.wanted = wanted;
    this.#hasJumped = true;
  }

  /** Goes on for so many ms. `each` is called after every one of them. */
  goOn(ms: number, each: () => void = () => {}): void {
    for (const end = this.now + ms; this.now < end; ) {
      if (this.now >= (1000 * this.pictures.length) / 60) {
        this.pictures.push(0);
        this.loader.takeIn();
        this.#spent = 0;
        this.loader.moved(this.isMoving, this.#hasJumped);
        this.#hasJumped = false;
      }
      this.now += 1;
      for (const errand of this.line.step()) this.#bring(errand);
      const due = this.#news.filter(({ at }) => at <= this.now);
      if (due.length > 0) {
        this.#news.splice(0, this.#news.length, ...this.#news.filter(({ at }) => at > this.now));
        this.loader.told(due.map(({ told }) => told));
      }
      each();
    }
  }

  /** Until all that is wanted is held, in ms, and no longer than a minute. */
  untilHeld(): number {
    const from = this.now;
    while (this.now - from < 60_000) {
      if (this.wanted.every((wanted) => this.held.has(keyOf(wanted)))) return this.now - from;
      this.goOn(1);
    }
    return Number.POSITIVE_INFINITY;
  }

  /** How many errands went out from one instant until another. */
  sentIn(from: number, until: number): number {
    return this.sent.filter(({ at }) => at >= from && at < until).length;
  }

  #fetchers(): Fetchers {
    return {
      send: ({ errand, get, from }) => {
        const key = keyOf('page' in get ? { page: get.page, bytes: 0 } : get);
        if (from !== 'kept') this.sent.push({ key, at: this.now, from });
        this.#errands.set(errand, key);
        if (this.kept.has(key) && from !== 'host') {
          this.#say({ errand, here: this.now, cameOverLine: false }, 1);
          this.#say({ errand, unpacked: key, bytes: UNPACKED }, 1 + UNPACKING);
        } else if (from === 'kept') this.#say({ errand, failed: 'not kept', why: 'It is not kept.' }, 1);
        else if (this.isCut) this.#say({ errand, failed: 'no answer', why: 'The line is cut.' }, 1);
        else this.line.ask(errand, 'page' in get ? PACKED : 2_100);
      },
      callBack: (errand) => {
        this.calledBack.add(errand);
      },
    };
  }

  #bring(errand: number): void {
    const key = this.#errands.get(errand) ?? '';
    if (this.isCut) {
      this.#say({ errand, failed: 'no answer', why: 'The line was cut.' }, 0);
      return;
    }
    this.#say({ errand, here: this.now, cameOverLine: true }, 0);
    const fate = this.fateOf(key);
    if (fate === 'sound') {
      this.kept.add(key);
      this.#say({ errand, unpacked: key, bytes: UNPACKED }, UNPACKING);
    } else this.#say({ errand, failed: fate, why: `It is ${fate}.` }, UNPACKING);
  }

  #say(told: Told<string>, after: number): void {
    this.#news.push({ at: this.now + after, told });
  }

  #isWanted(key: string): boolean {
    return this.#allWanted.some((wanted) => keyOf(wanted) === key);
  }

  /** What came first of all that is not wanted any more. */
  #oldest(): string | undefined {
    return [...this.held].find((key) => !this.#isWanted(key));
  }
}

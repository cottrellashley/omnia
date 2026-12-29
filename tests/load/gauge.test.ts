import { describe, expect, test } from 'vitest';
import { type Asked, Gauge } from '../../engine/load/gauge.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { HomeLine } from '../home-line.ts';
import { randomWholes } from '../random.ts';

const whole = randomWholes(67n);

/** Pages as heavy as a tile may be. */
const heavy = () => 24_000;
/** Pages of 2 to 50 kB, of which most are light. */
const mixed = () => Math.round(2_000 * 25 ** (whole(0, 1000) / 1000));

/** The megabits that a line brings in a second, and its round trip in ms. */
type Line = readonly [megabits: number, roundTrip: number];

/** How long a host takes for a page before it sends it, in ms. */
type Host = () => number;

/** Every page lies ready. */
const ready: Host = () => 0;

/**
 * A host that takes another time for each page: so many ms in the middle, and now and then many times that. The public
 * host is one, with 130 ms in the middle, 303 for 95 of 100 pages and 631 at most.
 */
function unevenHost(middle: number, spread: number): Host {
  const part = () => whole(1, 1_000_000) / 1_000_000;
  return () => middle * Math.exp(spread * Math.sqrt(-2 * Math.log(part())) * Math.cos(2 * Math.PI * part()));
}

/** What a zoom asks for at most while it goes on, in bytes a ms, and how often it asks. */
const ZOOM = (1e6 * limits.line.travelling.burstMB) / (1000 * limits.line.travelling.burstSeconds);
const EACH = 150;

/** Loads over an imitated line, and always has more to ask for, unless it asks as a zoom does. */
class Loader {
  readonly gauge = new Gauge();
  readonly line: HomeLine<Asked>;
  readonly host: Host;
  #atHost: { readonly page: Asked; readonly until: number }[] = [];
  /** How much a zoom still wants of what it has asked for so far. */
  #wants = 0;
  now = 0;

  constructor([megabits, roundTrip]: Line, host = ready) {
    this.line = new HomeLine(megabits, roundTrip);
    this.host = host;
  }

  /** Loads for so many ms. It gives the share of the line that was used, and how long each page took, in ms. */
  load(ms: number, bytesOf = heavy, isZoom = false): { used: number; took: number[] } {
    const pages: Asked[] = [];
    const took: number[] = [];
    for (const end = this.now + ms; this.now < end; ) {
      if (isZoom && this.now % EACH === 0) this.#wants += EACH * ZOOM;
      while (this.gauge.mayAsk && (!isZoom || this.#wants > 0)) {
        const bytes = bytesOf();
        this.#wants -= bytes;
        this.ask(bytes);
      }
      for (const page of this.step()) {
        pages.push(page);
        took.push(this.now - page.at);
      }
    }
    const bytes = pages.reduce((sum, page) => sum + page.bytes, 0);
    return { used: bytes / (ms * this.line.speed), took };
  }

  /** Waits until everything is here, and then for a third of a second. */
  rest(): void {
    while (this.line.underWay > 0 || this.#atHost.length > 0) this.step();
    for (let ms = 0; ms < 333; ms += 1) this.step();
  }

  /** For so many ms nothing gets through, as after a lost packet, and then all comes in one flood. */
  stall(ms: number): void {
    const held = Array.from({ length: ms }, () => this.line.step()).flat();
    this.now += ms;
    for (const page of held) {
      this.gauge.came(page, this.now);
      while (this.gauge.mayAsk) this.ask(heavy());
    }
  }

  ask(bytes: number): void {
    const page = this.gauge.ask(bytes, this.now);
    const takes = this.host();
    if (takes === 0) this.line.ask(page, bytes);
    else this.#atHost.push({ page, until: this.now + takes });
  }

  step(): Asked[] {
    this.now += 1;
    for (const { page, until } of this.#atHost) if (until <= this.now) this.line.ask(page, page.bytes);
    this.#atHost = this.#atHost.filter(({ until }) => until > this.now);
    const pages = this.line.step();
    for (const page of pages) this.gauge.came(page, this.now);
    return pages;
  }

  /** How long a heavy page takes that has the line to itself, in ms. */
  get alone(): number {
    return this.line.roundTrip + heavy() / this.line.speed;
  }
}

/** How many bytes may be under way. It asks for small pages until it may not, and takes them all back. */
function allowedBy(gauge: Gauge): number {
  const asked: Asked[] = [];
  while (gauge.mayAsk) asked.push(gauge.ask(1_000, 0));
  for (const page of asked) gauge.leave(page);
  return 1_000 * asked.length;
}

const longest = (took: readonly number[]) => Math.max(...took);

test('while nothing is known of the line, 200 kB may be under way, and a page is thought to take a tenth of a second', () => {
  const gauge = new Gauge();
  expect(allowedBy(gauge)).toBe(200_000);
  expect(gauge.wait).toBe(100);
});

test.for<Line>([
  [5, 10],
  [5, 60],
  [8, 120],
  [15, 40],
  [30, 60],
  [30, 200],
  [100, 20],
  [100, 100],
  [300, 15],
])('a line of %i Mbit/s with a round trip of %i ms is full, and no page waits long', (line) => {
  const [loader, other] = [new Loader(line), new Loader(line)];
  loader.load(1_000);
  loader.rest();
  loader.load(1_500);
  const { used, took } = loader.load(3_000);
  expect(used).toBeGreaterThan(0.95);
  expect(longest(took)).toBeLessThan(1.7 * loader.alone);

  other.load(1_000, mixed);
  other.rest();
  other.load(1_500, mixed);
  expect(other.load(3_000, mixed).used).toBeGreaterThan(0.9);
});

describe('a host that takes another time for each page', () => {
  test.for<{ line: Line; middle: number; spread: number }>(
    [[8, 120] as const, [30, 60] as const, [100, 20] as const, [300, 15] as const].flatMap((line) => [
      { line, middle: 20, spread: 0.5 },
      { line, middle: 100, spread: 0.7 },
    ]),
  )(
    'brings all that a zoom asks for over $line, with $middle ms in the middle',
    ({ line, middle, spread }) => {
      const all: number[] = [];
      // What the first few pages took is chance, so one try says little.
      for (let time = 0; time < 10; time += 1) {
        const loader = new Loader(line, unevenHost(middle, spread));
        loader.load(1_000, mixed, true);
        const { used, took } = loader.load(4_000, mixed, true);
        expect(used * loader.line.speed).toBeGreaterThan(0.85 * Math.min(ZOOM, loader.line.speed));
        all.push(...took);
      }
      const usual = all.toSorted((one, other) => one - other)[Math.floor(all.length / 2)];
      expect(usual).toBeLessThan(3 * (new Loader(line).alone + middle));
    },
  );

  test('is told from one that is even, over which each page still counts at once', () => {
    const line: Line = [100, 20];
    const [even, uneven] = [new Loader(line), new Loader(line, unevenHost(100, 0.7))];
    for (const loader of [even, uneven]) loader.load(2_000);
    // The line brings a third of what it did. Over an even host the gauge knows that after a few pages.
    even.line.become(30, 20);
    even.load(500);
    expect(longest(even.load(500).took)).toBeLessThan(1.7 * even.alone);
    for (const loader of [even, uneven]) loader.rest();
    expect(allowedBy(uneven.gauge)).toBeGreaterThan(3 * allowedBy(even.gauge));
  });
});

describe('a line that changes while it is full', () => {
  test.for<{ from: Line; to: Line }>([
    { from: [30, 60], to: [8, 120] },
    { from: [30, 60], to: [30, 150] },
    { from: [100, 20], to: [20, 80] },
    { from: [15, 40], to: [60, 40] },
    { from: [8, 120], to: [60, 30] },
  ])('is full again soon, and no page waits long', ({ from, to: [megabits, roundTrip] }) => {
    const loader = new Loader(from);
    loader.load(1_000);
    loader.rest();
    loader.load(1_000);
    loader.line.become(megabits, roundTrip);
    loader.load(2_500);
    const { used, took } = loader.load(2_000);
    expect(used).toBeGreaterThan(0.95);
    expect(longest(took)).toBeLessThan(1.7 * loader.alone);
  });
});

test('a line that often stands still and then brings all in one flood is not taken for a fast one', () => {
  const loader = new Loader([30, 60]);
  loader.load(1_000);
  loader.rest();
  for (let time = 0; time < 10; time += 1) {
    loader.load(200);
    loader.stall(200);
  }
  // Right after a flood the pages come a little later than on a calm line, and that does not add up.
  expect(longest(loader.load(200).took)).toBeLessThan(2.2 * loader.alone);
});

test('it tells how long a page will take', () => {
  const loader = new Loader([30, 60]);
  loader.load(1_000);
  loader.rest();
  expect(Math.abs(loader.gauge.wait - loader.alone)).toBeLessThan(5);
  loader.load(1_000);
  const { wait } = loader.gauge;
  const { took } = loader.load(100);
  for (const ms of took) expect(Math.abs(ms - wait)).toBeLessThan(0.15 * wait);
});

test('a page that did not come over the line changes nothing', () => {
  const loader = new Loader([30, 60]);
  loader.load(1_000);
  loader.rest();
  const { gauge } = loader;
  const before = { allowed: allowedBy(gauge), wait: gauge.wait };
  // The browser still had these, and gives them at once.
  for (let page = 0; page < 100; page += 1) gauge.leave(gauge.ask(24_000, loader.now));
  expect({ allowed: allowedBy(gauge), wait: gauge.wait }).toEqual(before);
});

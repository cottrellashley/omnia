import { describe, expect, test } from 'vitest';
import { type Asked, Gauge } from '../../engine/load/gauge.ts';
import { HomeLine } from '../home-line.ts';
import { randomWholes } from '../random.ts';

const whole = randomWholes(67n);

/** Pages as heavy as a tile may be. */
const heavy = () => 24_000;
/** Pages of 2 to 50 kB, of which most are light. */
const mixed = () => Math.round(2_000 * 25 ** (whole(0, 1000) / 1000));

/** The megabits that a line brings in a second, and its round trip in ms. */
type Line = readonly [megabits: number, roundTrip: number];

/** Loads over an imitated line, and always has more to ask for. */
class Loader {
  readonly gauge = new Gauge();
  readonly line: HomeLine<Asked>;
  now = 0;

  constructor([megabits, roundTrip]: Line) {
    this.line = new HomeLine(megabits, roundTrip);
  }

  /** Loads for so many ms. It gives the share of the line that was used, and how long each page took, in ms. */
  load(ms: number, bytesOf = heavy): { used: number; took: number[] } {
    const pages: Asked[] = [];
    const took: number[] = [];
    for (const end = this.now + ms; this.now < end; ) {
      while (this.gauge.mayAsk) this.ask(bytesOf());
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
    while (this.line.underWay > 0) this.step();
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
    this.line.ask(page, bytes);
  }

  step(): Asked[] {
    this.now += 1;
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

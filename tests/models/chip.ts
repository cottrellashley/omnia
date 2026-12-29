import { type Ease, makeEase } from '../../engine/run/ease.ts';

/*
 * How pixels and pictures give way on a chip that saves power, while another program draws on it as well. It takes the real
 * rules of `engine/run/ease.ts` on the way from the whole Earth to an atom and back out, at 3.3 doublings a second.
 *
 *     node tests/models/chip.ts [how many tries] [which other program]
 *
 * Each number is the middle of all tries, with the least and the most. The times of a picture at each width come from rides
 * on the owner's MacBook Pro with a chip of its own of 20 cores, on 28 and 29 December 2026.
 */

const [TRIES, ONLY] = [Number(process.argv[2] ?? 16), process.argv[3]];
const REFRESH = 1000 / 120;
const ALL_PIXELS = 2_990_000;
const DOUBLINGS = 3.3;
const [WIDE, CLOSE] = [2.2e7, 1e-10];
/** The steps in which the chip works, in ms. */
const STEP = 0.25;
/** What the window server lays together for each picture of ours, in ms of the chip. */
const LAID_TOGETHER = 0.8;

/** At a width: how long a picture takes in the middle and for 95 of 100, and which share of that no pixel changes. */
const TIMES: readonly (readonly [width: number, middle: number, most: number, fixed: number])[] = [
  [1e-10, 3.2, 4.2, 0.5],
  [1e-8, 3.2, 4.2, 0.5],
  [1e-6, 2.6, 3.4, 0.5],
  [3e-5, 2.2, 3, 0.5],
  [1.2e-4, 1.8, 2.6, 0.5],
  [3e-4, 3, 4, 0.3],
  [6e-4, 7.5, 9, 0.2],
  [2e-3, 5, 7, 0.3],
  [8e-3, 5.5, 7, 0.3],
  [0.02, 5, 6, 0.3],
  [0.03, 9, 12, 0.3],
  [0.125, 9, 12, 0.3],
  [0.3, 6, 8, 0.3],
  [0.5, 5, 7, 0.4],
  [2, 4.4, 6, 0.5],
  [8, 4.2, 6.2, 0.5],
  [32, 4, 5.2, 0.5],
  [130, 3.8, 5.2, 0.5],
  [510, 4.5, 6, 0.5],
  [2000, 5.5, 7.7, 0.5],
  [4000, 6.5, 9, 0.4],
  [8000, 6, 8.2, 0.4],
  [1.2e4, 4, 6, 0.5],
  [3e4, 2.8, 4, 0.6],
  [1e6, 3.6, 4.5, 0.4],
  [2.2e7, 3, 4, 0.4],
];

/** What the other program draws: every so many ms, for so long at least and at most. */
type Other = readonly [every: number, least: number, most: number];
const OTHERS: Readonly<Record<string, readonly Other[]>> = {
  none: [],
  often: [[20, 3, 8]],
  some: [[33, 4, 9]],
  few: [[83, 4, 8]],
  rarely: [
    [83, 14, 20],
    [16.67, 0.5, 1.5],
  ],
  both: [
    [83, 8, 14],
    [25, 2, 6],
  ],
};

interface Drawn {
  readonly handedOver: number;
  readonly pixels: number;
  left: number;
  begun?: number;
  done?: number;
  isShown: boolean;
  isTold: boolean;
}

function timesAt(width: number): readonly [middle: number, most: number, fixed: number] {
  const next = Math.max(
    1,
    TIMES.findIndex(([known]) => known >= width),
  );
  const [a, b] = [TIMES[next - 1], TIMES[next]];
  if (!a || !b) throw new Error('No time is known for this width.');
  const share = Math.min(1, Math.max(0, Math.log(width / a[0]) / Math.log(b[0] / a[0])));
  return [a[1] + share * (b[1] - a[1]), a[2] + share * (b[2] - a[2]), a[3] + share * (b[3] - a[3])];
}

function chanceFrom(seed: number): { even(): number; bell(): number } {
  let state = seed * 7919 + 13;
  const even = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
  return { even, bell: () => Math.sqrt(-2 * Math.log(even())) * Math.cos(2 * Math.PI * even()) };
}

/** A chip with two programs on it. Whoever came first goes first, but for the other program, which goes in between. */
class BusyChip {
  readonly line: Drawn[] = [];
  readonly #others: readonly Other[];
  readonly #next: number[];
  readonly #chance: ReturnType<typeof chanceFrom>;
  #theirs = 0;
  /** How fast it runs, of the fastest that it can, and how busy it was of late. */
  #speed = 0.6;
  #busy = 0.5;

  constructor(others: readonly Other[], chance: ReturnType<typeof chanceFrom>) {
    this.#others = others;
    this.#chance = chance;
    this.#next = others.map(() => chance.even() * 50);
  }

  goOn(now: number): void {
    for (const [at, [every, least, most]] of this.#others.entries()) {
      if (now < (this.#next[at] ?? 0)) continue;
      this.#theirs += (least + this.#chance.even() * (most - least)) * 0.8;
      this.#next[at] = now + every * (0.85 + 0.3 * this.#chance.even());
    }
    const isBusy = this.#theirs > 0 || this.line.length > 0;
    const can = STEP * this.#speed;
    const forThem = Math.min(can, this.#theirs);
    this.#theirs -= forThem;
    const [one] = this.line;
    if (one && can > forThem) {
      one.begun ??= now;
      one.left -= can - forThem;
      if (one.left <= 0) {
        one.done = now + STEP;
        this.line.shift();
        this.#theirs += LAID_TOGETHER;
      }
    }
    // It runs as fast as it has to, so that it is busy for about three quarters of the time.
    this.#busy += ((Number(isBusy) - this.#busy) * STEP) / 60;
    this.#speed = Math.max(0.4, Math.min(1, this.#speed * (1 + ((this.#busy - 0.72) * STEP) / 25)));
  }
}

function ride(others: readonly Other[], seed: number): Readonly<Record<string, number>> {
  const chance = chanceFrom(seed);
  const [ease, chip]: [Ease, BusyChip] = [makeEase(), new BusyChip(others, chance)];
  const oneWay = (Math.log2(WIDE / CLOSE) / DOUBLINGS) * 1000;
  let pictures: Drawn[] = [];
  const [shownAt, seenAfter]: [number[], number[]] = [[], []];
  const slow = { in: 0, out: 0 };
  let [since, changes, before] = [9, 0, ''];
  for (let refresh = 0; refresh * REFRESH < 2 * oneWay; refresh += 1) {
    const now = refresh * REFRESH;
    const isOut = now >= oneWay;
    const doublings = (DOUBLINGS * (isOut ? now - oneWay : now)) / 1000;
    const width = isOut ? CLOSE * 2 ** doublings : WIDE * 2 ** -doublings;
    const isDone = ({ done }: Drawn, for_: number) => done !== undefined && done + for_ <= now;
    const ready = pictures.filter((one) => !one.isShown && isDone(one, 0.5));
    if (ready.length > 0) shownAt.push(now);
    for (const one of ready) {
      one.isShown = true;
      seenAfter.push(now - one.handedOver);
    }
    for (const one of pictures.filter((one) => !one.isTold && isDone(one, 0.8))) {
      one.isTold = true;
      ease.took((one.done ?? 0) - (one.begun ?? 0), one.pixels, now);
    }
    pictures = pictures.filter(({ isShown, isTold }) => !isShown || !isTold);
    const refreshes = { more: 1, 'as a rule': 2, half: 4 }[ease.often];
    if (refreshes > 1) slow[isOut ? 'out' : 'in'] += REFRESH / 1000;
    since += 1;
    const inLine = pictures.filter(({ isTold }) => !isTold);
    const [waiting, waitedFor] = [inLine.length, now - (inLine[0]?.handedOver ?? now)];
    if (since >= refreshes && !ease.leavesOut({ waiting, waitedFor, refreshes, now, isAtRest: false })) {
      since = 0;
      const pixels = ease.pixelsOf(ALL_PIXELS);
      const [middle, most, fixed] = timesAt(width);
      const own = middle * (fixed + ((1 - fixed) * pixels) / ALL_PIXELS);
      const left = own * (most / middle) ** (chance.bell() / 1.645);
      const one = { handedOver: now, pixels, left, isShown: false, isTold: false };
      pictures.push(one);
      chip.line.push(one);
      const is = `${refreshes} ${pixels}`;
      if (is !== before) changes += 1;
      before = is;
    }
    for (let at = 0; at < REFRESH; at += STEP) chip.goOn(now + at);
  }
  const gaps = shownAt.slice(1).map((at, nth) => at - (shownAt[nth] ?? 0));
  seenAfter.sort((a, b) => a - b);
  return {
    'seconds at 60 on the way in': slow.in,
    'on the way out': slow.out,
    'pictures a second': shownAt.length / ((2 * oneWay) / 1000),
    'gaps over 20 ms': gaps.filter((gap) => gap > 20).length,
    'seen after ms, for 95 of 100': seenAfter[Math.floor(0.95 * seenAfter.length)] ?? 0,
    changes,
  };
}

for (const [name, others] of Object.entries(OTHERS)) {
  if (ONLY && name !== ONLY) continue;
  const rides = Array.from({ length: TRIES }, (_, at) => ride(others, at + 1));
  const said = Object.keys(rides[0] ?? {}).map((what) => {
    const row = rides.map((one) => one[what] ?? 0).sort((a, b) => a - b);
    const [middle, least, most] = [row[row.length >> 1], row[0], row.at(-1)];
    return `${what} ${middle?.toFixed(1)} (${least?.toFixed(1)} to ${most?.toFixed(1)})`;
  });
  console.log(`${name}: ${said.join(', ')}`);
}

import { vi } from 'vitest';
import type { Bench } from '../../apps/rig/bench.ts';
import type { Rhythm } from '../../apps/rig/pictures.ts';
import type { Chip } from '../../engine/gpu/chip.ts';

/*
 * A laptop that is made up. Its clock, its screen and its chip do exactly what a test says, so what the rig ought to
 * read of it is known beforehand. Its time is made up as well, and a minute of it is over at once.
 */

/** What is true of the laptop. Times are in milliseconds. */
export interface Truth {
  /** From one refresh of the screen to the next. */
  readonly refresh: number;
  /** How long the chip works on a pass of a picture, at its full speed. Pictures are counted from 0. */
  readonly works: (pass: string, picture: number) => number;
  /** What sets the speed of the chip. Without one it always goes at its full speed. */
  readonly governor?: Governor;
  /** The chip starts on a picture so long before it is done with the last one, as a chip that works in tiles does. */
  readonly overlap?: number;
  /** After each picture the chip works for another program, for so long. */
  readonly lends?: number;
  /** How long it takes until the thread hears of something that the chip is done with. */
  readonly hears?: number;
  /** The thread hears of the chip at such steps only, and then of all that was done since the last. */
  readonly hearsEvery?: number;
  /** Whether there is a timer on the chip, and what it says at an instant. */
  readonly hasTimer?: boolean;
  readonly timerSays?: (instant: number) => number;
}

/**
 * A chip sets its own speed, to save power. This one looks at itself every so often, at how busy it was over a while.
 * Speeds are shares of the full one.
 */
export interface Governor {
  readonly every: number;
  readonly over: number;
  /** The speed that it takes next, by the speed that it has and by the share of the time that it was busy. */
  readonly next: (speed: number, busy: number) => number;
  /** It goes no slower than this, and it starts at this. */
  readonly least: number;
}

/** One picture as the laptop itself knows it: when it was handed over, and when the chip was done with it. */
export interface Made {
  readonly sent: number;
  readonly done: number;
  /** How long the chip had it to itself. */
  readonly worked: number;
}

export interface Pretend {
  readonly bench: Bench;
  /** What the laptop knows of each picture that was handed over. */
  readonly made: readonly Made[];
  /** Whether anybody still waits for the next refresh. */
  isAsked(): boolean;
  /** Something else keeps the thread busy for so long, now. */
  spend(ms: number): void;
  /** Something happens at an instant. */
  at(instant: number, happens: () => void): void;
  loseChip(): void;
  /** Lets the time of the laptop run until something has come of the work that is given. */
  live<Value>(work: Promise<Value>): Promise<Value>;
}

export function pretendLaptop(truth: Truth): Pretend {
  const { refresh, works, governor, overlap = 0, lends = 0, hears = 0, hearsEvery } = truth;
  const { hasTimer = true, timerSays = (instant) => instant } = truth;
  const made: Made[] = [];
  let events: { readonly at: number; readonly happens: () => void }[] = [];
  let [now, frame, busyUntil, asked] = [0, 0, 0, 0];
  let lose = (_: { message: string }) => {};
  const at = (instant: number, happens: () => void) => {
    events.push({ at: instant, happens });
  };
  /** Comes when the thread hears that the chip is done with all that it was given. */
  const heard = () => {
    const instant = Math.max(now, busyUntil) + hears;
    const told = hearsEvery ? hearsEvery * Math.ceil(instant / hearsEvery) : instant;
    return new Promise<void>((come) => at(told, come));
  };

  vi.stubGlobal('performance', { now: () => now, timeOrigin: 0 });
  vi.stubGlobal('requestAnimationFrame', (turn: (instant: number) => void) => {
    asked += 1;
    const id = asked;
    const next = frame + 1;
    at(next * refresh, () => {
      if (id !== asked) return;
      asked = 0;
      // Where the thread was busy for longer than a refresh, the browser tells of the last one only.
      frame = Math.max(next, Math.floor(now / refresh));
      turn(frame * refresh);
    });
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {
    asked = 0;
  });
  vi.stubGlobal('setTimeout', (happens: () => void, ms = 0) => at(now + ms, happens));
  vi.stubGlobal('GPUMapMode', { READ: 0 });
  vi.stubGlobal('GPUTextureUsage', { RENDER_ATTACHMENT: 0 });
  vi.stubGlobal('GPUBufferUsage', { QUERY_RESOLVE: 0, COPY_SRC: 0, COPY_DST: 0, MAP_READ: 0 });

  let [speed, looked] = [governor?.least ?? 1, 0];
  /** The speed of the chip by now, after every look at itself that has fallen due. */
  const speedNow = () => {
    for (; governor && looked + governor.every <= now; ) {
      looked += governor.every;
      const from = looked - governor.over;
      const busy = made.reduce((sum, { done, worked }) => {
        return sum + Math.max(0, Math.min(done, looked) - Math.max(done - worked, from));
      }, 0);
      speed = Math.min(1, Math.max(governor.least, governor.next(speed, busy / governor.over)));
    }
    return speed;
  };

  /** Where the timer writes down when passes start and end. A place that is written to again holds the later instant. */
  type Stamps = Map<number, { readonly at: number; readonly says: bigint }[]>;
  interface Asked {
    readonly querySet: Stamps;
    readonly beginningOfPassWriteIndex: number;
    readonly endOfPassWriteIndex: number;
  }
  /** The passes of a picture, what the timer is asked for, and where the answer is to go. */
  interface Work {
    readonly passes: { readonly label: string; readonly timestampWrites?: Asked }[];
    answersFrom?: { readonly stamps: Stamps; readonly first: number; readonly count: number };
    answersTo?: { stamps: () => BigInt64Array };
  }
  const submit = ([work]: readonly Work[]) => {
    if (work === undefined) return;
    const each = work.passes.map(({ label }) => works(label, made.length) / speedNow());
    const free = made.length === 0 ? 0 : busyUntil + lends;
    const from = Math.max(now, free - overlap);
    const worked = each.reduce((sum, ms) => sum + ms, 0);
    busyUntil = Math.max(now, free) + worked;
    made.push({ sent: now, done: busyUntil, worked });
    // The first pass seems to take the longer, by as much as the chip was still busy with the last picture.
    let clock = busyUntil - worked;
    const write = (stamps: Stamps | undefined, index: number | undefined, at: number) => {
      const says = 1_000_000_000_000n + BigInt(Math.round(1e6 * timerSays(at)));
      if (stamps === undefined || index === undefined) return;
      const written = stamps.get(index) ?? [];
      written.push({ at, says });
      stamps.set(index, written);
    };
    for (const [pass, { timestampWrites: asked }] of work.passes.entries()) {
      write(asked?.querySet, asked?.beginningOfPassWriteIndex, pass === 0 ? from : clock);
      clock += each[pass] ?? 0;
      write(asked?.querySet, asked?.endOfPassWriteIndex, clock);
    }
    const [{ answersFrom, answersTo }, done] = [work, clock];
    if (answersFrom === undefined || answersTo === undefined) return;
    const { stamps, first, count } = answersFrom;
    // The chip hands out what stands there when it is done with the picture, even where the next one wrote it.
    answersTo.stamps = () => {
      return BigInt64Array.from({ length: count }, (_, index) => {
        return (stamps.get(first + index) ?? []).findLast(({ at }) => at <= done)?.says ?? 0n;
      });
    };
  };
  const device = {
    lost: new Promise((answer) => {
      lose = answer;
    }),
    queue: { submit, onSubmittedWorkDone: heard, writeBuffer() {} },
    createQuerySet: (): Stamps => new Map(),
    createTexture: ({ size, format }: Pick<GPUTextureDescriptor, 'size' | 'format'>) => {
      return { createView: () => ({ size, format }), destroy() {} };
    },
    createBuffer: () => {
      const buffer = {
        stamps: () => new BigInt64Array(),
        mapAsync: heard,
        getMappedRange: () => buffer.stamps().buffer,
        unmap() {},
      };
      return buffer;
    },
    createCommandEncoder: () => {
      const work: Work = { passes: [] };
      const begin = (pass: Work['passes'][number]) => {
        work.passes.push(pass);
        return { end() {} };
      };
      return {
        beginRenderPass: begin,
        beginComputePass: begin,
        resolveQuerySet(stamps: Stamps, first: number, count: number) {
          work.answersFrom = { stamps, first, count };
        },
        copyBufferToBuffer(_from: unknown, _at: number, to: NonNullable<Work['answersTo']>) {
          work.answersTo = to;
        },
        finish: () => work,
      };
    },
  };
  const chip = {
    device,
    about: { vendor: '', architecture: '', description: '', isSoftware: false, hasTimer },
    held: new Map(),
    sending: { bytes: 0, send() {}, carry() {} },
    drawing: (work: () => void) => work(),
  } as unknown as Chip;
  const rhythm: Rhythm = { refresh, every: 1 };
  const bench = {
    chip,
    rhythm,
    screen: {
      canvas: { width: 320, height: 200 },
      getCurrentTexture: () => device.createTexture({ size: [320, 200], format: 'bgra8unorm' }),
    },
    format: 'bgra8unorm',
    isTiny: false,
    inputs: [],
    holdPage: () => Promise.reject(new Error('This laptop has no page to hold.')),
  } as unknown as Bench;

  return {
    bench,
    made,
    isAsked: () => asked > 0,
    spend(ms) {
      now += ms;
    },
    at,
    loseChip: () => lose({ message: 'It is gone.' }),
    async live(work) {
      let isOver = false;
      const ended = work.finally(() => {
        isOver = true;
      });
      ended.catch(() => {});
      for (;;) {
        // Everything that is waiting on the last event runs before the next one comes.
        await new Promise((settled) => setImmediate(settled));
        if (isOver) return ended;
        const [next] = events.toSorted((one, other) => one.at - other.at);
        if (next === undefined)
          throw new Error('Nothing more happens on this laptop, and the work is not over.');
        events = events.filter((event) => event !== next);
        now = Math.max(now, next.at);
        next.happens();
      }
    },
  };
}

/**
 * When a screen shows something new, refresh by refresh. At each refresh it takes the newest picture that was handed over
 * since the last, and shows the next one of those it took, if the chip is done with it.
 */
export function screenOf(made: readonly Pick<Made, 'sent' | 'done'>[], refresh: number): number[] {
  const taken: Pick<Made, 'sent' | 'done'>[] = [];
  const instants: number[] = [];
  const end = Math.max(...made.map(({ done }) => done)) + refresh * (made.length + 2);
  for (let turn = 0; turn * refresh < end; turn += 1) {
    const now = turn * refresh;
    const newest = made.filter(({ sent }) => sent < now && sent >= now - refresh).at(-1);
    if (newest) taken.push(newest);
    const [next] = taken;
    if (next === undefined || next.done > now) continue;
    taken.shift();
    instants.push(now);
  }
  return instants;
}

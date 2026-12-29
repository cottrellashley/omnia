/** How long the chip worked on one picture, in milliseconds. A browser may round these: Chrome does, to 0.1 ms. */
export interface PictureTimes {
  /** Which picture it was, counted from 1 on each chip. */
  readonly picture: number;
  /**
   * When its first pass started and its last one ended, by the clock of the chip. That clock starts anywhere, so only
   * the time between two such instants means something. A chip may start on a picture before the last one has ended.
   */
  readonly from: number;
  readonly until: number;
  /** From the one to the other. */
  readonly whole: number;
  /**
   * What each pass adds to the picture. Some chips start on a pass while others still run, and no moment counts for two.
   * So the sum is never more than the whole, and it is less only by the moments in which the chip did nothing.
   */
  readonly passes: Readonly<Record<string, number>>;
}

export interface Timers {
  /** The timers for a picture. There are none while too many pictures wait for their times. */
  timersFor(picture: number): PictureTimers | undefined;
}

export interface PictureTimers {
  /** Where the chip writes down when a pass starts and ends. A pass that nobody asks this for counts as no work. */
  writesOf(pass: number): GPURenderPassTimestampWrites;
  /** Ends the work of the picture with its times. Gives back what sends for them, once the work is on its way. */
  gather(encoder: GPUCommandEncoder): () => void;
}

/** How many pictures may wait for their times at once. Beyond that a picture goes untimed, and never waits. */
const WAITING = 4;

const BYTES_A_STAMP = 8;

export function makeTimers(
  device: GPUDevice,
  passes: readonly string[],
  tell: (times: PictureTimes) => void,
): Timers {
  const count = 2 * passes.length;
  const size = count * BYTES_A_STAMP;
  const stamps = device.createQuerySet({ label: 'timers', type: 'timestamp', count: WAITING * count });
  const resolved = device.createBuffer({
    label: 'timers',
    size,
    usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC,
  });
  const none = new Uint8Array(size);
  // A chip may start on a picture before it has handed out the times of the last one. So each picture on its way has
  // stamps of its own, and none is written over.
  const free = Array.from({ length: WAITING }, (_, at) => {
    const usage = GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ;
    const buffer = device.createBuffer({ label: `timers, on their way ${at}`, size, usage });
    return { first: at * count, buffer, last: new BigInt64Array(count) };
  });

  return {
    timersFor(picture) {
      const own = free.at(-1);
      if (own === undefined) return undefined;
      const { first, buffer } = own;
      const left = new Set(passes.keys());
      return {
        writesOf(pass) {
          left.delete(pass);
          return {
            querySet: stamps,
            beginningOfPassWriteIndex: first + 2 * pass,
            endOfPassWriteIndex: first + 2 * pass + 1,
          };
        },
        gather(encoder) {
          encoder.resolveQuerySet(stamps, first, count, resolved, 0);
          encoder.copyBufferToBuffer(resolved, 0, buffer, 0, size);
          // Where a pass wrote nothing down, the times of an older picture may still stand.
          for (const pass of left) encoder.clearBuffer(buffer, 2 * pass * BYTES_A_STAMP, 2 * BYTES_A_STAMP);
          return () => {
            // They are taken only now, so a picture that breaks before it is sent keeps none.
            free.pop();
            void read(own, picture);
          };
        },
      };
    },
  };

  async function read(own: (typeof free)[number], picture: number): Promise<void> {
    const { buffer, last } = own;
    let instants: BigInt64Array;
    try {
      await buffer.mapAsync(GPUMapMode.READ);
      // Whoever holds the chip may give it back between the answer and this line.
      instants = newOnesIn(new BigInt64Array(buffer.getMappedRange()), last);
    } catch {
      // The chip was lost or given back while the times were on their way, and they are gone with it.
      return;
    }
    const times = timesFrom(instants, passes);
    buffer.unmap();
    // A picture that the chip refuses writes nothing here. It has to find no times, and not those of this one.
    device.queue.writeBuffer(buffer, 0, none);
    free.push(own);
    if (times !== undefined) tell({ picture, ...times });
  }
}

/**
 * The instants that this picture wrote down itself, and 0 for all others. Some chips write nothing down for a pass that does
 * no work, and then the instant of an older picture still stands there. If it were believed, each picture would seem to take
 * as long as has gone by since then. `last` holds the last instant that was written in each place.
 */
function newOnesIn(instants: BigInt64Array, last: BigInt64Array): BigInt64Array {
  return instants.map((instant, at) => {
    if (instant === last[at]) return 0n;
    if (instant !== 0n) last[at] = instant;
    return instant;
  });
}

/**
 * The times of a picture, from the instants at which its passes started and ended, in nanoseconds. A chip may give
 * instants that run backwards, for example after it slept. An instant that it never wrote down reads as 0. In both
 * cases there is no time to tell. Only where both instants of a pass are 0, and not those of all, the picture did without
 * that pass, and it took no time.
 */
export function timesFrom(
  stamps: BigInt64Array,
  passes: readonly string[],
): Omit<PictureTimes, 'picture'> | undefined {
  const ran = passes.flatMap((name, at) => {
    const [start = 0n, end = 0n] = stamps.subarray(2 * at, 2 * at + 2);
    return start === 0n && end === 0n ? [] : [{ name, start, end }];
  });
  const origin = ran[0]?.start;
  if (origin === undefined || ran.some(({ start, end }) => start === 0n || end < start)) return undefined;
  const spans = ran.map(({ name, start, end }) => {
    return { name, start: Number(start - origin), end: Number(end - origin) };
  });
  const first = Math.min(...spans.map(({ start }) => start));
  // Where two passes run at once, the moment counts for the one that started first.
  let last = first;
  const added = new Map<string, number>();
  for (const { name, start, end } of spans.toSorted((one, other) => one.start - other.start)) {
    added.set(name, Math.max(0, end - Math.max(start, last)) / 1e6);
    last = Math.max(last, end);
  }
  return {
    from: Number(origin + BigInt(first)) / 1e6,
    until: Number(origin + BigInt(last)) / 1e6,
    whole: (last - first) / 1e6,
    passes: Object.fromEntries(passes.map((name) => [name, added.get(name) ?? 0])),
  };
}

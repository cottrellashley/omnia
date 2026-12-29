import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { makeTimers, type PictureTimes, timesFrom } from '../../engine/gpu/timers.ts';
import { randomWholes } from '../random.ts';

afterEach(() => vi.unstubAllGlobals());

/** An instant far from zero, as a chip gives it, in nanoseconds. */
const START = 9_123_456_789_012_345n;
const at = (...instants: number[]) => new BigInt64Array(instants.map((instant) => START + BigInt(instant)));
/** The same instant as the engine tells it, in milliseconds. */
const told = (instant: number) => expect.closeTo(Number(START) / 1e6 + instant, 5);

test('each pass is timed from its start to its end, and the picture from its first start to its last end', () => {
  const times = timesFrom(at(0, 1_500_000, 1_600_000, 1_850_000), ['surfaces', 'tone']);
  expect(times).toEqual({
    ...{ from: told(0), until: told(1.85), whole: 1.85 },
    passes: { surfaces: 1.5, tone: 0.25 },
  });
});

test('where two passes run at once, the moment counts for the one that started first', () => {
  const inside = timesFrom(at(0, 3_000_000, 1_000_000, 2_000_000), ['surfaces', 'light']);
  expect(inside).toEqual({ from: told(0), until: told(3), whole: 3, passes: { surfaces: 3, light: 0 } });
  const beyond = timesFrom(at(0, 3_000_000, 1_000_000, 5_000_000), ['surfaces', 'light']);
  expect(beyond).toEqual({ from: told(0), until: told(5), whole: 5, passes: { surfaces: 3, light: 2 } });
});

test('the passes add up to the moments in which the chip was at work, however they overlap', () => {
  const random = randomWholes(11n);
  for (let round = 0; round < 500; round += 1) {
    const spans = Array.from({ length: random(1, 6) }, () => {
      const start = random(0, 30);
      return [start, start + random(0, 12)] as const;
    });
    const names = spans.map((_, pass) => `pass ${pass}`);
    const times = timesFrom(at(...spans.flat().map((instant) => 1e6 * instant)), names);
    const isAtWork = (moment: number) => spans.some(([start, end]) => start <= moment && moment < end);
    const atWork = Array.from({ length: 42 }, (_, moment) => moment).filter(isAtWork).length;
    const each = Object.values(times?.passes ?? {});
    expect(Math.min(...each)).toBeGreaterThanOrEqual(0);
    expect(each.reduce((sum, ms) => sum + ms, 0)).toBeCloseTo(atWork, 6);
  }
});

test('a picture starts with whichever of its passes the chip took up first', () => {
  const times = timesFrom(at(500_000, 2_000_000, 0, 1_000_000), ['surfaces', 'light']);
  expect(times).toEqual({ from: told(0), until: told(2), whole: 2, passes: { surfaces: 1, light: 1 } });
});

test('a pass that ends before it starts leaves the picture untimed', () => {
  expect(timesFrom(at(0, 1_000_000, 900_000, 800_000), ['surfaces', 'tone'])).toBeUndefined();
});

test.for([0, 1, 2, 3])(
  'an instant that the chip never wrote down leaves the picture untimed: %i',
  (missing) => {
    const stamps = at(0, 1_000_000, 1_100_000, 1_200_000);
    stamps[missing] = 0n;
    expect(timesFrom(stamps, ['surfaces', 'tone'])).toBeUndefined();
  },
);

test('a pass that a picture did without takes no time, wherever it stands', () => {
  const [ground, nothing] = [
    [1_000_000n, 3_000_000n],
    [0n, 0n],
  ] as const;
  const light = [3_000_000n, 4_000_000n] as const;
  const names = ['shadows', 'surfaces', 'light', 'samples'];
  const times = timesFrom(BigInt64Array.from([...nothing, ...ground, ...light, ...nothing]), names);
  expect(times).toEqual({
    from: 1,
    until: 4,
    whole: 3,
    passes: { shadows: 0, surfaces: 2, light: 1, samples: 0 },
  });
  expect(timesFrom(new BigInt64Array(8), names)).toBeUndefined();
});

/** A chip that is made up. Each picture that it draws writes down the instants that are next in the list. */
function madeUp({ passes = ['gas'], pictures }: { passes?: string[]; pictures: readonly BigInt64Array[] }) {
  vi.stubGlobal('GPUMapMode', { READ: 1 });
  vi.stubGlobal('GPUBufferUsage', { QUERY_RESOLVE: 0, COPY_SRC: 0, COPY_DST: 0, MAP_READ: 0 });
  const next = [...pictures];
  const createBuffer = () => {
    const holds = new BigInt64Array(2 * passes.length);
    return { holds, async mapAsync() {}, getMappedRange: () => holds.buffer, unmap() {} };
  };
  const writeBuffer = ({ holds }: ReturnType<typeof createBuffer>, at: number, bytes: Uint8Array) => {
    new Uint8Array(holds.buffer).set(bytes, at);
  };
  const device = { createQuerySet: () => ({}), createBuffer, queue: { writeBuffer } };
  const encoder = {
    resolveQuerySet() {},
    copyBufferToBuffer(_from: unknown, _at: number, { holds }: { holds: BigInt64Array }) {
      holds.set(next.shift() ?? []);
    },
  };
  const tell = vi.fn<(times: PictureTimes) => void>();
  const timers = makeTimers(device as unknown as GPUDevice, passes, tell);
  return {
    timers,
    times: () => tell.mock.calls.map(([times]) => times),
    told: () => tell.mock.calls.map(([{ picture }]) => picture),
    /** Draws one picture. The chip refuses it whole where `isRefused`, and then nothing in it is done. */
    async draw(picture: number, isRefused = false) {
      const refusing = { resolveQuerySet() {}, copyBufferToBuffer() {} };
      const own = timers.timersFor(picture);
      for (const pass of passes.keys()) own?.writesOf(pass);
      own?.gather((isRefused ? refusing : encoder) as unknown as GPUCommandEncoder)();
      await new Promise((settled) => setImmediate(settled));
    },
  };
}

test('a picture that the chip refuses is not told with the times of an older one', async () => {
  const { draw, told } = madeUp({ pictures: [at(0, 1), at(2, 3), at(4, 5)] });
  await draw(1);
  await draw(2, true);
  await draw(3);
  await draw(4, true);
  await draw(5);
  expect(told()).toEqual([1, 3, 5]);
});

test('a pass that a picture does without is not told with the times of an older one', async () => {
  vi.stubGlobal('GPUMapMode', { READ: 1 });
  vi.stubGlobal('GPUBufferUsage', { QUERY_RESOLVE: 0, COPY_SRC: 0, COPY_DST: 0, MAP_READ: 0 });
  const holds = at(0, 1_000_000, 1_000_000, 5_000_000);
  const createBuffer = () => ({ async mapAsync() {}, getMappedRange: () => holds.buffer, unmap() {} });
  const device = { createQuerySet: () => ({}), createBuffer, queue: { writeBuffer() {} } };
  const clearBuffer = (_: unknown, from: number, size: number) =>
    new Uint8Array(holds.buffer).fill(0, from, from + size);
  const encoder = { resolveQuerySet() {}, copyBufferToBuffer() {}, clearBuffer };
  const tell = vi.fn();
  const own = makeTimers(device as unknown as GPUDevice, ['surfaces', 'gas'], tell).timersFor(1);
  own?.writesOf(0);
  own?.gather(encoder as unknown as GPUCommandEncoder)();
  await new Promise((settled) => setImmediate(settled));
  expect(tell).toHaveBeenCalledWith(expect.objectContaining({ whole: 1, passes: { surfaces: 1, gas: 0 } }));
});

test('a pass that ran without work is not told with the times of an older picture', async () => {
  const written = [
    at(0, 1_000_000, 1_000_000, 5_000_000),
    // From here on nothing is written down for the second pass. The chip is quick, and the old instants still stand.
    ...[1, 2, 3].map((later) => {
      const now = later * 16_000_000;
      return at(now, now + 1_000_000, 1_000_000, 5_000_000);
    }),
    at(64_000_000, 65_000_000, 65_000_000, 67_000_000),
  ];
  const { draw, times } = madeUp({ passes: ['surfaces', 'gas'], pictures: written });
  for (const [picture] of written.entries()) await draw(picture + 1);
  expect(times().map(({ whole }) => whole)).toEqual([5, 1, 1, 1, 3]);
  expect(times().map(({ passes }) => passes.gas)).toEqual([4, 0, 0, 0, 2]);
});

test('pictures that break before they are sent take no timers from the later ones', async () => {
  const { timers, draw, told } = madeUp({ pictures: [at(0, 1)] });
  for (let picture = 1; picture < 10; picture += 1) expect(timers.timersFor(picture)).toBeDefined();
  await draw(10);
  expect(told()).toEqual([10]);
});

test.for([
  { what: 'before they came', mapAsync: () => Promise.reject(new Error('The chip is gone.')) },
  { what: 'just as they came', mapAsync: () => Promise.resolve() },
])('times go with a chip that is given back $what, and nothing breaks', async ({ mapAsync }) => {
  const faults: unknown[] = [];
  const hear = (fault: unknown) => faults.push(fault);
  process.on('unhandledRejection', hear);
  onTestFinished(() => void process.off('unhandledRejection', hear));
  vi.stubGlobal('GPUMapMode', { READ: 1 });
  vi.stubGlobal('GPUBufferUsage', { QUERY_RESOLVE: 0, COPY_SRC: 0, COPY_DST: 0, MAP_READ: 0 });
  const getMappedRange = () => {
    throw new Error('Nothing can be read of a chip that is gone.');
  };
  const device = { createQuerySet: () => ({}), createBuffer: () => ({ mapAsync, getMappedRange }) };
  const tell = vi.fn();
  const timers = makeTimers(device as unknown as GPUDevice, ['gas'], tell);
  const encoder = {
    resolveQuerySet() {},
    copyBufferToBuffer() {},
    clearBuffer() {},
  } as unknown as GPUCommandEncoder;
  timers.timersFor(1)?.gather(encoder)();
  await new Promise((settled) => setImmediate(settled));
  expect(faults).toEqual([]);
  expect(tell).not.toHaveBeenCalled();
});

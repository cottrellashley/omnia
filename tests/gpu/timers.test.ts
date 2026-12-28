import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { makeTimers, timesFrom } from '../../engine/gpu/timers.ts';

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

test('passes that overlap are not added up', () => {
  const times = timesFrom(at(0, 3_000_000, 1_000_000, 2_000_000), ['surfaces', 'light']);
  expect(times).toEqual({ from: told(0), until: told(3), whole: 3, passes: { surfaces: 3, light: 1 } });
});

test('a picture starts with whichever of its passes the chip took up first', () => {
  const times = timesFrom(at(500_000, 2_000_000, 0, 1_000_000), ['surfaces', 'light']);
  expect(times).toEqual({ from: told(0), until: told(2), whole: 2, passes: { surfaces: 1.5, light: 1 } });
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
  const encoder = { resolveQuerySet() {}, copyBufferToBuffer() {} } as unknown as GPUCommandEncoder;
  timers.timersFor(1)?.gather(encoder)();
  await new Promise((settled) => setImmediate(settled));
  expect(faults).toEqual([]);
  expect(tell).not.toHaveBeenCalled();
});

import { expect, test } from 'vitest';
import { sharedInputs } from '../../engine/load/fetcher/shared.ts';

test('a wave of ground pieces can share more source maps than fit in the completed cache', async () => {
  const read = sharedInputs<number, number>(24);
  const release = Promise.withResolvers<void>();
  const visits = new Map<number, number>();
  const input = async (n: number) => {
    visits.set(n, (visits.get(n) ?? 0) + 1);
    await release.promise;
    return n;
  };
  const wave = Array.from({ length: 100 }, () =>
    Promise.all(Array.from({ length: 86 }, (_, n) => read(n, input))),
  );
  expect(visits.size).toBe(86);
  expect(Math.max(...visits.values())).toBe(1);
  release.resolve();
  const all = await Promise.all(wave);
  for (const row of all) expect(row).toEqual(Array.from({ length: 86 }, (_, n) => n));
  // Holding a result uses one of the same 24 places as before.
  for (let n = 85; n >= 0; n--) await read(n, input);
  expect([...visits.values()].filter((v) => v === 1)).toHaveLength(24);
});

test('recently used results stay, unfinished requests leave on failure, and different pages stay independent', async () => {
  const read = sharedInputs<string, string>(2);
  let starts = 0;
  const give = async (s: string) => {
    starts++;
    return s;
  };
  await read('one', give);
  await read('two', give);
  await read('one', give);
  await read('three', give);
  await read('one', give);
  expect(starts).toBe(3);
  await read('two', give);
  expect(starts).toBe(4);

  const cancelled = Promise.withResolvers<string>();
  const own = read('page', () => cancelled.promise);
  const crowd = Array.from({ length: 60 }, () => read('page', give));
  await expect(read('other', give)).resolves.toBe('other');
  cancelled.reject(new Error('recalled'));
  await expect(own).rejects.toThrow('recalled');
  await expect(Promise.all(crowd)).resolves.toEqual(Array(60).fill('page'));
  expect(starts).toBe(6);
  await expect(
    read('bad', async () => {
      throw new Error('bad page');
    }),
  ).rejects.toThrow('bad page');
  await expect(read('bad', give)).resolves.toBe('bad');
});

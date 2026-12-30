import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { expect, test } from 'vitest';

test('the Manhattan observations predate the snapshot and the city no longer appears in one year', () => {
  const path = resolve(import.meta.dirname, '../../content/new-york/ground.json.dates');
  const { starts, years, earlier } = JSON.parse(readFileSync(path, 'utf8'));
  expect(starts['block:new-york/town']).toEqual('1624-07-02');
  expect(starts['block:new-york/one-world-trade-center']).toBe(2014);
  const data = inflateSync(Buffer.from(years, 'base64'));
  const prior = inflateSync(Buffer.from(earlier, 'base64'));
  const counts = [0, 0, 0, 0];
  let matches = 0,
    overlap = 0,
    former = 0;
  for (let at = 0; at < data.length; at += 2) {
    const start = data.readInt16LE(at);
    const before = prior.readInt16LE(at);
    if (start > 0) matches++;
    if (before > 0) former++;
    if (before >= Math.abs(start)) overlap++;
    for (const [i, y] of [1900, 1950, 2024, 2025].entries())
      if (Math.abs(start) <= y) counts[i] = (counts[i] ?? 0) + 1;
  }
  expect(overlap).toBe(0);
  expect(former).toBeGreaterThan(50000);
  expect(matches).toBeGreaterThan(75000);
  expect(counts).toEqual([29791, 94686, 125497, 125644]);
});

test('only the two memorial pools take the opening year in the New York water column', () => {
  const path = resolve(import.meta.dirname, '../../content/new-york/ground.json.dates');
  const { layers } = JSON.parse(readFileSync(path, 'utf8'));
  const dates = inflateSync(Buffer.from(layers.water, 'base64'));
  const starts = new Map<number, number>();
  for (let i = 0; i < dates.length; i += 2) {
    const year = dates.readInt16LE(i);
    if (year) starts.set(i / 2, year);
  }
  expect([...starts]).toEqual([
    [86, 2011],
    [88, 2011],
  ]);
});

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import directory from '../../apps/omnia/atlas/directory.json' with { type: 'json' };
import { type Episode, intervals, kinds, sample, series, time } from '../../apps/omnia/atlas/records.ts';
import { gregorian } from '../../contract/time/gregorian.ts';
import { catalogue, episode } from '../../tools/atlas/index.ts';

const source = join(import.meta.dirname, '../../apps/omnia/atlas/nature');
const events: Episode[] = readdirSync(source)
  .filter((name) => name.endsWith('.json'))
  .map((name) => JSON.parse(readFileSync(join(source, name), 'utf8')));
const calendar = gregorian('2000-01-01').value;
if (!calendar) throw Error('Calendar unavailable');

test('the published directory agrees with every independently installed district and natural event', () => {
  const rows = catalogue();
  expect(rows).toEqual(directory);
  expect(rows.filter((r) => r.kind === 'district').length).toBeGreaterThanOrEqual(100);
  expect(rows.filter((r) => r.kind === 'district' && r.site).length).toBeGreaterThanOrEqual(7);
  expect(events.length).toBeGreaterThanOrEqual(100);
  expect(new Set(events.map((e) => e.kind))).toEqual(new Set(kinds));
});

test('every supplied frame is recovered exactly in both directions, without extending the track', () => {
  for (const event of events) {
    const track = series(event, calendar);
    for (const knot of [...track, ...track.toReversed()])
      expect(sample(track, knot.at), event.id).toEqual(knot);
    expect(sample(track, time(calendar, event.start) - 1)).toBeUndefined();
    expect(sample(track, time(calendar, event.end) + 1)).toBeUndefined();
  }
});

test('a crossing of the date line and north takes the short arc', () => {
  const a = { at: -1, centre: [179, 4] as const, length: 1, breadth: 3, bearing: 350, strength: 0 };
  const b = { at: 1, centre: [-179, 6] as const, length: 3, breadth: 1, bearing: 10, strength: 1 };
  expect(sample([a, b], 0)).toEqual({
    at: 0,
    centre: [-180, 5],
    length: 2,
    breadth: 2,
    bearing: 360,
    strength: 0.5,
  });
});

test('time lookup agrees with a full scan including both ends and dates long before year zero', () => {
  const rows = events.map((e) => ({ id: e.id, from: time(calendar, e.start), to: time(calendar, e.end) }));
  const find = intervals(rows);
  for (const row of rows)
    for (const t of [row.from - 1, row.from, (row.from + row.to) / 2, row.to, row.to + 1]) {
      expect(
        find(t)
          .map((r) => r.id)
          .sort(),
      ).toEqual(
        rows
          .filter((r) => r.from <= t && r.to >= t)
          .map((r) => r.id)
          .sort(),
      );
    }
});

test('invalid episodes cannot be indexed', () => {
  const event = events[0];
  if (!event) throw Error('No events');
  expect(() => episode({ ...event, sources: [] })).toThrow(/sources/);
  expect(() => episode({ ...event, ground: [181, 0] })).toThrow(/location/);
  expect(() => episode({ ...event, frames: event.frames.toReversed() })).toThrow(/frame/);
  expect(() => episode({ ...event, focus: 3000 })).toThrow(/focus/);
});

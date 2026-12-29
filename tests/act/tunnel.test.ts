import { expect, test } from 'vitest';
import { changeFor, earthProcesses } from '../../apps/omnia/change.ts';
import type { Catalogue, Process } from '../../contract/processes.ts';
import { compareDates } from '../../contract/time/dates.ts';
import { readGivenDate } from '../../contract/time/given.ts';
import { crossed, notchAt } from '../../contract/time/notches.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import { boundaries, compileProcess, factAt, type ProcessPage } from '../../engine/act/processes.ts';
import { gregorianFrom, sound } from '../contract/time/made-up.ts';

const catalogue: Catalogue = {
  ...earthProcesses,
  'opening.ceremony': {
    input: 'inauguration record',
    model: 'inferred inauguration',
    bake: 'date of the ceremony',
    draw: ['event', 'event', 'event'],
  },
};
const calendar = gregorianFrom('2000-01-01');
const coverage = sound(calendar.read('1994'));
const when = (day: string) => sound(readGivenDate(`1994-${day}`, calendar));
const oneDay = { days: 1, nanoseconds: 0 };
// The shared link, portal positions and regional support are illustrative.
const link = {
  id: 'block:trial/link',
  supportM: 100_000,
  portals: [
    [1, 51],
    [2, 50],
  ],
} as const;
const precision = { maxSupportM: link.supportM, maxDoubt: oneDay };
const portal: View = {
  release: 'trial',
  chosen: 'block:trial/earth',
  pin: { follows: 'place' },
  angles: { stars: [0, 0], ground: link.portals[0] },
  width: 28,
  date: when('07-26').date,
  pace: STILL,
  layers: [],
  marks: [],
};

function first(name: string, day: string, hypothetical = false) {
  const { date, doubt } = when(day);
  const opening = name === 'opening';
  const footprint = `block:channel-tunnel/${name}`;
  const record = {
    kind: opening ? 'inauguration record' : 'service record',
    source: hypothetical ? 'block:trial/hypothesis' : 'block:getlink/history',
    supportM: link.supportM,
    doubt,
  };
  const process: Process = {
    release: portal.release,
    domain: link.id,
    revision: hypothetical ? 'what-if' : 'chronology',
    field: {
      frame: portal.chosen,
      subject: 'block:channel-tunnel',
      footprint,
      property: opening ? 'opening.ceremony' : 'transport.access',
      unit: 'first occurred by',
    },
    coverage,
    detail: oneDay,
    claims: [
      { ...record, id: `${footprint}/before`, from: coverage.from, to: date, value: false },
      { ...record, id: `${footprint}/since`, from: date, to: coverage.to, value: true },
    ],
  };
  return compileProcess(catalogue, process);
}

// Getlink, 1994, https://www.getlinkgroup.com/en/our-group/history/
// Each entry asks whether the first event has occurred by the given day.
// The single freight trip says nothing about subsequent trains or availability.
const truck = first('truck-shuttle', '07-25');
const pages = [
  first('opening', '05-06'),
  first('first-international-freight', '06-01'),
  truck,
  first('eurostar', '11-14'),
  first('car-shuttle', '12-22'),
];

function expectFirsts(records: readonly ProcessPage[], day: string, occurred: boolean[]) {
  const { date } = when(day);
  expect(records.map((p) => factAt(p.source, p, date, precision))).toMatchObject(
    occurred.map((value) => ({ state: 'recorded', value })),
  );
}

test('the Channel Tunnel has five independent firsts, recoverable in either direction', () => {
  const start = when('05-01').date,
    end = when('12-31').date;
  // Merge only the changes inside the year, excluding the edges of page coverage.
  const dates = pages.flatMap((p) => boundaries(p, start, end)).sort(compareDates);
  const expected = ['05-06', '06-01', '07-25', '11-14', '12-22'].map((day) => when(day).date);
  const a = notchAt(dates, start),
    b = notchAt(dates, end);
  expect(crossed(dates, a, b)).toEqual(expected);
  expect(crossed(dates, b, a)).toEqual(expected.toReversed());
  expectFirsts(pages, '08-01', [true, true, true, false, false]);
  for (const page of pages)
    if (page !== truck)
      expect(factAt(truck.source, page, portal.date, precision)).toEqual({ state: 'pending' });
  // The calendar retains the doubt of a day-only source, even at the portal.
  expect(factAt(truck.source, truck, when('07-25').date, { ...precision, maxDoubt: STILL })).toEqual({
    state: 'unknown',
    reason: 'precision',
  });
});

test('rewinding 26 to 24 July at Satellite returns to the same portal before truck shuttles', () => {
  const earlier = when('07-24').date,
    later = portal.date;
  let current = portal;
  for (const [width, date, band] of [
    [28, later, 'Bird'],
    [10_000, later, 'Plane'],
    [2_000_000, later, 'above'],
    [100_000, later, 'Satellite'],
    [100_000, earlier, 'Satellite'],
    [10_000, earlier, 'Plane'],
    [28, earlier, 'Bird'],
    [0.1, earlier, 'below'],
    [28, earlier, 'Bird'],
  ] as const) {
    const view: View = { ...current, width, date };
    const result = changeFor(view, truck.source, truck, precision, { from: current.date });
    if (band === 'above' || band === 'below') {
      expect(result).toEqual({ handoff: band, view, request: truck.source });
    } else {
      expect(result).toMatchObject({
        band,
        fact: { state: 'recorded', value: compareDates(date, later) === 0 },
        crossed: compareDates(current.date, date) ? [when('07-25').date] : [],
      });
      if (band === 'Bird') expect(result.draw).toBe('regional context only');
      const direct = changeFor(view, truck.source, truck, precision);
      expect(direct.crossed).toEqual([]);
      expect(result.fact).toEqual(direct.fact);
    }
    current = result.view ?? view;
    expect(current.pin).toEqual({ follows: 'place' });
    expect(current.angles.ground).toEqual(link.portals[0]);
  }
});

test('a hypothetical revision changes only the truck milestone', () => {
  const before = structuredClone(pages);
  const later = first('truck-shuttle', '07-27', true);
  expect(later.source.domain).toBe(link.id);
  expect(later.source.field).toEqual(truck.source.field);
  expect(factAt(later.source, truck, portal.date, precision)).toEqual({ state: 'pending' });
  expect(boundaries(later, when('08-01').date, portal.date)).toEqual([when('07-27').date]);
  const edited = pages.map((page) => (page === truck ? later : page));
  expectFirsts(edited, '07-26', [true, true, false, false, false]);
  expectFirsts(pages, '07-26', [true, true, true, false, false]);
  expect(pages).toEqual(before);
});

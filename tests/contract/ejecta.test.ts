import { expect, test } from 'vitest';
import { ejecta } from '../../contract/ejecta.ts';
import { read } from '../../contract/reading.ts';
import { gregorianFrom } from './time/made-up.ts';

const rule = ejecta({ calendar: gregorianFrom('2000-01-01') });
const launch = {
  seed: 7,
  from: [0, 0],
  pole: [0, 90],
  to: [90, 0],
  axis: [0, 90],
  period: '8 hours',
  after: '180 minutes',
  takes: '3 hours',
  distance: 4e6,
  mass: 2e19,
  fallback: 0.5,
  escape: 0.25,
  core: 0.05,
};

test('a second impact can choose its own pole, distance and clock', () => {
  const record = read(rule, launch);
  expect(record.faults).toBeUndefined();
  expect(record.value?.after).toEqual(record.value?.takes);
  expect(record.value?.from).toEqual([0, 0]);
});

test('a launch needs perpendicular axes, an orbit and material left to collect', () => {
  for (const change of [
    { pole: launch.from },
    { axis: launch.to },
    { distance: 0 },
    { distance: Number.MAX_VALUE },
    { period: '0 hours' },
    { core: 1 },
    { escape: 0.5 },
    { fallback: -0.1 },
    { mass: 0 },
    { seed: 0.5 },
  ])
    expect(read(rule, { ...launch, ...change }).faults).toBeDefined();
});

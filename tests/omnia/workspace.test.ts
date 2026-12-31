import { expect, test } from 'vitest';
import { activities, activity, matchesActivity } from '../../apps/omnia/activities.ts';
import { earthMap, textSize } from '../../apps/omnia/workspace.ts';

test('only an Earth surface within the two map instruments’ coverage offers map layers', () => {
  const earth = 'block:cosmos/earth';
  for (const width of [12_000, 11_400_000, 30_000_000]) {
    expect(earthMap(earth, width)).toBe(true);
    expect(earthMap('block:cosmos/moon', width)).toBe(false);
    expect(earthMap(undefined, width)).toBe(false);
  }
  expect(earthMap(earth, 11_999)).toBe(false);
  expect(earthMap(earth, 30_000_001)).toBe(false);
});

test('only the three text settings can reach the Tile', () => {
  for (const value of ['compact', 'standard', 'large']) expect(textSize(value)).toBe(value);
  expect(textSize(null)).toBe('compact');
  expect(textSize('huge')).toBe('compact');
});

test('activities have distinct tab ids and accept a mix of titles, subjects and formats', () => {
  for (const item of activities) {
    expect(activity(item.id)).toBe(item);
    expect(matchesActivity(item, '')).toBe(true);
    expect(matchesActivity(item, item.kind)).toBe(true);
    expect(matchesActivity(item, item.title)).toBe(true);
  }
  const matches = (query: string) =>
    activities.filter((item) => matchesActivity(item, query)).map((item) => item.id);
  expect(matches('night  EARTH')).toContain('daylight');
  expect(matches('simulation mirror')).toEqual(['echo']);
  expect(matches('mirror seasons')).toEqual([]);
  expect(activity('block:cosmos/earth')).toBeUndefined();
});

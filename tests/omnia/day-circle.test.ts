import { expect, test } from 'vitest';
import { dayCircle } from '../../apps/omnia/day-circle.ts';
import { daylight } from '../../apps/omnia/daylight.ts';

test('the rotating point and the Sun always agree on which side of sunset a person is on', () => {
  for (const month of [0, 2, 5, 7, 8, 11]) {
    const position = dayCircle(month);
    for (const latitude of [-90, -70, -23.4, 0, 41, 66.6, 90]) {
      for (const hour of [0, 4.5, 6, 12, 15, 18, 23.5, 24]) {
        const { x, y, z } = position(latitude, hour);
        expect(Math.hypot(x, y, z)).toBeCloseTo(1, 12);
        expect(x).toBeCloseTo(Math.sin((daylight(latitude, month, hour).altitude * Math.PI) / 180), 12);
      }
    }
  }
});

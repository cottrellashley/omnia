import { LIGHT_YEAR } from './words.ts';

const year = 365.25 * 86400;
const units: readonly [number, string][] = [
  [1e9 * year, 'billion years'],
  [1e6 * year, 'million years'],
  [year, 'years'],
  [86400, 'days'],
  [3600, 'hours'],
  [60, 'min'],
  [1, 's'],
  [1e-3, 'ms'],
  [1e-6, 'µs'],
  [1e-9, 'ns'],
  [1e-12, 'ps'],
  [1e-15, 'fs'],
  [1e-18, 'as'],
];

/** The fixed ruler in the experiment has no expansion, delay at the mirror or medium. */
export function travelTime(metres: number) {
  if (!metres) return '0 s';
  const seconds = metres / (LIGHT_YEAR / year);
  for (const [size, unit] of units) {
    const amount = Number((seconds / size).toPrecision(3));
    if (amount < 1) continue;
    const name = amount === 1 && ['years', 'hours', 'days'].includes(unit) ? unit.slice(0, -1) : unit;
    return `${amount.toLocaleString('en-US')} ${name}`;
  }
  return `${seconds.toExponential(2)} s`;
}

/** Both legs use the same speed. Progress measures distance as a fraction of the entire span. */
export function signalAt(mirror: number, elapsed: number) {
  const distance = Math.min(2 * mirror, Math.max(0, elapsed));
  return {
    position: mirror - Math.abs(distance - mirror),
    returning: distance >= mirror,
    done: distance >= 2 * mirror,
    distance,
  };
}

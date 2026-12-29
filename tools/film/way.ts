import type { Shot } from './in-page.ts';

/* The views of a way, one after the other, as words of the link of a view. */

/** Widths from one to another, evenly by halves, with so many pictures for each doubling. Both ends are among them. */
export function zoomOf(from: number, to: number, each: number): Shot[] {
  const many = Math.max(1, Math.round(Math.abs(Math.log2(from / to)) * each));
  return Array.from({ length: many + 1 }, (_, at) => {
    const width = at === many ? to : from * (to / from) ** (at / many);
    return { label: lengthInWords(width), words: { width: `${width}` } };
  });
}

/** Units of length, from the largest down, in metres. */
const UNITS: readonly (readonly [metres: number, name: string])[] = [
  [9.4607e24, 'billion ly'],
  [9.4607e21, 'million ly'],
  [9.4607e15, 'ly'],
  [1.495978707e11, 'au'],
  [1e3, 'km'],
  [1, 'm'],
  [1e-2, 'cm'],
  [1e-3, 'mm'],
  [1e-6, 'µm'],
  [1e-9, 'nm'],
  [1e-12, 'pm'],
  [1e-15, 'fm'],
];

/** A length in three digits, in the largest unit that it fills. */
export function lengthInWords(metres: number): string {
  const [size, name] = UNITS.find(([size]) => metres >= size * 0.9995) ?? [1, 'm'];
  const many = Number((metres / size).toPrecision(3));
  return `${many >= 1000 ? many.toLocaleString('en') : many} ${name}`;
}

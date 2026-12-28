import { type Reading, read } from './reading.ts';
import type { ExactDate } from './time/dates.ts';
import { type View, view } from './view.ts';

/**
 * A view as words for an address. It opens on a still, so the pace is left out.
 *
 * Each number is written in the fewest digits that give the very same number back.
 */
export function linkOf({ release, chosen, pin, angles, away, width, date, layers, marks }: View): string {
  const words: [field: string, word: string | undefined][] = [
    ['release', release],
    ['chosen', chosen],
    ['follows', pin.follows],
    ['plate', pin.rides?.plate],
    ['on', pin.rides && dateIn(pin.rides.on)],
    ['substance', pin.substance],
    ['stars', inWords(angles.stars)],
    ['ground', angles.ground && inWords(angles.ground)],
    ['sample', angles.sample && inWords(angles.sample)],
    ['away', away && inWords([away.since, ...away.by, away.turned])],
    ['width', inWords([width])],
    ['date', dateIn(date)],
    ...layers.map((layer): [string, string] => ['layer', layer]),
    ...marks.map(({ thing, style }): [string, string] => ['mark', `${style}@${thing}`]),
  ];
  return words.flatMap(([field, word]) => (word === undefined ? [] : `${field}=${escaped(word)}`)).join('&');
}

/**
 * Reads the words of an address back into a view. Words that it does not know are left for others. Of those that it
 * knows, only a layer and a mark may stand in it more than once.
 */
export function readLink(link: string): Reading<View> {
  const words = new URLSearchParams(link);
  const twice = new Set<string>();
  const word = (field: string) => {
    const [first, ...more] = words.getAll(field);
    if (more.length > 0) twice.add(field);
    return first;
  };
  const numbers = (field: string) => word(field)?.split(',').map(numberIn);
  const date = (field: string) => {
    const [day, nanoseconds, ...more] = numbers(field) ?? [];
    return nanoseconds === undefined || more.length > 0 ? word(field) : { day, nanoseconds };
  };
  const [since, right, up, nearer, turned, ...more] = numbers('away') ?? [];
  const isAway = turned !== undefined && more.length === 0;
  const [plate, on] = [word('plate'), date('on')];
  const reading = read(view, {
    release: word('release'),
    chosen: word('chosen'),
    pin: {
      follows: word('follows'),
      rides: plate === undefined && on === undefined ? undefined : { plate, on },
      substance: word('substance'),
    },
    angles: { stars: numbers('stars'), ground: numbers('ground'), sample: numbers('sample') },
    away: isAway ? { since, by: [right, up, nearer], turned } : word('away'),
    width: numberIn(word('width')),
    date: date('date'),
    layers: words.getAll('layer'),
    marks: words.getAll('mark').map((mark) => {
      const [style, ...thing] = mark.split('@');
      return { thing: thing.join('@'), style };
    }),
  });
  if (twice.size === 0) return reading;
  return {
    faults: [...twice].map((field) => {
      return { path: [field], said: `"${field}" is given twice here. Keep one of the two.` };
    }),
  };
}

function dateIn({ day, nanoseconds }: ExactDate): string {
  return inWords([day, nanoseconds]);
}

/** Numbers with a comma between them. A plus sign would mean a space in an address, and a number does without one. */
function inWords(numbers: readonly number[]): string {
  return numbers.join().replaceAll('e+', 'e');
}

/** These four may stand in an address as they are, and a link is easier to read with them. */
function escaped(word: string): string {
  return encodeURIComponent(word).replace(/%(?:3A|2F|2C|40)/g, decodeURIComponent);
}

/** A word that is no number is left as it is, so that a message can show it. */
function numberIn(word: string | undefined): number | string | undefined {
  const number = Number(word);
  return word?.trim() === '' || Number.isNaN(number) ? word : number;
}

import { type Reading, read } from './reading.ts';
import type { ExactDate } from './time/dates.ts';
import { type View, view } from './view.ts';

/**
 * A view as words for an address. It opens on a still, so the pace is left out.
 *
 * Each number is written in the fewest digits that give the very same number back.
 */
export function linkOf({ release, chosen, pin, angles, width, date, layers, marks }: View): string {
  const words: [field: string, word: string | undefined][] = [
    ['release', release],
    ['chosen', chosen],
    ['follows', pin.follows],
    ['plate', pin.rides?.plate],
    ['on', pin.rides && dateIn(pin.rides.on)],
    ['substance', pin.substance],
    ['stars', angles.stars.join()],
    ['ground', angles.ground?.join()],
    ['sample', angles.sample?.join()],
    ['width', String(width).replace('e+', 'e')],
    ['date', dateIn(date)],
    ...layers.map((layer): [string, string] => ['layer', layer]),
    ...marks.map(({ thing, style }): [string, string] => ['mark', `${style}@${thing}`]),
  ];
  return words.flatMap(([field, word]) => (word === undefined ? [] : `${field}=${escaped(word)}`)).join('&');
}

/** Reads the words of an address back into a view. Words that it does not know are left for others. */
export function readLink(link: string): Reading<View> {
  const words = new URLSearchParams(link);
  const word = (field: string) => words.get(field) ?? undefined;
  const numbers = (field: string) => word(field)?.split(',').map(numberIn);
  const date = (field: string) => {
    const [day, nanoseconds, ...more] = numbers(field) ?? [];
    return nanoseconds === undefined || more.length > 0 ? word(field) : { day, nanoseconds };
  };
  const plate = word('plate');
  return read(view, {
    release: word('release'),
    chosen: word('chosen'),
    pin: {
      follows: word('follows'),
      rides: plate === undefined ? undefined : { plate, on: date('on') },
      substance: word('substance'),
    },
    angles: { stars: numbers('stars'), ground: numbers('ground'), sample: numbers('sample') },
    width: numberIn(word('width')),
    date: date('date'),
    layers: words.getAll('layer'),
    marks: words.getAll('mark').map((mark) => {
      const [style, ...thing] = mark.split('@');
      return { thing: thing.join('@'), style };
    }),
  });
}

function dateIn({ day, nanoseconds }: ExactDate): string {
  return `${day},${nanoseconds}`;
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

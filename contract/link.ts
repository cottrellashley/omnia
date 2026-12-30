import { shown } from './checked.ts';
import { metres } from './places.ts';
import { type Reading, read } from './reading.ts';
import { nanosecondsInDigits } from './time/dates.ts';
import { type Intent, type View, view } from './view.ts';

/**
 * A view as words for an address. It opens on a still, so the pace is left out.
 *
 * Each number is written in the fewest digits that give the very same number back.
 */
export function linkOf(view: View): string {
  const { release, chosen, pin, angles, away, kept, picked, width, date, layers, marks } = view;
  const words: [field: string, word: string | undefined][] = [
    ['release', release],
    ['chosen', chosen],
    ['follows', pin.follows],
    ['plate', pin.rides],
    ['substance', pin.substance],
    ['stars', inWords(angles.stars)],
    ['ground', angles.ground && inWords(angles.ground)],
    ['height', inWord(angles.height)],
    ['sample', angles.sample && inWords(angles.sample)],
    ['away', away && inWords([away.since, ...away.by, away.turned])],
    ['perspective', inWord(away?.perspective)],
    ['before', inWord(away?.before)],
    ['kept', kept && `${inWords([kept.since])}@${kept.thing}`],
    ['picked', picked],
    ['width', inWords([width])],
    ['date', `${date.day},${nanosecondsInDigits(date)}`],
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
  const [since, right, up, nearer, turned, ...further] = numbers('away') ?? [];
  const isAway = turned !== undefined && further.length === 0;
  const [perspective, before] = [word('perspective'), word('before')].map(numberIn);
  const isMore = perspective !== undefined || before !== undefined;
  const kept = word('kept');
  const date = word('date');
  const reading = read(view, {
    release: word('release'),
    chosen: word('chosen'),
    pin: { follows: word('follows'), rides: word('plate'), substance: word('substance') },
    angles: {
      stars: numbers('stars'),
      ground: numbers('ground'),
      height: numberIn(word('height')),
      sample: numbers('sample'),
    },
    away: isAway
      ? { since, by: [right, up, nearer], turned, perspective, before }
      : (word('away') ?? (isMore ? { perspective, before } : undefined)),
    kept: kept === undefined ? undefined : keptIn(kept),
    picked: word('picked'),
    width: numberIn(word('width')),
    date: date && dateIn(date),
    layers: words.getAll('layer'),
    marks: words.getAll('mark').map((mark) => {
      const { thing, before: style } = atThing(mark);
      return { thing, style };
    }),
  });
  if (twice.size > 0) {
    return {
      faults: [...twice].map((field) => {
        return { path: [field], said: `"${field}" is given twice here. Keep one of the two.` };
      }),
    };
  }
  if (date && dateIn(date)) return reading;
  const said = `"date" is ${shown(date)}. Give the day and the nanoseconds since its start, as in 0,43200000000000.`;
  const others = reading.faults?.filter(({ path }) => path[0] !== 'date') ?? [];
  return { faults: [...others, { path: ['date'], said }] };
}

/** A visit still opens on an ordinary, shareable view. Older readers ignore the one extra word.
 * Its value is versioned, escaped once and contains one view only. */
export function visitLink(view: View, intent?: Intent): string {
  const visible = linkOf(view);
  if (!intent) return visible;
  const full = intent.full === undefined ? '' : `&full=${inWord(intent.full)}`;
  const tracking = intent.tracking ? `&tracking=${intent.tracking}` : '';
  return `${visible}&intent=1.${escaped(linkOf(intent.view) + full + tracking)}`;
}

export function readVisitLink(link: string): Reading<{ view: View; intent?: Intent }> {
  const main = readLink(link);
  if (main.faults) return main;
  const [extra, ...more] = new URLSearchParams(link).getAll('intent');
  if (extra === undefined) return { value: { view: main.value } };
  const wrong = (said: string) => ({ faults: [{ path: ['intent'], said }] });
  if (more.length || !extra.startsWith('1.')) return wrong('Give one saved destination in version 1.');
  const nested = extra.slice(2);
  const fields = new URLSearchParams(nested);
  if (fields.has('intent')) return wrong('A saved destination cannot contain another destination.');
  const target = readLink(nested);
  if (target.faults) {
    return { faults: target.faults.map(({ path, said }) => ({ path: ['intent', ...path], said })) };
  }
  if (target.value.release !== main.value.release)
    return wrong('The saved destination belongs to a different release.');
  const [word, ...others] = fields.getAll('full');
  const full = word === undefined ? undefined : read(metres, numberIn(word)).value;
  if (others.length || (word !== undefined && full === undefined))
    return wrong('Give one positive width for the saved destination.');
  const [tracking, ...repeated] = fields.getAll('tracking');
  if (repeated.length || (tracking !== undefined && tracking !== 'land' && tracking !== 'coordinates'))
    return wrong('Give one ground choice, land or coordinates.');
  const intent: Intent = {
    view: target.value,
    ...(full !== undefined && { full }),
    ...(tracking && { tracking }),
  };
  return { value: { view: main.value, intent } };
}

/** What is finer than a nanosecond stands after a point, digit by digit. One decimal number could not hold it all. */
function dateIn(word: string) {
  const [, day, nanoseconds, finer] = /^([^,]+),([^,.]+)(?:\.(\d+))?$/.exec(word) ?? [];
  if (nanoseconds === undefined) return undefined;
  return { day: numberIn(day), nanoseconds: numberIn(nanoseconds), ...(finer !== undefined && { finer }) };
}

function keptIn(word: string) {
  const { thing, before: since } = atThing(word);
  return { thing, since: numberIn(since) };
}

/** A word that ends in "@" and the id of a thing, with what stands before that. */
function atThing(word: string): { readonly thing: string; readonly before: string | undefined } {
  const [before, ...thing] = word.split('@');
  return { thing: thing.join('@'), before };
}

/** Numbers with a comma between them. A plus sign would mean a space in an address, and a number does without one. */
function inWords(numbers: readonly number[]): string {
  return numbers.join().replaceAll('e+', 'e');
}

function inWord(number: number | undefined): string | undefined {
  return number === undefined ? undefined : inWords([number]);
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

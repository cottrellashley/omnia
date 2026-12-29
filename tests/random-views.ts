import type { Pair } from '../contract/places.ts';
import type { ExactDate } from '../contract/time/dates.ts';
import type { View } from '../contract/view.ts';
import { randomWholes } from './random.ts';

/** Letters of many scripts. One of them is written with a letter and a sign that belongs to it. */
const LETTERS = ['a', 'Z', 'é', 'ß', 'Ω', 'д', 'ש', 'م', 'सू', '河', '하', '9'];
const INSIDE_NAMES = [...LETTERS, ' ', '.', '-', '_'];
const INSIDE_IDS = [...LETTERS, '/', '.', '-', '_'];

/** The powers of ten from the Planck length to the width of the observable universe. */
const [SMALLEST, LARGEST] = [-35, 27];

/** Random views of no world in particular. They are the same on every run. */
export function randomViews(seed: bigint, count: number): View[] {
  const whole = randomWholes(seed);
  const share = () => whole(0, 2 ** 53) / 2 ** 53;
  const isSo = () => whole(0, 2) === 1;
  const oneOf = (choices: readonly string[]) => choices[whole(0, choices.length)] ?? '';
  const word = (inside: readonly string[]) => {
    return [oneOf(LETTERS), ...Array.from({ length: whole(0, 8) }, () => oneOf(inside)), oneOf(LETTERS)].join(
      '',
    );
  };
  const name = () => word(INSIDE_NAMES);
  const id = () => `block:${word(INSIDE_IDS)}`;
  /** Up to three different ones, in the order in which a view holds them. */
  const some = <Entry>(make: () => Entry, wordsOf: (entry: Entry) => string): Entry[] => {
    const made = Array.from({ length: whole(0, 4) }, make);
    const byWords = new Map(made.map((entry) => [wordsOf(entry), entry]));
    return [...byWords].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, entry]) => entry);
  };
  const pair = (): Pair => [share() * 360 - 180, isSo() ? share() * 180 - 90 : whole(-90, 91)];
  const width = () => 10 ** (SMALLEST + (LARGEST - SMALLEST) * share());
  const widths = () => (share() - 0.5) * 10 ** whole(0, 25);
  const date = (): ExactDate => ({
    day: whole(-5_100_000_000_000, 1_000_000),
    nanoseconds: whole(0, 86_400_000_000_000),
    ...(isSo() && { finer: `${'0'.repeat(whole(0, 40))}${whole(1, 10_000) * 10 + whole(1, 10)}` }),
  });
  return Array.from({ length: count }, () => {
    const isPlace = isSo();
    return {
      release: name(),
      chosen: id(),
      pin: {
        follows: isPlace ? 'place' : 'body',
        ...(isPlace && isSo() && { rides: name() }),
        ...(isSo() && { substance: name() }),
      },
      angles: {
        stars: pair(),
        ...((isPlace || isSo()) && { ground: pair(), ...(isSo() && { height: widths() }) }),
        ...(isSo() && { sample: pair() }),
      },
      ...(isSo() && {
        away: {
          since: width(),
          by: [widths(), widths(), widths()],
          turned: share() * 360 - 180,
          ...(isSo() && { perspective: share() }),
          ...(isSo() && { before: width() }),
        },
      }),
      ...(isSo() && { kept: { thing: id(), since: width() } }),
      ...(isSo() && { picked: id() }),
      width: width(),
      date: date(),
      pace: { days: 0, nanoseconds: 0 },
      layers: some(name, (layer) => layer),
      marks: some(
        () => ({ thing: id(), style: name() }),
        ({ thing, style }) => `${thing} ${style}`,
      ),
    };
  });
}

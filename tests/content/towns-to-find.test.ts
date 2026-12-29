import { beforeAll, describe, expect, test } from 'vitest';
import type { NameEntry, Piece, TownNamed } from '../../contract/directory.ts';
import type { KnownGround } from '../../contract/known-ground.ts';
import { contentIn, unpacked } from '../../contract/page-file.ts';
import type { Pair } from '../../contract/places.ts';
import { reachIn, settledNear, type TownsOnPage } from '../../contract/settled.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { yearOf } from '../../contract/time/years.ts';
import { blockOf } from '../../cook/block.ts';
import { namesIn } from '../../cook/directory/indexes.ts';
import { pageOfKnown, townsCalledOn } from '../../cook/ground/known.ts';
import { yearZeroOf } from '../../cook/outside/typical.ts';
import { findByName } from '../../engine/brain/find.ts';
import type { Known } from '../../engine/plan/known.ts';
import { cosmos } from './sky.ts';

/* The towns of the Earth in the search: whoever types the name of one finds it, and comes there when it stood. */

const RADIUS = 6_371_000;
const zero = yearZeroOf(cosmos);
const known = cosmos.knownGrounds[0] as KnownGround;

type TownEntry = NameEntry & { readonly of: { readonly town: TownNamed } };

let pieces: readonly Piece<NameEntry, string>[];
let entries: readonly TownEntry[];
let towns: TownsOnPage;

beforeAll(async () => {
  pieces = namesIn(blockOf(cosmos), new Map([[known.of, await townsCalledOn(known)]]));
  const all = new Set<string>();
  // One that has several words in its name stands there under each of them.
  entries = pieces
    .flatMap(({ entries }) => entries)
    .filter((entry): entry is TownEntry => {
      if (!('town' in entry.of) || !entry.of.town) return false;
      const key = `${entry.name} at ${entry.of.town.at.join(', ')} from ${entry.from.day}`;
      if (all.has(key)) return false;
      all.add(key);
      return true;
    });
  const { name, file } = await pageOfKnown(known);
  const { value: page } = await unpacked(file);
  const { value } = page ? await contentIn(name, page) : {};
  if (!value || !('known' in value) || !value.known.towns) throw new Error('This page has no towns.');
  towns = value.known.towns;
}, 60_000);

const found = (typed: string) => {
  const { found: lines = [] } = findByName({ names: (piece: number) => pieces[piece] } as Known, typed);
  return lines;
};
const dayAfter = ({ day }: ExactDate, days: number): ExactDate => ({ day: day + days, nanoseconds: 0 });
const townIn = ({ of }: NameEntry) => ('town' in of ? of.town : undefined);
/** The calendar of old dates runs some days ahead of years that are all equally long. */
const yearIn = (date: ExactDate | undefined) => date && Math.floor(yearOf(date, zero) + 0.03);

describe('a town of the Earth in the search', () => {
  test('is found by its name', () => {
    expect(entries.length).toBeGreaterThan(8_000);
    const missing = entries.filter((entry) => {
      return !found(entry.name).some((line) => {
        if (townIn(line)?.at.join() === entry.of.town.at.join()) return true;
        // Of two that nobody could tell apart in a list the larger one stands there.
        const isAlike = (['name', 'within', 'until'] as const).every((word) => line[word] === entry[word]);
        return isAlike && line.rank >= entry.rank;
      });
    });
    expect(missing.map(({ name }) => name)).toEqual([]);
  });

  test('has houses on the date of a visit, and went by its name all of that day', () => {
    const wrong = entries.filter(({ from, until, of: { town } }) => {
      const near = settledNear(towns, RADIUS, town.at, 0);
      const stood = near.some((one) => reachIn(one, yearOf(town.largest, zero)) > 0);
      // The hour may change by half a day, so that the visit is by daylight.
      const isIn = compareDates(from, dayAfter(town.largest, -1)) <= 0;
      return !stood || !isIn || (until && compareDates(dayAfter(town.largest, 1), until) > 0);
    });
    expect(wrong.map(({ name, within }) => `${name}, ${within}`)).toEqual([]);
  });

  /** Where they lay, and when they were founded and left. The year -752 is 753 BC. */
  const KNOWN: readonly (readonly [typed: string, name: string, at: Pair, from: number, until?: number])[] = [
    ['pompeii', 'Pompeii', [14.49, 40.75], -599, 79],
    ['machu pic', 'Machu Picchu', [-72.55, -13.16], 1450, 1573],
    ['karakorum', 'Karakorum', [102.83, 47.2], 1235, 1389],
    ['babylon', 'Babylon', [44.42, 32.54], -2200, 1000],
    ['tenochtitlan', 'Tenochtitlan', [-99.13, 19.43], 1325, 1521],
    ['petra', 'Petra', [35.44, 30.33], -312, 701],
    // These stand in the table under a name of today.
    ['edo', 'Edo', [139.76, 35.69], 1457, 1869],
    ['leningrad', 'Leningrad', [30.32, 59.94], 1924, 1992],
    ['saigon', 'Saigon', [106.7, 10.78], 1700],
    ['mecca', 'Mecca', [39.83, 21.42], 600],
    ['rome', 'Rome', [12.48, 41.89], -752],
  ];

  test.for(KNOWN)('"%s" is %s', ([typed, name, at, from, until]) => {
    const [first] = found(typed);
    expect(first?.name).toBe(name);
    expect([yearIn(first?.from), yearIn(first?.until)]).toEqual([from, until]);
    const town = first && townIn(first);
    if (!town) return;
    expect(Math.hypot(town.at[0] - at[0], town.at[1] - at[1])).toBeLessThan(0.05);
  });
});

import { expect, test } from 'vitest';
import type { RootEntry, ThingEntry } from '../../contract/directory.ts';
import type { MapOutside, Outside, PlateOutside } from '../../contract/outside.ts';
import { rootAsRows, rootFromRows, thingAsRows, thingFromRows } from '../../contract/outside-rows.ts';
import { randomWholes } from '../random.ts';

const whole = randomWholes(1590n);

/** A map whose plates turn on some of so many dates. */
function randomMap(plates: number, shared: number): MapOutside {
  const dates = Array.from({ length: shared }, () => {
    return { day: whole(-700_000_000_000, 0), nanoseconds: whole(0, 86_400_000_000_000) };
  });
  return {
    name: `map ${whole(0, 1_000)}`,
    detail: whole(1, 90_000),
    finest: whole(0, 9),
    layers: [],
    plates: Array.from({ length: plates }, (_, at): PlateOutside => {
      const turns = dates.filter(() => whole(0, 4) > 0);
      return {
        name: `plate ${at}`,
        turns: turns.map(({ day, nanoseconds }) => ({
          date: { day, nanoseconds },
          pole: [whole(-18_000, 18_000) / 100, whole(-9_000, 9_000) / 100],
          by: whole(-18_000, 18_000) / 100,
        })),
      };
    }),
  };
}

/** Only the maps of an outside are written in another way, so all else that it says is left out here. */
function withMaps(id: string, maps: readonly MapOutside[]): Outside {
  return { id, names: [], rank: 1, maps } as unknown as Outside;
}

function randomThing(): ThingEntry {
  const some = (id: string) => {
    return Array.from({ length: whole(0, 4) }, (_, at) => {
      const maps = Array.from({ length: whole(0, 4) }, () => randomMap(whole(0, 6), whole(1, 30)));
      return withMaps(`${id} ${at}`, maps);
    });
  };
  return { way: some('way'), standIns: some('stands in') };
}

const sent = <Value>(value: Value): Value => JSON.parse(JSON.stringify(value));

test('what the directory says of a thing comes back from its rows as it was, to the last digit', () => {
  for (let round = 0; round < 50; round += 1) {
    const thing = randomThing();
    expect(thingFromRows(sent(thingAsRows(thing)))).toEqual(thing);
    const root = { release: { name: 'made up' }, first: thing } as unknown as RootEntry;
    expect(rootFromRows(sent(rootAsRows(root)))).toEqual(root);
  }
});

test('the turns of fifty plates take less than a third of what they take with a word beside each number', () => {
  const thing: ThingEntry = { way: [withMaps('globe', [randomMap(50, 55)])], standIns: [] };
  const [rows, words] = [JSON.stringify(thingAsRows(thing)), JSON.stringify(thing)];
  expect(rows.length).toBeLessThan(words.length / 3);
});

test('turns on one date say it once, and hold it once when they are read', () => {
  const thing: ThingEntry = { way: [withMaps('globe', [randomMap(40, 3)])], standIns: [] };
  const rows = sent(thingAsRows(thing));
  expect(rows.way[0]?.maps[0]?.plates.dates).toHaveLength(3);
  const turns = thingFromRows(rows).way.flatMap(({ maps }) => {
    return maps.flatMap(({ plates }) => plates.flatMap(({ turns }) => turns));
  });
  expect(new Set(turns.map(({ date }) => date)).size).toBe(3);
});

import { describe, expect, test } from 'vitest';
import { compareDates } from '../../contract/time/dates.ts';
import { type RecipeFile, readWorld, type World } from '../../contract/world.ts';
import { filesOf, type TinyWorld, tinyWorld, WORLDS } from '../worlds/worlds.ts';

describe.for(WORLDS)('tiny world %s', (name) => {
  test('passes the check', () => {
    expect(readWorld(filesOf(name)).faults).toBeUndefined();
  });

  test('says of all it holds that it is made up, or an example', () => {
    const { things, happenings, parts, materials, specimens, descents } = tinyWorld(name);
    for (const { evidence } of [
      ...things,
      ...happenings,
      ...parts,
      ...materials,
      ...specimens,
      ...descents,
    ]) {
      for (const { source, sure } of evidence) {
        expect(source).toBe(`block:${name}/made-up`);
        expect(['made up', 'example', 'untested']).toContain(sure);
      }
    }
  });

  test('gathers the clocks of its happenings in its release', () => {
    const { release, happenings } = tinyWorld(name);
    const carried = happenings.flatMap(({ clock }) => clock ?? []);
    expect(release.clocks).toEqual(carried);
    expect(carried.length).toBeGreaterThan(0);
  });

  test('starts with the root of its tree', () => {
    const { release, things } = tinyWorld(name);
    const root = things.find(({ parent }) => parent === undefined);
    expect(release.start).toEqual(root?.life.start.date);
    expect(compareDates(release.start, release.present)).toBeLessThan(0);
  });

  test('holds together with any one happening taken out', () => {
    const { happenings } = tinyWorld(name);
    for (const { id } of happenings) {
      const { world, faults } = readWorld(without(`happening: ${id}`, name));
      expect(faults).toBeUndefined();
      expect(world?.happenings).toHaveLength(happenings.length - 1);
    }
  });
});

test('a release names each layer that is shown only when asked, and names it once', () => {
  expect(WORLDS.map((name) => tinyWorld(name).release.layers)).toEqual([['borders'], ['ลาน']]);
  const [borders, dust] = ['borders', 'dust'].map((name) => {
    return `{ name: ${name}, look: border, shown: when asked, change: jumps, keys: [{ shapes: [] }] }`;
  });
  const text = `
part: map on a globe
of: block:one/moon
detail: 5000
layers: [${dust}, ${borders}, { name: rock, look: rock, change: jumps, keys: [{ shapes: [] }] }]
evidence: [{ source: block:one/made-up, sure: made up }]
`;
  const { world } = readWorld([...filesOf('one'), { path: 'moon.yaml', text }]);
  expect(world?.release.layers).toEqual(['borders', 'dust']);
});

test('the two worlds differ in structure', () => {
  const [one, two] = WORLDS.map(tinyWorld) as [World, World];
  expect(one.release.calendar.dayZero).not.toBe(two.release.calendar.dayZero);
  expect(one.release.ruler.smallest).not.toBe(two.release.ruler.smallest);
  expect(one.release.ruler.largest).not.toBe(two.release.ruler.largest);
  expect([lampsOf(one), lampsOf(two)]).toEqual([1, 2]);

  const [home, dry] = [mapped(one), mapped(two)];
  expect(home.radius).not.toBe(dry.radius);
  expect(home.day).not.toEqual(dry.day);
  // One present lies after day 0, and the other before it.
  const zero = { day: 0, nanoseconds: 0 };
  expect(compareDates(one.release.present, zero)).toBeGreaterThan(0);
  expect(compareDates(two.release.present, zero)).toBeLessThan(0);
});

test('the second world has a town on a pole, a happening one tick long, a split and a merger', () => {
  const { things, happenings, descents } = tinyWorld('two');
  expect(things.map(({ place }) => place)).toContainEqual({ ground: [0, 90], plate: expect.any(String) });
  const lasts = happenings.map(
    ({ life }) => life.end && life.end.date.nanoseconds - life.start.date.nanoseconds,
  );
  expect(lasts).toContain(1);
  const origins = descents.flatMap(({ from }) => from.map(({ thing }) => thing));
  expect(new Set(origins).size).toBeLessThan(origins.length);
  expect(descents.map(({ from }) => from.length)).toContain(2);
});

test('a world has one release', () => {
  const none = without('release: one', 'one');
  expect(readWorld(none).faults).toEqual([
    {
      path: 'far.yaml',
      line: 1,
      said: 'No recipe here describes the release. One begins with "release", and gives its name.',
    },
  ]);
  const both = [...filesOf('one'), { path: 'z.yaml', text: '\nrelease: again\n' }];
  expect(readWorld(both).faults).toEqual([
    {
      path: 'z.yaml',
      line: 2,
      said: 'There is a release already, in release.yaml:3. All the recipes of a world are for one release.',
    },
  ]);
});

test('the root of a world lies in nothing', () => {
  const placed = filesOf('one').map(({ path, text }) => ({
    path,
    text: text.replace('40000000 } }\nrank', '40000000 } }\nplace: { point: [1, 2, 3] }\nrank'),
  }));
  expect(readWorld(placed).faults).toEqual([
    {
      path: 'far.yaml',
      line: 7,
      said: 'This is the root of the tree, and lies in nothing. Leave its "place" out.',
    },
  ]);
});

test('a ball says in its phases how large it is, and nowhere else', () => {
  const text = `
thing: block:one/stone
names: [{ name: The stone, language: en }]
life: { start: 1200 }
parent: block:one/system
reach: 5
rank: 1
evidence: [{ source: block:one/made-up, sure: made up }]
---
part: body
of: block:one/stone
phases: [{ radius: 5, look: rock, material: rock }]
evidence: [{ source: block:one/made-up, sure: made up }]
`;
  expect(readWorld([...filesOf('one'), { path: 'stone.yaml', text }]).faults).toEqual([
    {
      path: 'stone.yaml',
      line: 6,
      said: 'This is a ball, and its phases say how large it is. Leave "reach" out.',
    },
  ]);
});

test('faults are told file by file, and from the top of each', () => {
  const files = filesOf('one').map(({ path, text }) => ({
    path,
    text: text.replaceAll('rank: 1', 'rank: -1'),
  }));
  const told = readWorld(files).faults ?? [];
  expect(told.length).toBeGreaterThan(1);
  const paths = files.map(({ path }) => path);
  const order = told.map(({ path, line }) => paths.indexOf(path) * 10_000 + line);
  expect(order).toEqual(order.toSorted((a, b) => a - b));
});

/** The files of a world without the recipe that begins with this line. */
function without(first: string, name: TinyWorld): RecipeFile[] {
  return filesOf(name).map(({ path, text }) => ({
    path,
    text: text
      .split('\n---\n')
      .filter((recipe) => !recipe.split('\n').includes(first))
      .join('\n---\n'),
  }));
}

function lampsOf({ parts }: World): number {
  return parts.filter((part) => part.kind === 'body' && part.phases.some(({ light }) => light)).length;
}

/** The radius and the day of the body that has a map. */
function mapped({ things, parts }: World) {
  const of = parts.find(({ kind }) => kind === 'map on a globe')?.of;
  const [body] = parts.flatMap((part) => (part.kind === 'body' && part.of === of ? part : []));
  const { turn } = things.find(({ id }) => id === of)?.frame ?? {};
  return {
    radius: body?.phases.at(-1)?.radius,
    day: turn && 'period' in turn ? turn.period : undefined,
  };
}

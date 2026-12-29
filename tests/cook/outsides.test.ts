import { expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { LayerOutside, MapOutside, Outside } from '../../contract/outside.ts';
import type { MapKey, MapLayer, MapOnGlobe } from '../../contract/parts.ts';
import type { Place } from '../../contract/places.ts';
import type { Outline } from '../../contract/shapes.ts';
import type { Thing } from '../../contract/things.ts';
import { calendarOf } from '../../contract/time/calendar.ts';
import type { World } from '../../contract/world.ts';
import { blockOf } from '../../cook/block.ts';
import { withKeys } from '../../cook/map/draw.ts';
import { mapsToCut } from '../../cook/map/sheets.ts';
import { fromAfar, looksOf } from '../../cook/outside/looks.ts';
import { naming, outsideOf } from '../../cook/outside/outside.ts';
import { pageOfChildren, tooLarge } from '../../cook/outside/page.ts';
import { distanceTo, reachOf } from '../../cook/outside/sizes.ts';
import { shelfInMemory } from '../../cook/shelf.ts';
import { gatherCrew } from '../../cook/work/crew.ts';
import { rememberedBy } from '../../cook/work/record.ts';
import { randomWholes } from '../random.ts';
import { filesOf, tinyWorld, worldIn } from '../worlds/worlds.ts';
import { smallWorld } from './cooked.ts';
import { randomOutline, randomPlace } from './shapes.ts';

test('a thing without a ball reaches as far as the farthest that lies in it, with all of that', () => {
  const one = blockOf(tinyWorld('one'));
  expect(reachOf(one, 'block:one/moon')).toBe(1.7374e6);
  // Its largest moon goes round at 3.844e8 m, and the town on its ground does not count.
  expect(reachOf(one, 'block:one/home')).toBe(3.844e8 + 1.7374e6);
  // The lights of its catalogue are its sky, and lie as far off as they do.
  expect(reachOf(one, 'block:one/system')).toBe(7.785e11 + 6.9911e7);
  // Its stars lie further out than its one system, and those of the web of galaxies further than that.
  expect(reachOf(one, 'block:one/galaxy')).toBe(5.2e20);
  expect(reachOf(one, 'block:one/all')).toBe(4.4e26);
  // A ball says so as well where something goes round it.
  const said = (id: Id) => outsideOf(one, id).reach;
  expect(said('block:one/home')).toBe(3.844e8 + 1.7374e6);
  expect(said('block:one/moon')).toBeUndefined();
  expect(said('block:one/system')).toBe(7.785e11 + 6.9911e7);
  // A town holds nothing, so there is nothing to say.
  expect(said('block:one/town')).toBeUndefined();
});

test('a thing on the ground reaches as far as what lies round it there', () => {
  const world = tinyWorld('one');
  const town = world.things.find(({ id }) => id === 'block:one/town') as Thing;
  const place = town.place as Extract<Place, { readonly ground: unknown }>;
  const [longitude, latitude] = place.ground;
  const near = (name: string, parent: Id, more: Partial<Thing>): Thing => {
    const { place: _, reach: __, ...rest } = town;
    return { ...rest, id: `block:one/${name}`, parent, ...more };
  };
  const reachIn = (...things: readonly Thing[]) => {
    return reachOf(blockOf({ ...world, things: [...world.things, ...things] }), 'block:one/town');
  };
  const north: Place = { ...place, ground: [longitude, latitude - 1] };
  // One degree of the ground, straight through the ball, where that is largest.
  const degree = 2 * 6.371e6 * Math.sin(Math.PI / 360);
  const port = near('port', 'block:one/town', { place: north });
  expect(reachIn(port) / degree).toBeCloseTo(1, 9);
  // What lies in that, in the same place, reaches as far on.
  const yard = near('yard', 'block:one/port', { reach: { sizes: [{ metres: 500 }] } });
  expect(reachIn(port, yard) / (degree + 500)).toBeCloseTo(1, 9);
  // Another plate goes its own way, so nobody can say how far off it is.
  expect(reachIn({ ...port, place: { ...north, plate: 'none' } })).toBe(0);
});

test('a thing whose recipe gives its reach goes that far, whatever lies in it', () => {
  const [one, two] = [blockOf(tinyWorld('one')), blockOf(tinyWorld('two'))];
  // Both of these grow. The largest of the sizes is the one that counts on every date.
  expect(outsideOf(one, 'block:one/all')).toMatchObject({
    reach: 4.4e26,
    growth: { grows: 'with its age', sizes: [{ metres: 4e23 }, { metres: 6.6e25 }, { metres: 4.4e26 }] },
  });
  expect(outsideOf(two, 'block:two/παν').reach).toBe(1.2e21);
  // So what lies at a share of it counts as far out as it ever comes.
  expect((distanceTo(two, 'block:two/銀河') ?? 0) / 1.2e21).toBeCloseTo(Math.sqrt(0.065), 15);
  // What keeps one size has nothing more to say of it.
  const small = blockOf(smallWorld({ 'rank: 90': 'reach: 5e9\nrank: 90' }));
  const space = outsideOf(small, 'block:small/space');
  expect(space.reach).toBe(5e9);
  expect(space).not.toHaveProperty('growth');
});

test('an outside is all that its recipes say of how it looks from outside, and nothing of the evidence', () => {
  const world = tinyWorld('one');
  const outlines = [{ from: { day: -900, nanoseconds: 0 }, page: 'its outlines' }];
  const pages = { inside: 'the page of what lies in it', outlines: new Map([['map', outlines]]) };
  const home = naming(outsideOf(blockOf(world), 'block:one/home'), pages);
  const thing = world.things.find(({ id }) => id === 'block:one/home');
  expect(home).toMatchObject({ id: thing?.id, names: thing?.names, life: thing?.life, place: thing?.place });
  expect(home).not.toHaveProperty('evidence');
  // It is broken up while the striker falls into it, and comes to rest at another size.
  expect(home.body?.phases.map(({ radius, surface }) => [radius, surface])).toEqual([
    [6.1e6, 'stable'],
    [6.1e6, 'stable'],
    [6.371e6, 'not stable'],
    [6.371e6, 'stable'],
    [6.371e6, 'stable'],
    [6.371e6, 'stable'],
  ]);
  expect(home.track).toEqual({ look: 'orbit' });
  expect(home.inside).toBe('the page of what lies in it');
  const [map] = home.maps;
  expect(map).toMatchObject({ finest: 3, outlines });
  const carriersIn = (map?: MapOutside) => {
    return map?.layers.map(({ name, carriers }) => [name, ...carriers.map(({ plate }) => plate)]);
  };
  expect(carriersIn(map)).toEqual([
    ['land', 'north', 'south'],
    ['ice', 'none'],
    ['borders', 'north'],
  ]);
  const dry = outsideOf(blockOf(tinyWorld('two')), 'block:two/सूखा');
  expect(carriersIn(dry.maps[0])).toEqual([
    ['heights', 'крыша'],
    ['dust', 'none', 'крыша'],
  ]);
  const moon = outsideOf(blockOf(world), 'block:one/moon');
  expect(moon.cameFrom?.map(({ thing }) => thing)).toEqual(['block:one/striker', 'block:one/home']);
  expect(moon).not.toHaveProperty('inside');
});

/** What a thing, a ball, a map or a layer says of itself, in its recipe or in an outside. */
const thingIn = ({ id, names, life, parent, place, frame, becomes, rank, ...rest }: Thing | Outside) => {
  return [id, names, life, parent, place, frame, rest.material, rest.state, becomes, rank];
};
const partIn = ({ life, fastLook }: Pick<MapOnGlobe, 'life' | 'fastLook'>) => [life, fastLook];
const mapIn = (map: MapOnGlobe | MapOutside) => {
  // An outside leaves out how sure a date is.
  const plates = map.plates.map(({ name, turns }) => {
    return [name, turns.map(({ date, pole, by }) => ['date' in date ? date.date : date, pole, by])];
  });
  return [map.name, map.detail, plates, ...partIn(map)];
};
const layerIn = ({ name, look, shown, material, change }: MapLayer | LayerOutside) => {
  return [name, look, shown, material, change];
};

test.each(['one', 'two'] as const)('the outsides of world %s say what its recipes say', (name) => {
  const world = tinyWorld(name);
  const block = blockOf(world);
  for (const thing of world.things) {
    const outside = outsideOf(block, thing.id);
    const { body, maps } = outside;
    const [ball, recipes] = [block.ball(thing.id), block.maps(thing.id)];
    expect(thingIn(outside)).toEqual(thingIn(thing));
    // Each of the sizes that these recipes give is one of several.
    expect(outside.growth).toEqual(thing.reach);
    expect(body && [body.phases, ...partIn(body)]).toEqual(ball && [ball.phases, ...partIn(ball)]);
    expect(maps.map(mapIn)).toEqual(recipes.map(mapIn));
    expect(maps.map(({ layers }) => layers.map(layerIn))).toEqual(
      recipes.map(({ layers }) => layers.map(layerIn)),
    );
  }
});

test('a lake that freezes and thaws says from when on it is in which state', () => {
  const keys = [
    '{ shapes: [] }',
    '{ date: 1200, state: frozen, shapes: [] }',
    '{ date: 1300, state: frozen, shapes: [] }',
    '{ date: 1400, shapes: [] }',
  ];
  const layer = (name: string, more: string) => {
    return `  - { name: ${name}, look: sea, change: jumps, ${more}keys: [${keys.join(', ')}] }`;
  };
  const text = `
part: map on a globe
name: lakes
of: block:one/moon
detail: 5000
layers:
${layer('lake', 'material: water, ')}
${layer('steam', 'material: water, state: liquid, ')}
${layer('border', '').replaceAll('state: frozen, ', '')}
evidence: [{ source: block:one/made-up, sure: made up }]
`;
  const world = worldIn([...filesOf('one'), { path: 'lakes.yaml', text }]);
  const { value: gregorian } = calendarOf(world.release.calendar);
  const [lakes] = outsideOf(blockOf(world), 'block:one/moon').maps;
  const said = lakes?.layers.map(({ states }) => {
    return states?.map(({ from, state }) => [from && gregorian?.inWords(from).slice(0, 4), state]);
  });
  expect(said).toEqual([
    // A lake with no word of its state is in the first one, and says nothing.
    [
      ['1200', 'frozen'],
      ['1400', undefined],
    ],
    [
      [undefined, 'liquid'],
      ['1200', 'frozen'],
      ['1400', 'liquid'],
    ],
    undefined,
  ]);
});

test('a pond on a piece of ground that freezes says from when on it is in which state', () => {
  const pond = '{ outline: [[0, 0], [9, 0], [0, 9]]';
  const text = `
part: ground
of: block:small/tower
across: 100
detail: 1
layers:
  - name: ponds
    look: sea
    material: water
    state: liquid
    shapes:
      - ${pond}, life: { start: 1600, end: 1650 } }
      - ${pond}, life: { start: 1700, end: 1800 }, state: frozen }
      - ${pond}, life: { start: 1650, end: 1700 } }
  - { name: rink, look: ice, material: water, state: frozen, shapes: [${pond} }] }
  - { name: puddles, look: sea, material: water, shapes: [${pond} }] }
evidence: [{ source: block:small/made-up, sure: made up }]
`;
  const world = smallWorld({
    '[{ state: liquid }]': '[{ state: liquid }, { state: frozen }]',
    '---\nmaterial: rock': `---${text}\n---\nmaterial: rock`,
  });
  const { value: gregorian } = calendarOf(world.release.calendar);
  const [ground] = outsideOf(blockOf(world), 'block:small/tower').maps;
  const said = ground?.layers.map(({ states }) => {
    return states?.map(({ from, state }) => [from && gregorian?.inWords(from).slice(0, 4), state]);
  });
  expect(said).toEqual([
    [
      [undefined, 'liquid'],
      ['1700', 'frozen'],
      ['1800', 'liquid'],
    ],
    [[undefined, 'frozen']],
    // Nobody says of these which state they are in, so they are in the first one.
    undefined,
  ]);
});

/** The small world with more globes, each with a map whose outlines jump so many times. */
function crowded(jumps: readonly number[]): World {
  const world = smallWorld();
  const [globe, map, ball] = [
    world.things.find(({ id }) => id === 'block:small/globe'),
    world.parts.find((part) => part.kind === 'map on a globe'),
    world.parts.find((part) => part.kind === 'body'),
  ];
  if (!globe || !map || !ball) throw new Error('The small world has a globe with a map.');
  const random = randomWholes(71n);
  const more = jumps.map((count, at) => {
    const id = `block:small/globe-${at}`;
    const keys = Array.from({ length: count }, (_, day): MapKey => {
      const outline: Outline = randomOutline(random, randomPlace(random), 80, 60);
      const date = { day: day - 90_000, nanoseconds: 0 };
      return { date: { date, doubt: { days: 0, nanoseconds: 0 } }, shapes: [{ outline }] };
    });
    const layers = map.layers.map((layer) => ({ ...layer, change: 'jumps' as const, keys }));
    const itsMap: MapOnGlobe = { ...map, of: id, detail: 1e5, layers };
    return { thing: { ...globe, id }, parts: [{ ...ball, of: id }, itsMap] };
  });
  return {
    ...world,
    things: [...world.things, ...more.map(({ thing }) => thing)],
    parts: [...world.parts, ...more.flatMap(({ parts }) => parts)],
  };
}

async function pageIn(world: World) {
  const block = blockOf(world);
  const memory = rememberedBy(gatherCrew(1), shelfInMemory(), undefined);
  const maps = await Promise.all(mapsToCut(block).map((map) => withKeys(map, memory)));
  const children = block.children('block:small/space').map((id) => ({
    outside: outsideOf(block, id),
    looks: maps.filter(({ map }) => map.of === id).map((map) => looksOf(fromAfar(map)).inside),
    pictures: [],
    earlier: [],
  }));
  return { children, page: await pageOfChildren('block:small/space', children) };
}

test('a page of outsides that is too large is refused, and says which child weighs how much', async () => {
  const few = await pageIn(crowded([4]));
  expect(await tooLarge('block:small/space', few.children, few.page)).toBeUndefined();
  // The page has room for the looks of a few globes. It tells each of them on as many dates as fit a share of it.
  const many = await pageIn(crowded([4, 30, 30, 30, 30, 30, 30]));
  const [first, wait, ...weights] =
    (await tooLarge('block:small/space', many.children, many.page))?.split('\n') ?? [];
  expect(first).toMatch(
    /^What "block:small\/space" holds of the things in it takes \d+\.\d KiB, and it may take no more than 128 KiB\.$/,
  );
  expect(wait).toBe('Whoever chooses one of them waits for this page. Each of them takes, by itself:');
  const told = weights.slice(0, -1).map((line) => / +([\d.]+) KiB {2}"block:small\/(.*)"/.exec(line) ?? []);
  expect(told.map(([, , name]) => name).sort()).toEqual([
    'globe',
    ...[0, 1, 2, 3, 4, 5, 6].map((at) => `globe-${at}`),
  ]);
  const sizes = told.map(([, size]) => Number(size));
  expect(sizes).toEqual(sizes.toSorted((one, other) => other - one));
  expect(told.at(-1)?.[2]).toBe('globe');
  expect(weights.at(-1)).toMatch(/^Give the maps of the largest fewer layers\./);
});

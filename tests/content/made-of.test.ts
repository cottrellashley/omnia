import { expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import type { PageName } from '../../contract/pages.ts';
import type { Pair } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { blockOf } from '../../cook/block.ts';
import { outlinesIn } from '../../cook/outside/outlines.ts';
import { naming, outsideOf } from '../../cook/outside/outside.ts';
import { madeOfAt } from '../../engine/brain/made-of.ts';
import type { Known } from '../../engine/plan/known.ts';
import { toDirection } from '../oracles/distances.ts';
import { ballAt } from '../oracles/ground.ts';
import { randomWholes } from '../random.ts';
import { EARTH, fellDry, frozenSea, layersOn, layersOver, underIce } from './covered.ts';
import { changesOfEarth, lookedUp } from './sheets.ts';
import { cosmos, dateOf, inCosmos } from './sky.ts';

/*
 * What the ground of our own Earth is made of through its ages, and that of other bodies (decision note D-0260). Whoever
 * zooms in where nobody has told a piece of ground goes on into that.
 */

const block = blockOf(cosmos);

/** A body with every page of its outlines at hand. */
interface Ready {
  readonly outside: Outside;
  readonly known: Pick<Known, 'outlines'>;
}

const READY = new Map<Id, Ready>();

function ready(body: Id): Ready {
  const known = READY.get(body) ?? made(body);
  READY.set(body, known);
  return known;
}

function made(body: Id): Ready {
  const pages = new Map<PageName, ReturnType<Known['outlines']>>();
  const links = block.maps(body).map((map) => {
    const made = outlinesIn(block, map).map(({ from, layers }, at) => {
      const page = `${map.name}, ${at}`;
      pages.set(page, layers);
      return { from, page };
    });
    return [map.name, made] as const;
  });
  const outlines = new Map(links.filter(([, made]) => made.length > 0));
  return {
    outside: naming(outsideOf(block, body), { outlines }),
    known: { outlines: (page) => pages.get(page) },
  };
}

/** What the brain finds. */
function madeOf(body: Id, place: Pair, date: ExactDate): string {
  const { outside, known } = ready(body);
  const { of, missing } = madeOfAt(known, outside, place, date);
  expect(missing).toEqual([]);
  return of ? inWords(of) : 'nothing';
}

function inWords({ material, state }: { readonly material: string; readonly state?: string | undefined }) {
  return state === undefined ? material : `${state} ${material}`;
}

/** What our Earth itself is made of on a date, under all of its maps. */
function ballOfEarth(date: ExactDate): string {
  const { phase } = ballAt(cosmos, EARTH, date) ?? {};
  return phase?.material === undefined ? 'nothing' : inWords({ ...phase, material: phase.material });
}

/** Any place on a ball, each spot of it as likely as another. */
function anywhere(random: ReturnType<typeof randomWholes>): Pair {
  const high = random(-1_000_000, 1_000_001) / 1_000_000;
  return [random(-180_000, 180_000) / 1000, (Math.asin(high) * 180) / Math.PI];
}

test.each<[name: string, place: Pair, madeOf: string]>([
  ['the Sahara', [10, 24], 'sand'],
  ['Arabia', [50, 20], 'sand'],
  ['the forest of the Amazon', [-62, -5], 'earth'],
  ['the fields of France', [2, 47], 'earth'],
  ['Greenland', [-40, 73], 'frozen water'],
  ['the South Pole', [0, -89.5], 'frozen water'],
  ['Lake Victoria', [33, -1], 'water'],
  ['the middle of the Pacific', [-150, 10], 'sea-water'],
])('today %s is made of what everybody knows', (_, place, known) => {
  expect(madeOf(EARTH, place, dateOf('2026'))).toBe(known);
});

test('the ice of an ice age is frozen water, and what it leaves is not', () => {
  for (const place of [
    [-73.6, 45.5],
    [18.1, 59.3],
  ] as const satisfies Pair[]) {
    expect(madeOf(EARTH, place, dateOf('-24500'))).toBe('frozen water');
    expect(madeOf(EARTH, place, dateOf('2026'))).toBe('earth');
  }
});

test.each<[name: string, year: string, place: Pair, madeOf: string]>([
  ['the ice sheet over Scotland and the North Sea', '-24500', [-4, 57], 'frozen water'],
  ['the ice that lay over the north two million years ago', '-2100000', [-85, 60], 'frozen water'],
  ['France in the last ice age, which had no ice', '-24500', [2, 47], 'earth'],
  ['the floor of the English Channel, which was land', '-24500', [-1, 50.2], 'earth'],
  ['the way on foot from Asia to America', '-24500', [-169, 61], 'earth'],
  ['the Sahara, which was as dry', '-24500', [10, 23], 'sand'],
  ['the sea between Greenland and Norway in the coldest winters', '-24500', [0, 70], 'frozen water'],
  ['the open sea in the tropics', '-24500', [-30, 5], 'sea-water'],
  ['the same sea a million years ago', '-1000000', [-30, 5], 'sea-water'],
  ['France a million years ago', '-1000000', [2, 47], 'earth'],
  ['Greenland a million years ago', '-1000000', [-40, 74], 'frozen water'],
])('%s is told apart in the ice ages', (_, year, place, known) => {
  expect(madeOf(EARTH, place, dateOf(year))).toBe(known);
});

test('the ice, the land and the sea of the ice ages lead into what the picture shows there', () => {
  const random = randomWholes(1_503n);
  const places = Array.from({ length: 1000 }, () => anywhere(random));
  for (const year of [-1_000_000, -140_000, -24_500, -12_000]) {
    const right = (place: Pair) => {
      return seenFromAbove(place, year).includes(madeOf(EARTH, place, dateOf(`${year}`)));
    };
    const iceOnLand = places.filter((place) => isLand(place, year) && underIce(place, year));
    // The outlines are older and coarser than the picture. So they differ along the edges, and in the mountains of Asia.
    expect(places.filter(right).length / places.length, `${year}`).toBeGreaterThan(0.92);
    expect(iceOnLand.filter(right).length / iceOnLand.length, `ice in ${year}`).toBeGreaterThan(0.8);
  }
});

const [ICE, SEA, LAND] = [['frozen water'], ['sea-water'], ['earth', 'sand', 'water']] as const;

/** What lies at a place in a year, as the picture of the Earth from above shows it: any of these. The sea is that of the winter. */
function seenFromAbove(place: Pair, year: number): readonly string[] {
  if (underIce(place, year)) return ICE;
  if (isLand(place, year)) return LAND;
  return frozenSea(place, year, 'winter') ? ICE : SEA;
}

/** Whether a place is no sea in a year, as the picture has it. */
function isLand(place: Pair, year: number): boolean {
  const [, , deep = 0] = lookedUp(changesOfEarth(), ...place, 1);
  return deep >= 118 || fellDry(place, year);
}

test('all of the Earth was under ice 700 million years ago', () => {
  const random = randomWholes(1_501n);
  for (let round = 0; round < 40; round += 1) {
    expect(madeOf(EARTH, anywhere(random), dateOf('-700000000'))).toBe('frozen water');
  }
});

test.each<[name: string, year: string, place: Pair, madeOf: string]>([
  ['land that nothing had ever grown on', '-600000000', [80, -40], 'rock'],
  ['a land that had become green', '-250000000', [0, 0], 'earth'],
  ['a shallow sea over a land', '-100000000', [-40, 0], 'sea-water'],
  ['the open sea, once animals swam in it', '-510000000', [-150, 10], 'sea-water'],
  ['the open sea, before there were animals', '-530000000', [-150, 10], 'early sea-water'],
  ['the open sea, long before there were plants', '-3000000000', [-150, 10], 'early sea-water'],
])('%s is told apart', (_, year, place, known) => {
  expect(madeOf(EARTH, place, dateOf(year))).toBe(known);
});

test('at any place and date it is what the slow way finds in the recipes', () => {
  const random = randomWholes(1_502n);
  const YEARS = [2026, -9000, -24_500, -140_000, -50e6, -100e6, -250e6, -444e6, -640e6, -1500e6, -3000e6];
  const met = new Set<string>();
  for (const year of YEARS) {
    const date = dateOf(`${year}`);
    const saying = layersOn(date, ({ material, shown }) => material !== undefined && shown !== 'when asked');
    // Little of the Earth is desert, and only today says where.
    for (let round = 0; round < (year === 2026 ? 60 : 12); round += 1) {
      const place = anywhere(random);
      const top = layersOver(saying, toDirection(place), date).at(-1);
      const slow = top?.material === undefined ? undefined : inWords({ ...top, material: top.material });
      const found = madeOf(EARTH, place, date);
      expect(found, `${place} in ${year}`).toBe(slow ?? ballOfEarth(date));
      met.add(found);
    }
  }
  expect([...met].sort()).toEqual(['early sea-water', 'earth', 'frozen water', 'rock', 'sand', 'sea-water']);
});

test.each([
  ['moon', 'rock'],
  ['mars', 'rock'],
  ['europa', 'frozen water'],
])('the ground of %s is made of %s', (name, known) => {
  expect(madeOf(inCosmos(name), [20, 10], dateOf('2026'))).toBe(known);
});

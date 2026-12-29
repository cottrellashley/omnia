import { beforeAll, describe, expect, test } from 'vitest';
import { GONE, type LivesEntry } from '../../contract/lives.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { cookedLives, type Told } from '../cook/stays.ts';
import { BUSIEST, dateOf, type InTown, TOWNSFOLK, townsfolk } from '../cook/town.ts';
import { ballFrom, type Look, readOf, type TownOnBall, townOnBall, wideAtBall } from './town.ts';
import { chances } from './views.ts';

/* A town in which one solid stands in for each house until the house itself is out. */

/** How large something has to be to come out, in widths. */
const COMES_OUT = limits.pictures.standing.fromPixels / limits.pictures.size.highPixels;

/** How large all houses count as, and how large what stands in for them is, in metres. By each house lies a stone. */
const HOUSE = 9;
const STAND_IN = 64;
const STONE = 0.25;

/** What stands in for a house has the number of the house and so much more, and its stone twice as much more. */
const FURTHER = TOWNSFOLK;

function withStandIns(town: readonly InTown[]): InTown[] {
  return town.flatMap((one) => {
    if (!one.shape) return [];
    const under = (number: number) => ({ number, own: one.own.map((_, byte) => number / 256 ** byte) });
    return [
      { ...one, size: HOUSE },
      { ...one, ...under(one.number + FURTHER), size: STAND_IN, reach: STAND_IN, standsFor: HOUSE },
      { ...one, ...under(one.number + 2 * FURTHER), size: STONE, reach: STONE },
    ];
  });
}

describe('a town in which clusters stand in for the houses', { timeout: 60_000 }, () => {
  const town = withStandIns(townsfolk());
  const lots = chances(1_801n);
  let on: TownOnBall;
  beforeAll(async () => {
    on = await townOnBall(town);
  }, 60_000);

  interface Shown extends Told {
    readonly sunk: number;
    readonly standsFor: number | undefined;
  }

  /** What a picture shows, by number, and from which size on things come out in it. */
  function shownIn(look: Look, year: number) {
    const { stays } = readOf(on.known(), viewOf(look, year), [ballFrom(on.ball, look)]);
    const shown = new Map<number, Shown>();
    for (const { pages } of stays) {
      for (const { page, reached, sunk, standsFor, least } of pages) {
        for (const told of on.pages.get(page)?.told ?? []) {
          if (told.start <= reached && reached < told.end && told.size >= least) {
            shown.set(told.number, { ...told, sunk, standsFor });
          }
        }
      }
    }
    return { shown, comesOut: COMES_OUT * look.width * wideAtBall(look) };
  }

  function lookFrom(width: number): Look {
    const { spot, height } = lots.oneOf(town);
    return { spot, height, width, heading: lots.between(0, 360), tilt: 0, perspective: 0 };
  }

  test('no house is ever missing before it stands there in full, and nothing sinks before that', () => {
    const met = { standIns: 0, both: 0, houses: 0 };
    for (let round = 0; round < 300; round += 1) {
      const look = lookFrom(10 ** lots.between(2, 4.3));
      const { shown, comesOut } = shownIn(look, lots.whole(BUSIEST.from, BUSIEST.to));
      const isFull = HOUSE >= 2 * comesOut;
      for (const [number, { sunk, standsFor }] of shown) {
        // A page says whether its stays stand in for others, because those are drawn on them.
        expect(standsFor).toBe(isStandIn(number) ? HOUSE : undefined);
        if (number >= 2 * FURTHER) continue;
        const isHouse = number < FURTHER;
        const other = shown.get(isHouse ? number + FURTHER : number - FURTHER);
        met[other ? 'both' : isHouse ? 'houses' : 'standIns'] += 1;
        if (!isHouse && sunk > 0) expect(isFull, JSON.stringify(look)).toBe(true);
        // A house that is still coming out has what stands in for it around it, at its full height.
        if (isHouse && !isFull) expect(other?.sunk, JSON.stringify(look)).toBe(0);
      }
    }
    for (const many of Object.values(met)) expect(many).toBeGreaterThan(1_000);
  });

  test('a picture never asks for what has sunk', () => {
    for (let round = 0; round < 100; round += 1) {
      const look = lookFrom(10 ** lots.between(1, 4));
      const { shown, comesOut } = shownIn(look, BUSIEST.from);
      if (HOUSE < GONE * comesOut) continue;
      expect([...shown.keys()].filter(isStandIn)).toEqual([]);
    }
  });

  test('the directory of a narrow picture does not name them', async () => {
    const { directory } = await cookedLives(town);
    const namedOn = Map.groupBy(directory, ({ address }) => address.tile?.level ?? 0);
    const levels = [...namedOn.keys()].sort((a, b) => a - b);
    const named = levels.map((level) => {
      const pages = (namedOn.get(level) ?? []).flatMap(({ entries }) => entries as LivesEntry[]);
      return pages.flatMap(({ pages }) => pages).filter(({ standsFor }) => standsFor !== undefined).length;
    });
    expect(named[0]).toBeGreaterThan(0);
    expect(named.at(-1)).toBe(0);
  });
});

function isStandIn(number: number): boolean {
  return number >= FURTHER && number < 2 * FURTHER;
}

/** A picture of the town as it was in one year, while time stands still. */
function viewOf({ width }: Look, year: number): View {
  return { width, date: dateOf(year), pace: STILL } as unknown as View;
}

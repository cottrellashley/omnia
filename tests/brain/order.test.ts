import { describe, expect, test } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import type { Tile } from '../../contract/tiles.ts';
import { nextTiles, type Wanted } from '../../engine/brain/order.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { HomeLine } from '../home-line.ts';
import { randomWholes } from '../random.ts';
import {
  aheadFrom,
  CLOSEST,
  coarser,
  type Look,
  lookAt,
  nameOf,
  type Ride,
  ride,
  type Shows,
  WIDEST,
} from './ride.ts';

const whole = randomWholes(66n);
const share = () => whole(0, 2 ** 40) / 2 ** 40;
const somewhere = (): Pair => [360 * share() - 180, (Math.asin(2 * share() - 1) * 180) / Math.PI];
/** From the whole globe to the finest tile, each power of ten as often as any other. */
const someWidth = () => WIDEST * (CLOSEST / WIDEST) ** share();

/** All that is asked for when the line has room for it, in order. What is here at the start stays here. */
function allNext(ahead: Shows<Tile>, isHere: (tile: Tile, after: number) => boolean = () => false) {
  const taken = new Set<string>();
  const given: Wanted<Tile>[] = [];
  const next = nextTiles(aheadFrom(ahead), (tile, after) => isHere(tile, after) || taken.has(nameOf(tile)));
  for (const wanted of next) {
    if (typeof wanted === 'string') continue;
    taken.add(nameOf(wanted.tile));
    given.push(wanted);
  }
  return given;
}

/** The pictures that lie ahead of a width that changes by so many powers of ten a second. */
const going = (look: Look, width: number, speed: number): Shows<Tile> => ({
  after: (ms) => look(width * 10 ** ((speed * ms) / 1000)),
  wider: (times) => look(width * times),
});

const names = (tiles: Iterable<Tile>) => new Set(Array.from(tiles, nameOf));
const both = (one: Set<string>, other: Set<string>) => new Set([...one, ...other]);
const coarse = (tiles: readonly Tile[], levels: number) => names(tiles.map((tile) => coarser(tile, levels)));

describe.for([
  { way: 'at rest', speed: 0 },
  { way: 'on the way in', speed: -1 },
  { way: 'on the way out', speed: 1 },
  { way: 'on a fast way out', speed: 3 },
])('$way', ({ speed }) => {
  const views = Array.from({ length: 40 }, () => ({ look: lookAt(somewhere()), width: someWidth() }));

  test('first comes what makes every place true, and nothing more', () => {
    for (const { look, width } of views) {
      const ahead = going(look, width, speed);
      const first = both(coarse(ahead.after(150), 2), coarse(ahead.after(300), 2));
      const given = allNext(ahead).slice(0, first.size);
      expect(names(given.map(({ tile }) => tile))).toEqual(first);
    }
  });

  test('then comes the picture, nearest to its middle first', () => {
    for (const { look, width } of views) {
      const ahead = going(look, width, speed);
      const first = both(coarse(ahead.after(150), 2), coarse(ahead.after(300), 2));
      const [now, soon] = [ahead.after(0), ahead.after(150)];
      const level = Math.min(now[0]?.level ?? 0, soon[0]?.level ?? 0);
      const picture = [...coarse(soon, (soon[0]?.level ?? 0) - level)].filter((name) => !first.has(name));
      const given = allNext(ahead).slice(first.size, first.size + picture.length);
      expect(given.map(({ tile }) => nameOf(tile))).toEqual(picture);
    }
  });

  test('in the end every picture round this one can be true, and the next ones sharp', () => {
    for (const { look, width } of views) {
      const ahead = going(look, width, speed);
      const given = names(allNext(ahead).map(({ tile }) => tile));
      const isThere = (levels: number) => (tile: Tile) => {
        return Array.from({ length: levels + 1 }, (_, at) => nameOf(coarser(tile, at))).some((name) =>
          given.has(name),
        );
      };
      for (const times of [2, 4, 8, 16]) expect(ahead.wider(times).every(isThere(2))).toBe(true);
      // While the level stays as it is, nothing is even one level behind.
      const [soon, later] = [ahead.after(150), ahead.after(300)];
      if (soon[0]?.level === later[0]?.level) expect(later.every(isThere(0))).toBe(true);
    }
  });

  test('nothing comes twice, and nothing that is here', () => {
    for (const { look, width } of views) {
      const ahead = going(look, width, speed);
      const here = names(allNext(ahead).flatMap(({ tile }) => (whole(0, 3) === 0 ? [tile] : [])));
      const given = allNext(ahead, (tile) => here.has(nameOf(tile))).map(({ tile }) => nameOf(tile));
      expect(new Set(given).size).toBe(given.length);
      expect(given.filter((name) => here.has(name))).toEqual([]);
      expect(allNext(ahead, () => true)).toEqual([]);
    }
  });
});

test('a tile that is about to leave the picture is not asked for', () => {
  const [look, width] = [lookAt([11, 47]), 1e5];
  const ahead = going(look, width, -2);
  const [now, soon] = [ahead.after(0), ahead.after(150)];
  const stays = coarse(soon, (soon[0]?.level ?? 0) - (now[0]?.level ?? 0));
  const leaves = now.filter((tile) => !stays.has(nameOf(tile)));
  expect(leaves.length).toBeGreaterThan(0);
  const given = names(allNext(ahead).map(({ tile }) => tile));
  expect(leaves.filter((tile) => given.has(nameOf(tile)))).toEqual([]);
});

test('what a date that runs will show is asked for before the date comes to it', () => {
  const look = lookAt([-3, 40]);
  const width = 2e4;
  // All that is here serves for the next 200 ms, and no longer.
  const given = allNext(going(look, width, 0), (_, after) => after < 200);
  expect(new Set(given.map(({ after }) => after))).toEqual(new Set([300]));
  expect(names(given.map(({ tile }) => tile))).toEqual(both(coarse(look(width), 2), names(look(width))));
});

test('it pauses once the picture itself is asked for, and once more after what lies close round it', () => {
  const look = lookAt([25, -30]);
  for (const speed of [0, -1, 1]) {
    const ahead = going(look, 4e4, speed);
    const taken = new Set<string>();
    const parts: Set<string>[] = [new Set()];
    for (const wanted of nextTiles(aheadFrom(ahead), (tile) => taken.has(nameOf(tile)))) {
      if (wanted === 'pause') parts.push(new Set());
      else if (wanted !== 'breath') {
        taken.add(nameOf(wanted.tile));
        parts.at(-1)?.add(nameOf(wanted.tile));
      }
    }
    expect(parts).toHaveLength(3);
    const [picture, round, further] = parts as [Set<string>, Set<string>, Set<string>];
    const [now, soon] = [ahead.after(0), ahead.after(150)];
    const levels = Math.max(0, (soon[0]?.level ?? 0) - (now[0]?.level ?? 0));
    for (const tile of coarse(soon, levels)) expect(picture).toContain(tile);
    for (const tile of coarse(ahead.wider(2), 1)) expect(both(picture, round)).toContain(tile);
    const wide = [4, 8, 16].map((times) => coarse(ahead.wider(times), 2)).reduce(both);
    for (const tile of wide) expect([picture, round, further].reduce(both)).toContain(tile);
  }
});

test('while the view stands still, no tile is looked at twice at one level of one picture', () => {
  const look = lookAt([100, 5]);
  const lists: Shows<Tile> = { after: () => look(4e4), wider: (times) => look(4e4 * times) };
  const standing = aheadFrom(lists).after(0);
  const ahead = { after: () => standing, wider: aheadFrom(lists).wider };
  const about: string[] = [];
  const next = nextTiles(ahead, (tile) => about.push(nameOf(tile)) > 0);
  expect([...next].filter((wanted) => wanted !== 'breath')).toEqual(['pause', 'pause']);
  const own = about.filter((name) => names(standing.at(standing.level)).has(name));
  expect(own).toHaveLength(standing.at(standing.level).length);
});

test('a view over no ground asks for nothing', () => {
  expect(allNext({ after: () => [], wider: () => [] })).toEqual([]);
});

test('each plate of a map that moves has tiles of its own', () => {
  const plates = ['east', 'west'];
  const onPlates = (tiles: readonly Tile[]) =>
    tiles.flatMap((tile) => plates.map((plate) => ({ ...tile, plate })));
  const look = lookAt([80, 10]);
  const ahead = { after: () => onPlates(look(3e6)), wider: (times: number) => onPlates(look(3e6 * times)) };
  const taken = new Set<string>();
  const nameWithPlate = (tile: Tile & { plate: string }) => `${tile.plate} ${nameOf(tile)}`;
  for (const wanted of nextTiles(aheadFrom(ahead), (tile) => taken.has(nameWithPlate(tile)))) {
    if (typeof wanted !== 'string') taken.add(nameWithPlate(wanted.tile));
  }
  for (const tile of ahead.after()) expect(taken).toContain(nameWithPlate(tile));
});

describe('over the line of the limits, with tiles as heavy as they may be', () => {
  const { lineMbitPerSecond, roundTripMs, withinSeconds, forPercent } = limits.time.coldJump;
  const places = [somewhere(), somewhere(), somewhere()].map(lookAt);
  const over = (rest: Omit<Ride, 'line' | 'tileBytes'>) => {
    const line = new HomeLine<number>(lineMbitPerSecond, roundTripMs);
    return ride({ ...rest, line, tileBytes: 1000 * limits.content.tile.aboutKB });
  };
  /** How many seconds it takes until a picture is no more than so many levels behind. */
  const wait = (pictures: readonly number[], levels: number) => {
    const at = pictures.findIndex((behind) => behind <= levels);
    return at < 0 ? Number.POSITIVE_INFINITY : at / 60;
  };
  /** In percent, how many of them it holds for. */
  const percent = <One>(all: readonly One[], holds: (one: One) => boolean) => {
    return (100 * all.filter(holds).length) / all.length;
  };

  test('a jump with nothing held shows a true picture in time, and a sharp one soon after', () => {
    const jumps = Array.from({ length: 60 }, () => {
      const legs = [{ ms: 1500, speed: 0 }];
      return over({ look: lookAt(somewhere()), from: someWidth(), legs, settled: false });
    });
    expect(percent(jumps, (pictures) => wait(pictures, 2) <= withinSeconds)).toBeGreaterThanOrEqual(
      forPercent,
    );
    // These two are no limits. They hold the order to what D-0066 says of it.
    expect(percent(jumps, (pictures) => wait(pictures, 2) <= 0.55)).toBeGreaterThanOrEqual(95);
    expect(percent(jumps, (pictures) => wait(pictures, 0) <= 1.25)).toBeGreaterThanOrEqual(95);
  });

  test('a zoom of one power of ten a second is true all the way in', () => {
    const pictures = places.flatMap((look) => {
      return over({ look, from: WIDEST, legs: [{ ms: 5400, speed: -1 }], settled: true });
    });
    expect(percent(pictures, (behind) => behind <= 2)).toBeGreaterThanOrEqual(99);
  });

  test('a zoom that stops is sharp within a second', () => {
    const stops = places.flatMap((look) => {
      return Array.from({ length: 5 }, () => {
        const legs = [
          { ms: 1000, speed: -1 },
          { ms: 1500, speed: 0 },
        ];
        return over({ look, from: someWidth(), legs, settled: true }).slice(60);
      });
    });
    expect(percent(stops, (pictures) => wait(pictures, 0) <= 1)).toBeGreaterThanOrEqual(95);
  });

  test('the way out from a place that one has just jumped to is true as well', () => {
    const pictures = places.flatMap((look) => {
      const legs = [
        { ms: 1500, speed: 0 },
        { ms: 3000, speed: 1 },
      ];
      return over({ look, from: 1e3 * (0.1 + share()), legs, settled: false }).slice(90);
    });
    expect(percent(pictures, (behind) => behind <= 2)).toBeGreaterThanOrEqual(97);
  });

  test('over a quick line, the way out from such a place is one level behind at most in nine of ten pictures', () => {
    const pictures = places.flatMap((look) => {
      const legs = [
        { ms: 1500, speed: 0 },
        { ms: 3000, speed: 1 },
      ];
      const line = new HomeLine<number>(300, 15);
      const from = 1e3 * (0.1 + share());
      return ride({ look, from, legs, settled: false, line, tileBytes: 8_000 }).slice(90);
    });
    // This is no limit. It holds the loader to what D-0165 says of it. Before that note it was so in 9 of 100 pictures.
    expect(percent(pictures, (behind) => behind <= 1)).toBeGreaterThanOrEqual(90);
  });

  test('over a quick line, a zoom in has the finer tiles by the time that the picture needs them', () => {
    const pictures = places.flatMap((look) => {
      const line = new HomeLine<number>(100, 40);
      // What leaves the picture within 150 ms is not asked for, so it does not count.
      const counted = (width: number) => {
        const [now, soon] = [look(width), look(width * 10 ** -0.15)];
        const stays = coarse(soon, (soon[0]?.level ?? 0) - (now[0]?.level ?? 0));
        return now.filter((tile) => stays.has(nameOf(tile)));
      };
      const legs = [{ ms: 5400, speed: -1 }];
      return ride({ look, from: WIDEST, legs, settled: true, line, tileBytes: 15_000, counted });
    });
    // This is no limit. It holds the order to what D-0066 says of it. Before that asked further on, it was so in 78 of 100.
    expect(percent(pictures, (behind) => behind <= 0)).toBeGreaterThanOrEqual(85);
  });
});

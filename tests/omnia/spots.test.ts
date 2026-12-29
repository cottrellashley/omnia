import { describe, expect, test } from 'vitest';
import { type Box, hitIn, type Room, type Side, type Spot, spotsOf } from '../../apps/omnia/spots.ts';
import type { Named } from '../../engine/act/notices.ts';
import { chances } from '../brain/views.ts';

/* Where the names of a picture stand on the page, and what a click hits. */

const ROOM: Room = { across: 1200, down: 800, taken: [] };
/** How large a name is written: 8 pixels for each letter, and 16 high. */
const sizeOf = (name: string) => [8 * name.length, 16] as const;
const NOBODY: ReadonlyMap<string, Side> = new Map();

/** A thing at so many pixels from the middle of the picture, as the engine tells of it. */
function named(thing: string, x: number, y: number, radius: number, strength = 1): Named {
  return {
    thing: `block:made/${thing}`,
    name: thing,
    at: [x / 800, -y / 800],
    radius: radius / 800,
    strength,
  };
}

function spotsIn(names: readonly Named[], stood = NOBODY, room = ROOM): readonly Spot[] {
  return spotsOf(names, room, sizeOf, stood);
}

/** The names that stand in a picture, as the page remembers them for the next one. */
function standing(spots: readonly Spot[]): ReadonlyMap<string, Side> {
  return new Map(spots.flatMap(({ thing, side }) => (side ? [[thing, side]] : [])));
}

/** The side on which each name of some pictures stands, from one picture to the next. */
function sidesIn(
  pictures: readonly (readonly Named[])[],
  room = ROOM,
): readonly (readonly (Side | undefined)[])[] {
  let stood = NOBODY;
  return pictures.map((names) => {
    const spots = spotsIn(names, stood, room);
    stood = standing(spots);
    return spots.map(({ side }) => side);
  });
}

describe('a name', () => {
  test('stands to the right of a mark, and clear of its ring', () => {
    const [spot] = spotsIn([named('Mars', 100, -50, 16)]);
    expect(spot).toMatchObject({ x: 700, y: 350, radius: 16 });
    expect(spot?.label).toEqual({ left: 700 + 16 + 7, top: 350 - 8, across: 32, down: 16 });
  });

  test('stands over a large disc, right in its middle', () => {
    const [spot] = spotsIn([named('Mars', 0, 0, 200)]);
    expect(spot?.label).toEqual({
      left: 600 - 16,
      top: expect.closeTo(400 - 200 - 7 - 16, 9),
      across: 32,
      down: 16,
    });
  });

  test('never lies on the disc that it belongs to, and never jumps while that grows', () => {
    let before: Box | undefined;
    for (let radius = 1; radius < 300; radius += 0.25) {
      const [spot] = spotsIn([named('Ganymede', 0, 0, radius)]);
      const label = spot?.label;
      if (!spot || !label) throw new Error(`No name at ${radius}.`);
      const [x, y] = [
        Math.max(label.left - spot.x, 0, spot.x - label.left - label.across),
        Math.max(label.top - spot.y, 0, spot.y - label.top - label.down),
      ];
      expect(Math.hypot(x, y), `at ${radius}`).toBeGreaterThan(radius + 6.9);
      if (before) expect(Math.hypot(label.left - before.left, label.top - before.top)).toBeLessThan(2);
      before = label;
    }
  });

  test('is missing on what fills the picture, and where it would reach over the edge', () => {
    const [large, over] = spotsIn([named('Earth', 0, 0, 340), named('Venus', 0, -390, 200)]);
    expect([large?.label, over?.label]).toEqual([undefined, undefined]);
  });

  test('goes to the left of its mark where the edge, a name or the ring of another thing is on the right', () => {
    const [edge] = spotsIn([named('Mars', 570, 0, 16)]);
    expect(edge?.label).toEqual({ left: 1170 - 16 - 7 - 32, top: 400 - 8, across: 32, down: 16 });
    const taken = [{ left: 620, top: 380, across: 60, down: 40 }];
    expect(spotsIn([named('Mars', 0, 0, 16)], NOBODY, { ...ROOM, taken })[0]?.side).toBe('left');
    const [earth, venus] = spotsIn([named('Earth', 0, 0, 16), named('Venus', 60, 10, 16)]);
    expect([earth?.side, venus?.side]).toEqual(['left', 'right']);
  });

  test('stays on the right where something is near on the left, for it would seem to belong to that', () => {
    const near = (away: number) => {
      const names = [named('Earth', 0, 0, 16), named('Venus', 60, 0, 16), named('Mercury', -away, 0, 16)];
      return spotsIn(names)[0]?.side;
    };
    // The name is 40 pixels long and 7 from its own mark, and the ring of the other one reaches 16.
    const end = 16 + 7 + 40 + 16;
    expect([near(end + 20), near(end + 22)]).toEqual(['right', 'left']);
  });

  test('that has gone to the left stays there until something is near it', () => {
    const picture = (venus: number, mars: number) => [
      named('Earth', 0, 0, 16),
      named('Venus', venus, 0, 16),
      named('Mars', -mars, 0, 16),
    ];
    const pictures = [
      picture(300, 300),
      picture(60, 300),
      picture(300, 300),
      picture(300, 100),
      picture(300, 90),
    ];
    expect(sidesIn(pictures).map(([earth]) => earth)).toEqual(['right', 'left', 'left', 'left', 'right']);
  });

  test('never goes over to the left while time runs, whatever passes through it', () => {
    const pictures = Array.from({ length: 300 }, (_, at) => [
      named('Sun', 0, 0, 16),
      named('Mercury', 150 - at, 5, 16),
    ]);
    const sides = (runs: boolean) => new Set(sidesIn(pictures, { ...ROOM, runs }).map(([sun]) => sun));
    expect([sides(true), sides(false)]).toEqual([new Set(['right']), new Set(['right', 'left'])]);
  });

  test('that is on the card is not written, and is in the way of no other', () => {
    const names = [named('Io', 0, 0, 16), named('Europa', 0, 14, 16)];
    const spots = spotsIn(names, NOBODY, { ...ROOM, onCard: 'block:made/Io' });
    expect(spots.map(({ label }) => label !== undefined)).toEqual([false, true]);
  });

  test('gives way to a more important one, and to what lies over the picture', () => {
    const names = [named('Sun', 0, 0, 16), named('Mercury', 10, 6, 16), named('Mars', -300, 0, 16)];
    expect(spotsIn(names).map(({ label }) => label !== undefined)).toEqual([true, false, true]);
    const taken = [{ left: 240, top: 380, across: 120, down: 40 }];
    const spots = spotsIn(names, NOBODY, { ...ROOM, taken });
    expect(spots.map(({ label }) => label !== undefined)).toEqual([true, false, false]);
  });

  test('that stood stays until another one is on it, and comes only where it has some room', () => {
    // The two stand 20 pixels apart, one over the other: each is 16 high.
    const names = [named('Io', 0, 0, 16), named('Europa', 0, 20, 16)];
    const [, second] = spotsIn(names);
    expect(second?.label).toBeUndefined();
    const [, still] = spotsIn(names, new Map([['block:made/Europa', 'right']]));
    expect(still?.label).toBeDefined();
    const [, gone] = spotsIn(
      [named('Io', 0, 0, 16), named('Europa', 0, 14, 16)],
      new Map([['block:made/Europa', 'right']]),
    );
    expect(gone?.label).toBeUndefined();
  });

  test('is never on another one, nor on what lies over the picture, however many there are', () => {
    let count = 0;
    for (const { names, stood, room } of crowds()) {
      const boxes = spotsIn(names, stood, room).flatMap(({ label }) => label ?? []);
      for (const [at, one] of boxes.entries()) {
        for (const other of [...room.taken, ...boxes.slice(0, at)]) {
          expect(overlap(one, other)).toBeLessThan(1e-9);
        }
        count += 1;
      }
    }
    expect(count).toBeGreaterThan(1000);
  });

  test('on the left is far nearer to its own mark than to any other, however many there are', () => {
    let count = 0;
    for (const { names, room } of crowds()) {
      const spots = spotsIn(names, NOBODY, room);
      for (const spot of spots.filter(({ side }) => side === 'left')) {
        const others = spots.filter((other) => other !== spot).map((other) => awayFrom(spot, other));
        expect(awayFrom(spot, spot)).toBeCloseTo(7, 6);
        expect(Math.min(...others)).toBeGreaterThan(20.9);
        count += 1;
      }
    }
    expect(count).toBeGreaterThan(50);
  });

  test('stays where it is in a picture that stands still, however many there are', () => {
    for (const { names, stood, room } of crowds()) {
      const spots = spotsIn(names, stood, room);
      expect(spotsIn(names, standing(spots), room)).toEqual(spots);
    }
  });
});

/** Pictures with many things in them, some of whose names stood in the picture before. */
function crowds() {
  const lots = chances(402n);
  return Array.from({ length: 100 }, () => {
    const names = Array.from({ length: 40 }, (_, one) => {
      return named(
        `Thing ${one}`,
        lots.between(-600, 600),
        lots.between(-400, 400),
        10 ** lots.between(0, 2.5),
      );
    });
    const stood = new Map(
      names.filter(() => lots.isSo(2)).map(({ thing }) => [thing, lots.isSo(2) ? 'right' : 'left'] as const),
    );
    return { names, stood, room: { ...ROOM, taken: [{ left: 0, top: 0, across: 1200, down: 70 }] } };
  });
}

/** How far the name of one thing is from the disc or the ring of another. */
function awayFrom({ label }: Spot, { x, y, radius }: Spot): number {
  if (!label) return Number.POSITIVE_INFINITY;
  const across = Math.max(label.left - x, 0, x - label.left - label.across);
  const down = Math.max(label.top - y, 0, y - label.top - label.down);
  return Math.hypot(across, down) - radius;
}

/** How many square pixels two boxes share. */
function overlap(one: Box, other: Box): number {
  const across = Math.min(one.left + one.across, other.left + other.across) - Math.max(one.left, other.left);
  const down = Math.min(one.top + one.down, other.top + other.down) - Math.max(one.top, other.top);
  return Math.max(0, across) * Math.max(0, down);
}

describe('a click', () => {
  const names = [
    named('Earth', 0, 0, 200),
    named('Moon', 100, 0, 16),
    named('Mars', -400, 0, 16),
    named('Phobos', -400, 24, 16),
  ];
  const hits = (x: number, y: number, given = names) => hitIn(spotsIn(given), ROOM, 600 + x, 400 + y)?.name;

  test.for([
    ['a disc', -150, 0, 'Earth'],
    ['a mark that lies on a disc', 104, 3, 'Moon'],
    ['near a mark', -400, -15, 'Mars'],
    ['the nearer one of two marks', -400, 10, 'Mars'],
    ['the other one of two marks', -400, 14, 'Phobos'],
    ['a name', -360, 0, 'Mars'],
    ['nothing', -200, 300, undefined],
  ] as const)('on %s hits what lies there', ([, x, y, name]) => {
    expect(hits(x, y)).toBe(name);
  });

  test('on a tiny disc hits it within 16 pixels', () => {
    const tiny = [named('Io', 0, 0, 1)];
    expect([hits(-15, 0, tiny), hits(-17, 0, tiny)]).toEqual(['Io', undefined]);
  });

  test('on a disc that fills the picture hits nothing, so that a hand on it only turns it', () => {
    expect(hits(-150, 0, [named('Earth', 0, 0, 340)])).toBeUndefined();
  });
});

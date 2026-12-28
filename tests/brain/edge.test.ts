import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { Pair } from '../../contract/places.ts';
import { levelFor } from '../../contract/tiles.ts';
import { isThere, type Life } from '../../contract/time/life.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View, Window } from '../../contract/view.ts';
import { type BallSeen, globesRead } from '../../engine/brain/globe.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { halvesOf } from '../../engine/brain/shares.ts';
import { tilesIn } from '../../engine/brain/tiles.ts';
import { eachInto, lookingFrom, turnedLeft, UPRIGHT } from '../../engine/brain/vectors.ts';
import type { Plan, ThingSeen } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, finelyMapped, knownIn } from './known.ts';
import { chances, lotsOf, sideWith, WINDOW } from './views.ts';

/* Globes that nobody sees, and globes that are seen on edge. Neither may fill the room with tiles. */

/** Windows of a laptop, of a phone that is held upright, of a screen that is far wider than it is high, and of a fine one. */
const WINDOWS: readonly Window[] = (
  [
    [1280, 720],
    [390, 844],
    [2560, 1080],
    [3024, 1720],
  ] as const
).map(([across, down]) => ({ across, down, quality: { across, down, pictures: 60 }, beat: 0 }));

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  // The maps are as fine as those of real ground, so the levels go on far below the size of a moon.
  const world = finelyMapped(tinyWorld(name), 2000);
  const known = knownIn(blockOf(world));
  const { firstView, present } = world.release;
  const planet = world.things.find(({ id }) => known.outside(id)?.maps.length)?.id as Id;
  const moon = world.things.find(({ id, parent, life }) => {
    return parent === planet && known.outside(id)?.body && !life.end;
  })?.id as Id;

  /** The moon from the side on which the planet stands right behind it, or a little off that. */
  function overMoon(width: number, aside: Pair = [0, 0]): View {
    const [longitude, latitude] = sideWith(world, moon, moon, planet, present);
    const stars: Pair = [longitude + aside[0], Math.min(90, Math.max(-90, latitude + aside[1]))];
    return {
      ...firstView,
      chosen: moon,
      pin: { follows: 'body' },
      angles: { stars },
      width,
      date: present,
      pace: STILL,
    };
  }

  function bodiesOfPages({ restsOn, needs }: Plan): (Id | undefined)[] {
    const asked = needs.flatMap((need) => ('directory' in need ? [need.directory] : []));
    return [...restsOn.directory, ...asked].filter(({ holds }) => holds === 'tiles').map(({ of }) => of);
  }

  test('a planet that lies behind the ground of its moon is asked for nothing', () => {
    const { radius = 1 } = known.outside(moon)?.body?.phases.at(-1) ?? {};
    const lot = chances(171n);
    // The corners of the picture lie further from its middle than its sides do.
    const far = Math.hypot(WINDOW.across, WINDOW.down) / WINDOW.down / 2;
    for (let at = 0; at < 60; at += 1) {
      const aside: Pair = [lot.between(-0.3, 0.3), lot.between(-0.3, 0.3)];
      const behind = planOf(known, overMoon((radius / far) * 10 ** lot.between(-3, -0.01), aside), WINDOW);
      expect(behind.things.map(({ thing }) => thing)).toContain(planet);
      expect(behind.globes.map(({ of }) => of)).not.toContain(planet);
      expect(bodiesOfPages(behind)).not.toContain(planet);
      expect(behind.centre).toMatchObject({ thing: moon });
      // Where the moon leaves a corner of the picture free, the planet is seen there.
      const beside = planOf(known, overMoon((radius / far) * 10 ** lot.between(0.01, 1), aside), WINDOW);
      expect(beside.globes.map(({ of }) => of)).toContain(planet);
    }
  });

  test('no globe is left out that any point of the picture shows', () => {
    const lots = lotsOf(world, 172n);
    let seen = 0;
    for (let at = 0; at < 1500; at += 1) {
      const view = lots.isSo(3)
        ? overMoon(10 ** lots.between(4, 8), [lots.between(-60, 60), lots.between(-30, 30)])
        : lots.oneOf([lots.view, lots.viewInto, lots.viewOfGround])();
      const plan = planOf(known, view, WINDOW);
      // Two globes at most are drawn from tiles.
      if (plan.globes.length === 2) continue;
      const crossed = new Set(plan.crossings.map(({ into }) => into));
      for (const thing of inFront(plan)) {
        if (!hasLayers(thing.thing, view) || !crossed.has(thing.thing)) continue;
        expect(thing.drawn, `${thing.thing} in ${JSON.stringify(view)}`).toBe('globe');
        seen += 1;
      }
    }
    expect(seen).toBeGreaterThan(20);
  });

  /** Whether a body has a map at the date of a view, and a layer in it that the view shows. */
  function hasLayers(id: Id, { date, layers }: View): boolean {
    const { maps = [], life } = known.outside(id) ?? {};
    return maps.some((map) => {
      return (
        isThere(date, map.life ?? (life as Life)) &&
        map.layers.some(({ name, shown }) => {
          return shown === 'always' || layers.includes(name);
        })
      );
    });
  }

  /** The bodies that are seen at any of many points of a picture: at each the one that reaches nearest to the eye. */
  function inFront({ things }: Plan): Set<ThingSeen> {
    const balls = things.filter(({ ball, strength }) => ball && strength === 1);
    const steps = Array.from({ length: 21 }, (_, at) => (at - 10) / 20);
    const found = steps.flatMap((aside) => {
      return steps.flatMap((up) => {
        const [x, y] = [(aside * WINDOW.across) / WINDOW.down, up];
        const heights = balls.map((ball) => {
          const rest = ball.radius ** 2 - (x - ball.at[0]) ** 2 - (y - ball.at[1]) ** 2;
          return { ball, high: rest > 0 ? ball.at[2] + Math.sqrt(rest) : Number.NEGATIVE_INFINITY };
        });
        const highest = heights.reduce((best, one) => (one.high > best.high ? one : best), {
          ball: undefined as ThingSeen | undefined,
          high: Number.NEGATIVE_INFINITY,
        });
        return highest.ball ? [highest.ball] : [];
      });
    });
    return new Set(found);
  }

  /** The planet as a ball of some radius, anywhere in the picture, and a view that shows all of its layers. */
  function planetAt(eye: ReturnType<typeof lookingFrom>, radius: number, [aside, up]: Pair) {
    const outside = known.outside(planet) as BallSeen['outside'];
    const layers = outside.maps.flatMap((map) => map.layers.map(({ name }) => name));
    const ball: BallSeen = {
      outside,
      axes: eachInto(eye, UPRIGHT),
      at: [aside, up, -radius],
      radius,
      gone: 1,
    };
    return { ball, view: { ...overMoon(1), chosen: planet, layers } };
  }

  /** How many pixels of a tile the short side of a picture has (D-0092). In a large window one covers up to two. */
  const tilePixels = ({ across, down }: Window) => {
    const short = Math.min(across, down);
    if (short <= 720) return short;
    return short <= 1440 ? 720 : short / 2;
  };

  test.for(WINDOWS)('ground seen from above is as sharp as a picture of $across x $down', (window) => {
    const lot = chances(173n);
    const { finest = 0 } = known.outside(planet)?.maps[0] ?? {};
    for (let at = 0; at < 200; at += 1) {
      const side: Pair = [lot.between(-180, 180), lot.between(-90, 90)];
      const eye = turnedLeft(lookingFrom(side), lot.between(-180, 180));
      const radius = 10 ** lot.between(-1, 3);
      const near: Pair = radius < 1 ? [lot.between(-0.5, 0.5), lot.between(-0.5, 0.5)] : [0, 0];
      const { ball, view } = planetAt(eye, radius, near);
      const [globe] = globesRead(known, view, window, [ball]).globes.values();
      const sharp = Math.min(finest, levelFor(radius, 1 / tilePixels(window)));
      for (const { level } of globe?.globe.layers ?? []) expect(level).toBe(sharp);
    }
  });

  test('the tiles of a view stay as they are when the chip has time for fewer pixels only', () => {
    const lot = chances(175n);
    const window: Window = {
      across: 1920,
      down: 1080,
      quality: { across: 1920, down: 1080, pictures: 60 },
      beat: 0,
    };
    const eased: Window = { ...window, quality: { across: 960, down: 540, pictures: 30 } };
    for (let at = 0; at < 50; at += 1) {
      const eye = lookingFrom([lot.between(-180, 180), lot.between(-90, 90)]);
      const { ball, view } = planetAt(eye, 10 ** lot.between(-1, 3), [0, 0]);
      const tilesOf = (seen: Window) => {
        const [globe] = globesRead(known, view, seen, [ball]).globes.values();
        return globe?.globe.layers.map(({ level, tiles }) => ({ level, tiles }));
      };
      expect(tilesOf(window)).toBeDefined();
      expect(tilesOf(eased)).toEqual(tilesOf(window));
    }
  });

  test.for(WINDOWS)(
    'a globe seen on edge in $across x $down holds no more tiles than ground from above',
    (window) => {
      const lot = chances(174n);
      const { trials, time } = limits;
      const short = tilePixels(window);
      const long = (short * Math.max(window.across, window.down)) / Math.min(window.across, window.down);
      const pixels = (short * long) / (time.chip.widthPixels * time.chip.heightPixels);
      const most = Math.min(200, trials.heights.tiles * Math.max(1, pixels));
      const halves = halvesOf(window);
      let coarser = 0;
      for (let at = 0; at < 150; at += 1) {
        const eye = turnedLeft(lookingFrom([lot.between(-180, 180), lot.between(-90, 90)]), 0);
        const radius = 10 ** lot.between(0, 5);
        // Its edge crosses the picture, or runs by close to it.
        const [way, off] = [lot.between(0, 2 * Math.PI), radius + lot.between(-0.8, 0.8)];
        const { ball, view } = planetAt(eye, radius, [off * Math.cos(way), off * Math.sin(way)]);
        const [globe] = globesRead(known, view, window, [ball]).globes.values();
        const layers = globe?.globe.layers ?? [];
        const levels = new Set(layers.map(({ level }) => level));
        expect(levels.size).toBeLessThanOrEqual(1);
        for (const { tiles } of layers) expect(tiles.length).toBeLessThanOrEqual(most);
        const [level = 0] = levels;
        const sharp = levelFor(radius, 1 / tilePixels(window));
        const { finest = 0 } = known.outside(planet)?.maps[0] ?? {};
        if (layers.length === 0 || level === Math.min(sharp, finest)) continue;
        // The next level would hold too many, in one layer at least.
        const next = layers.map(
          ({ axes }) => tilesIn({ axes, at: ball.at, radius, halves }, level + 1).length,
        );
        expect(Math.max(...next)).toBeGreaterThan(most);
        coarser += 1;
      }
      expect(coarser).toBeGreaterThan(20);
    },
  );
});

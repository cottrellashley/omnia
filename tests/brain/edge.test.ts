import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { Pair } from '../../contract/places.ts';
import { levelFor } from '../../contract/tiles.ts';
import { isThere, type Life } from '../../contract/time/life.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View, Window } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { type BallSeen, globesRead } from '../../engine/brain/globe.ts';
import { widthAt } from '../../engine/brain/perspective.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { halvesOf } from '../../engine/brain/shares.ts';
import { tilesIn } from '../../engine/brain/tiles.ts';
import { eachInto, lookingFrom, turnedLeft, UPRIGHT } from '../../engine/brain/vectors.ts';
import { inFull } from '../../engine/brain/widths.ts';
import type { Plan, Spot, ThingSeen } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { depthOfBall } from '../oracles/balls.ts';
import { drawnAt, pictureOf, seenAt } from '../oracles/picture.ts';
import { middleOf } from '../oracles/pin.ts';
import { alwaysAt, tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, finelyMapped, knownIn } from './known.ts';
import { chances, lotsOf, sideWith, WINDOW } from './views.ts';

/* Globes that nobody sees, and globes that are seen on edge. Neither may fill the room with tiles. */

/** How far the picture of a laptop goes from its middle to each side, and up and down. */
const REACH = halvesOf(WINDOW);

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
  // The maps are as fine as those of real ground, so the levels go on far below the size of a moon. The moon goes round
  // close by. So its planet is a globe as seen from there, though it stands behind it and is drawn smaller.
  const { world, planet, moon, apart } = withMoonCloseBy(finelyMapped(tinyWorld(name), 2000));
  const known = knownIn(blockOf(world));
  const { firstView, present } = world.release;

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
    // The ground leaves the corners of the picture first. They lie further from its middle than its sides do. There the
    // line of sight only touches the ball, and the eye stands so many widths over its front as the perspective goes into 1.
    const corner = Math.hypot(...REACH);
    const leaves = (radius * (Math.hypot(1, inFull() * corner) - inFull() * corner)) / corner;
    const count = { behind: 0, beside: 0 };
    for (let at = 0; at < 400; at += 1) {
      const isCovered = lot.isSo();
      const width = leaves * 10 ** (isCovered ? lot.between(-3, -0.01) : lot.between(0.05, 1));
      // So wide is the picture at the planet, for each metre that lies between the two. The planet is drawn within that.
      const wide = width / apart + pictureOf(world, overMoon(width)).perspective;
      const aside = REACH.map((far) => (Math.atan(lot.between(-far, far) * wide) * 180) / Math.PI);
      const view = overMoon(width, aside as unknown as Pair);
      const picture = pictureOf(world, view);
      const [ofPlanet, ofMoon] = [planet, moon].map((id) => seenAt(picture, middleOf(world, id, present)));
      const drawn = drawnAt(picture, middleOf(world, planet, present));
      if (!ofPlanet || !ofMoon || !drawn) continue;
      // The middle of the planet lies in the picture, or behind what covers it.
      if (drawn.some((far, on) => Math.abs(far) > (REACH[on] ?? 0))) continue;
      const plan = planOf(known, view, WINDOW);
      const globes = plan.globes.map(({ of }) => of);
      const isFree = depthOfBall(drawn, ofMoon, radius / picture.width, picture.perspective) === undefined;
      expect(plan.centre).toMatchObject({ thing: moon });
      if (isCovered) {
        expect(isFree).toBe(false);
        expect(plan.things.map(({ thing }) => thing)).toContain(planet);
        expect(globes).not.toContain(planet);
        expect(bodiesOfPages(plan)).not.toContain(planet);
        count.behind += 1;
      } else if (isFree) {
        // Where the moon leaves a corner of the picture free, the planet is seen there.
        expect(globes, JSON.stringify(view)).toContain(planet);
        count.beside += 1;
      }
    }
    expect(Math.min(count.behind, count.beside)).toBeGreaterThan(30);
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
  function inFront({ things, eye }: Plan): Set<ThingSeen> {
    const { perspective = 0 } = eye ?? {};
    const balls = things.filter(({ ball, strength }) => ball && strength === 1);
    const steps = Array.from({ length: 21 }, (_, at) => (at - 10) / 20);
    const found = steps.flatMap((aside) => {
      return steps.flatMap((up) => {
        const point = [(aside * WINDOW.across) / WINDOW.down, up] as const;
        const heights = balls.map((ball) => {
          const high = depthOfBall(point, ball.at, ball.radius, perspective) ?? Number.NEGATIVE_INFINITY;
          return { ball, high };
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

  /**
   * The planet as a ball of some radius, anywhere in the picture, and a view that shows all of its layers. The picture is
   * flat, or as deep as it is in space.
   */
  function planetAt(eye: ReturnType<typeof lookingFrom>, radius: number, [aside, up]: Pair, perspective = 0) {
    const outside = known.outside(planet) as BallSeen['outside'];
    const layers = outside.maps.flatMap((map) => map.layers.map(({ name }) => name));
    const at: Spot = [aside, up, -radius];
    const wide = widthAt({ width: 1, perspective }, at, radius);
    const ball: BallSeen = {
      outside,
      axes: eachInto(eye, UPRIGHT),
      at,
      radius,
      perspective,
      wide,
      metre: 1e-6,
      gone: 1,
      pictured: 1,
    };
    return { ball, view: { ...overMoon(1), chosen: planet, layers } };
  }

  /** On a screen that is higher than so many pixels, the ground is no sharper than on this one. */
  const tilePixels = ({ across, down }: Window) => {
    return Math.min(across, down, limits.pictures.groundLevel.atMostPixels);
  };

  test.for(WINDOWS)('ground seen from above is as sharp as a picture of $across x $down', (window) => {
    const lot = chances(173n);
    const { finest = 0 } = known.outside(planet)?.maps[0] ?? {};
    for (let at = 0; at < 200; at += 1) {
      const side: Pair = [lot.between(-180, 180), lot.between(-90, 90)];
      const eye = turnedLeft(lookingFrom(side), lot.between(-180, 180));
      const radius = 10 ** lot.between(-1, 3);
      const near: Pair = radius < 1 ? [lot.between(-0.5, 0.5), lot.between(-0.5, 0.5)] : [0, 0];
      const { ball, view } = planetAt(eye, radius, near, lot.isSo() ? inFull() : 0);
      const [globe] = globesRead(known, view, window, [ball]).globes.values();
      const sharp = Math.min(finest, levelFor(radius, ball.wide / tilePixels(window)));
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
      const { flat, deep, widthPixels, heightPixels } = limits.pictures.tilesOfLayer;
      const short = tilePixels(window);
      const long = (short * Math.max(window.across, window.down)) / Math.min(window.across, window.down);
      const pixels = Math.max(1, (short * long) / (widthPixels * heightPixels));
      const halves = halvesOf(window);
      let coarser = 0;
      for (let at = 0; at < 150; at += 1) {
        const eye = turnedLeft(lookingFrom([lot.between(-180, 180), lot.between(-90, 90)]), 0);
        const radius = 10 ** lot.between(0, 5);
        // Its edge crosses the picture, or runs by close to it. In perspective the line of sight there leans outward.
        const [perspective, most] = lot.isSo() ? [inFull(), deep] : [0, Math.min(deep, flat * pixels)];
        const [way, edge] = [lot.between(0, 2 * Math.PI), lot.between(-0.8, 0.8)];
        const off = radius * Math.hypot(1, perspective * edge) - radius * perspective * edge + edge;
        const { ball, view } = planetAt(eye, radius, [off * Math.cos(way), off * Math.sin(way)], perspective);
        const [globe] = globesRead(known, view, window, [ball]).globes.values();
        const layers = globe?.globe.layers ?? [];
        const levels = new Set(layers.map(({ level }) => level));
        expect(levels.size).toBeLessThanOrEqual(1);
        for (const { tiles } of layers) expect(tiles.length).toBeLessThanOrEqual(most);
        const [level = 0] = levels;
        const sharp = levelFor(radius, ball.wide / tilePixels(window));
        const { finest = 0 } = known.outside(planet)?.maps[0] ?? {};
        if (layers.length === 0 || level === Math.min(sharp, finest)) continue;
        // The next level would hold too many, in one layer at least.
        const next = layers.map(({ axes }) => tilesIn({ ...ball, axes, halves }, level + 1).length);
        expect(Math.max(...next)).toBeGreaterThan(most);
        coarser += 1;
      }
      expect(coarser).toBeGreaterThan(20);
    },
  );
});

/** The same world, with the moon of the planet that has a map eight radii of that away from it. */
function withMoonCloseBy(world: World): {
  readonly world: World;
  readonly planet: Id;
  readonly moon: Id;
  readonly apart: number;
} {
  const balls = new Map(world.parts.flatMap((part) => (part.kind === 'body' ? [[part.of, part]] : [])));
  const planet = world.parts.find(({ kind }) => kind === 'map on a globe')?.of as Id;
  const moon = world.things.find(({ id, parent, life }) => {
    return parent === planet && balls.has(id) && !life.end;
  })?.id as Id;
  const apart = 8 * Math.max(...(balls.get(planet)?.phases.map(({ radius }) => radius) ?? []));
  const things = world.things.map((thing) => {
    const { place } = thing;
    return thing.id === moon && place && 'orbit' in place
      ? { ...thing, place: { orbit: alwaysAt(apart, place.orbit) } }
      : thing;
  });
  return { world: { ...world, things }, planet, moon, apart };
}

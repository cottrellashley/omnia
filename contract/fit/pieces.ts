import { withCommas } from '../checked.ts';
import { type Ground, heightAt } from '../ground.ts';
import type { Path } from '../reading.ts';
import type { Terms } from '../release.ts';
import { finestPixel } from '../tiles.ts';
import type { Life } from '../time/life.ts';
import { groundsIn, largestGround } from './ground.ts';
import { keepsWithin } from './lives.ts';
import { type Faults, type Held, type Records, thingsById } from './records.ts';

/* What a piece of ground needs of the thing that it belongs to, and of the body that this lies on. */

function piecesOfGround({ parts }: Records): Held<Ground>[] {
  return parts.filter((held): held is Held<Ground> => held.value.kind === 'ground');
}

/** A piece of ground has a middle: the place of its thing, on the ground of a body. */
export function* haveMiddles(records: Records): Faults {
  const byId = thingsById(records);
  const { under } = groundsIn(records);
  for (const held of piecesOfGround(records)) {
    const { place } = byId.get(held.value.of) ?? {};
    // Where there is no body at all, that is told already.
    if ((place && 'ground' in place) || under(held.value.of) === undefined) continue;
    const said = `A piece of ground lies round a place on a body, and "${held.value.of}" has none. Give that thing a place on the "ground", or name a thing that has one, such as a town.`;
    yield held.wrong(['of'], said);
  }
}

/** It is flat enough to be told in metres, and no finer than the globe can be cut. */
export function* fitTheirGlobes(records: Records): Faults {
  const { under, ballOf } = groundsIn(records);
  for (const held of piecesOfGround(records)) {
    const { of, across, detail } = held.value;
    const ball = ballOf(under(of));
    if (!ball) continue;
    const radius = largestGround(ball.phases);
    const widest = radius * WIDEST;
    if (across > widest) {
      const said = `This is wider than a piece of ground can be here, which is ${withCommas(Math.floor(widest))} m. Give two pieces, each of a thing of its own.`;
      yield held.wrong(['across'], said);
    }
    if (detail < finestPixel(radius)) {
      const said = `The ground here is cut no finer than ${finestPixel(radius).toPrecision(2)} metres. Give no less than that.`;
      yield held.wrong(['detail'], said);
    }
  }
}

/** Told in metres on a flat sheet, a place at the edge of so wide a piece lies off by 1 part in 1,200, and a length there by up to 1 in 400. */
const WIDEST = 0.1;

/** What lies on a piece of ground is there only while that piece is. */
export function* lastWithTheirGround(records: Records, terms: Terms): Faults {
  const byId = thingsById(records);
  for (const held of piecesOfGround(records)) {
    const { of, life = byId.get(of)?.life } = held.value;
    for (const [path, own] of livesIn(held.value)) {
      yield* keepsWithin(life, 'the ground that it lies on', held, path, own, terms);
    }
  }
}

function* livesIn({ layers, buildings }: Ground): Generator<[Path, Life]> {
  for (const [l, { shapes }] of layers.entries()) {
    for (const [s, { life }] of shapes.entries()) if (life) yield [['layers', l, 'shapes', s, 'life'], life];
  }
  for (const [b, { life }] of buildings.entries()) if (life) yield [['buildings', b, 'life'], life];
}

/** The thing that a piece of ground belongs to stands on it, and neither over it nor in it. */
export function* standOnTheirGround(records: Records): Faults {
  const byId = thingsById(records);
  for (const held of piecesOfGround(records)) {
    const { of, heights } = held.value;
    const { place } = byId.get(of) ?? {};
    if (!heights || !place || !('ground' in place)) continue;
    const [there, given] = [heightAt(heights, [0, 0]), place.height ?? 0];
    if (Math.abs(there - given) <= 1) continue;
    const said = `In its middle this ground lies at ${there.toFixed(1)} m, and "${of}" is placed at ${given} m. Give that thing the "height" of its ground.`;
    yield held.wrong(['heights'], said);
  }
}

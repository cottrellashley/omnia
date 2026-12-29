import { withCommas } from '../checked.ts';
import { directionOf } from '../directions.ts';
import { type Ground, heightAt, statesAtOnce } from '../ground.ts';
import { NO_PLATE } from '../places.ts';
import type { Path } from '../reading.ts';
import type { Terms } from '../release.ts';
import type { Thing, ThingInRecipe } from '../things.ts';
import { finestPixel } from '../tiles.ts';
import { WIDEST_LEAN } from '../tilt.ts';
import type { Life } from '../time/life.ts';
import { groundsIn, hasGround, largestGround, smallestGround } from './ground.ts';
import { areThereTogether, heightOf, inTenths, NEAR, piecesLaid, within } from './laid.ts';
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

/** Something is in each of its layers and of its crowds, whichever of its recipes tells it. */
export function* fillTheirLists(records: Records): Faults {
  for (const held of piecesOfGround(records)) {
    const { layers, crowds } = held.value;
    const empty = layers.findIndex(({ shapes }) => shapes.length === 0);
    if (empty >= 0) yield held.wrong(['layers', empty], `Nothing lies in this layer. ${giveIt('shapes')}`);
    const nobody = crowds.findIndex(({ groups }) => groups.length === 0);
    if (nobody >= 0) yield held.wrong(['crowds', nobody], `Nobody is in this crowd. ${giveIt('groups')}`);
  }
}

/** No two of its recipes give the same name to a style. */
export function* nameTheirStylesOnce(records: Records): Faults {
  for (const held of piecesOfGround(records)) {
    const names = held.value.styles.map(({ name }) => name);
    const twice = names.findIndex((name, at) => names.indexOf(name) < at);
    if (twice < 0) continue;
    const said = `This ground has a style "${names[twice]}" already, in this recipe or in another one. Use that, or give this one a name of its own.`;
    yield held.wrong(['styles', twice, 'name'], said);
  }
}

function giveIt(field: string): string {
  return `Give it "${field}", here or in a recipe that begins with "more ground", or leave it out.`;
}

/** Each of its layers is in one state at a date, also where several recipes tell of one. */
export function* inOneStateEach(records: Records): Faults {
  for (const held of piecesOfGround(records)) {
    for (const [layer, told] of held.value.layers.entries()) {
      for (const { at, said } of statesAtOnce(told)) yield held.wrong(['layers', layer, 'shapes', at], said);
    }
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

/** The eye leans back only over a ground, and only once the view is so narrow that the picture has no perspective left. */
export function* leanCloseBy({ parts }: Records): Faults {
  for (const held of parts) {
    if (held.value.kind !== 'body' || !held.value.tilt) continue;
    const { phases, tilt } = held.value;
    if (!hasGround(phases)) {
      const said = 'The eye leans back over a ground, and this body never has one. Leave its "tilt" out.';
      yield held.wrong(['tilt'], said);
      continue;
    }
    const widest = WIDEST_LEAN * smallestGround(phases);
    if (tilt.from <= widest) continue;
    const said = `The eye begins to lean back too far out. The ground of this body is ${withCommas(smallestGround(phases))} m in radius where it is smallest, so give a width of ${withCommas(Math.floor(widest))} m at most.`;
    yield held.wrong(['tilt', 'from'], said);
  }
}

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

function* livesIn({ layers, buildings, bridges, crowds }: Ground): Generator<[Path, Life]> {
  for (const [l, { shapes }] of layers.entries()) {
    for (const [s, { life }] of shapes.entries()) if (life) yield [['layers', l, 'shapes', s, 'life'], life];
  }
  for (const [b, { life }] of buildings.entries()) if (life) yield [['buildings', b, 'life'], life];
  for (const [b, { life }] of bridges.entries()) if (life) yield [['bridges', b, 'life'], life];
  for (const [c, { life, groups }] of crowds.entries()) {
    if (life) yield [['crowds', c, 'life'], life];
    for (const [g, { life }] of groups.entries()) if (life) yield [['crowds', c, 'groups', g, 'life'], life];
  }
}

/** The thing that a piece of ground belongs to stands on it, and neither over it nor in it. */
export function* standOnTheirGround(records: Records): Faults {
  const byId = thingsById(records);
  for (const held of piecesOfGround(records)) {
    const { of, heights } = held.value;
    const { place } = byId.get(of) ?? {};
    if (!heights || !place || !('ground' in place) || place.height === undefined) continue;
    const [there, given] = [heightAt(heights, [0, 0]), place.height];
    if (Math.abs(there - given) <= NEAR) continue;
    const said = `In its middle this ground lies at ${there.toFixed(1)} m, and "${of}" is placed at ${given} m. Leave the "height" of that thing out, and it stands on its ground.`;
    yield held.wrong(['heights'], said);
  }
}

/**
 * All else that is placed on a piece of ground stands on it too. The middle of a picture goes to the height that a thing
 * gives. So one that lies in a hill or over it would leave the picture as somebody zooms in on it. Only what faces
 * sideways may lie higher, because it is in a wall that stands there.
 */
export function* standOnPieces(records: Records): Faults {
  const groundsOf = groundsUnder(records);
  for (const held of records.things) {
    const { place } = held.value;
    if (!place || !('ground' in place)) continue;
    const [first, ...others] = groundsOf(held.value);
    if (!first) continue;
    const { height = first.lies, faces } = place;
    for (const ground of [first, ...others]) {
      if (Math.abs(ground.lies - height) <= NEAR || (faces !== undefined && height > ground.lies)) continue;
      const said = place.height === undefined ? onTwoHeights(first, ground) : offTheGround(ground, height);
      yield held.wrong(['place', 'height'], said);
      break;
    }
  }
}

function offTheGround({ of, lies }: Under, height: number): string {
  const off = `${inTenths(Math.abs(lies - height))} m ${height < lies ? 'under' : 'over'} it`;
  return `The ground of "${of}" lies ${inTenths(lies)} m above the ball here. This is placed at ${height} m, and so ${off}. A height counts from the ball, so give this "height: ${inTenths(lies)}". Or leave the height out, and it stands on the ground.`;
}

function onTwoHeights(first: Under, { of, lies }: Under): string {
  return `This stands on two grounds, one after the other, and they lie at two heights here: that of "${first.of}" at ${inTenths(first.lies)} m, and that of "${of}" at ${inTenths(lies)} m. Give two things, each with the life of its ground.`;
}

/** A thing of a sound world, as high as the ground that it stands on where its recipe gives no height. */
export function standingOnGround(records: Records): (thing: Thing) => Thing {
  const groundsOf = groundsUnder(records);
  const owned = new Map(piecesLaid(records).map((piece) => [piece.held.value.of, piece]));
  return (thing) => {
    const { place } = thing;
    if (!place || !('ground' in place) || place.height !== undefined) return thing;
    const own = owned.get(thing.id);
    const height = own ? heightOf(own, [0, 0]) : groundsOf(thing)[0]?.lies;
    return height ? { ...thing, place: { ...place, height } } : thing;
  };
}

/** A piece of ground under something: whose it is, and how high it lies there above the ball. */
interface Under {
  readonly of: string;
  readonly lies: number;
}

/**
 * The pieces of ground that carry a thing while it is there. One with a ground of its own stands on that, and on no
 * other. Whether the two grounds agree is another question.
 */
function groundsUnder(records: Records): (thing: Pick<ThingInRecipe, 'id' | 'place' | 'life'>) => Under[] {
  const { under } = groundsIn(records);
  const pieces = piecesLaid(records);
  const owners = new Set(pieces.map(({ held }) => held.value.of));
  return ({ id, place, life }) => {
    if (!place || !('ground' in place) || owners.has(id)) return [];
    const { ground, plate = NO_PLATE } = place;
    const [way, body] = [directionOf(ground), under(id)];
    return pieces.flatMap((piece): Under[] => {
      const isThere = piece.plate === plate && piece.body === body && areThereTogether(piece.life, life);
      const at = isThere ? within(piece, way) : undefined;
      return at ? [{ of: piece.held.value.of, lies: heightOf(piece, at) }] : [];
    });
  };
}

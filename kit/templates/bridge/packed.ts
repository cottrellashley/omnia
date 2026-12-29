import { HOLDERS } from '../../../contract/bridges.ts';
import type { Offset } from '../../../contract/plane.ts';
import { BRIDGE } from '../cover/packed.ts';
import { pushSigned, pushWhole, Wholes, wholeAt } from '../whole.ts';
import type { StretchOfBridge } from './stretch.ts';

/*
 * A stretch of a bridge as bytes, for a page. It stands among the shapes of the buildings of that page, and begins as they
 * do, with how many bytes follow. The lowest three bits of the next byte are all set. In a building they name the shape of
 * its roof, and no roof has that number.
 *
 *   how many bytes follow
 *   1 byte    7, then 8 where it stands on walls, 16 where its towers are gates, 32 where it is a road, and 64 where lamps
 *             hang along its cables
 *   1 byte    chance
 *             how wide its deck is, how deep, how far one post is from the next, and how far along the bridge it begins
 *             which corner it begins with, and which it ends with
 *             how many corners, and of each how far to the right of the one before it lies, how far ahead of that, how much
 *             higher its deck lies, and how much higher its ground
 *             how many rows of cables, and how far to the right each hangs
 *             how many towers, and of each how far along it stands, and how high its top lies
 *             how much holds it, and of each its place in HOLDERS, from where to where along the bridge, and three heights
 *
 * Every length is in steps of 1/32 m, and whole numbers are written as `../whole.ts` has them.
 */
const STEP = 1 / 32;

const FLAGS = { walls: 8, gates: 16, road: 32, lit: 64 } as const;

export function bytesOfBridge(stretch: StretchOfBridge): Uint8Array {
  const { corners, own, begins, width, deep, apart, aside, stood, held, chance } = stretch;
  const steps = (length: number) => Math.round(length / STEP);
  const flags =
    (stretch.standsOn === 'walls' ? FLAGS.walls : 0) +
    (stretch.towers === 'gates' ? FLAGS.gates : 0) +
    (stretch.isRoad ? FLAGS.road : 0) +
    (stretch.isLit ? FLAGS.lit : 0);
  const bytes: number[] = [BRIDGE + flags, chance];
  for (const length of [width, deep, apart, begins]) pushWhole(bytes, steps(length));
  for (const count of [...own, corners.length]) pushWhole(bytes, count);
  let before = [0, 0, 0, 0];
  for (const { at, up, ground } of corners) {
    const here = [...at, up, ground].map(steps);
    for (const [axis, step] of here.entries()) pushSigned(bytes, step - (before[axis] as number));
    before = here;
  }
  pushWhole(bytes, aside.length);
  for (const right of aside) pushSigned(bytes, steps(right));
  pushWhole(bytes, stood.length);
  for (const { along, top } of stood) {
    pushWhole(bytes, steps(along));
    pushSigned(bytes, steps(top));
  }
  pushWhole(bytes, held.length);
  for (const { by, from, to, highs } of held) {
    bytes.push(HOLDERS.indexOf(by));
    for (const along of [from, to]) pushWhole(bytes, steps(along));
    for (const high of highs) pushSigned(bytes, steps(high));
  }
  const head: number[] = [];
  pushWhole(head, bytes.length);
  return Uint8Array.from([...head, ...bytes]);
}

/** The stretch of a bridge that begins at a place in some bytes. */
export function bridgeAt(bytes: Uint8Array, at: number): StretchOfBridge {
  const [, from] = wholeAt(bytes, at);
  const told = new Wholes(bytes, from);
  const flags = told.byte();
  const has = (flag: number) => Math.floor(flags / flag) % 2 === 1;
  const chance = told.byte();
  const length = () => told.whole() * STEP;
  const signed = () => told.signed() * STEP;
  const [width, deep, apart, begins] = [length(), length(), length(), length()];
  const own = [told.whole(), told.whole()] as const;
  const here: [number, number, number, number] = [0, 0, 0, 0];
  const corners = Array.from({ length: told.whole() }, () => {
    for (const axis of [0, 1, 2, 3] as const) here[axis] += signed();
    const place: Offset = [here[0], here[1]];
    return { at: place, up: here[2], ground: here[3] };
  });
  const aside = Array.from({ length: told.whole() }, signed);
  const stood = Array.from({ length: told.whole() }, () => ({ along: length(), top: signed() }));
  const held = Array.from({ length: told.whole() }, () => {
    const by = HOLDERS[told.byte()] ?? 'cables';
    return { by, from: length(), to: length(), highs: [signed(), signed(), signed()] as const };
  });
  return {
    corners,
    own,
    begins,
    width,
    deep,
    standsOn: has(FLAGS.walls) ? 'walls' : 'posts',
    apart,
    towers: has(FLAGS.gates) ? 'gates' : 'frames',
    isRoad: has(FLAGS.road),
    isLit: has(FLAGS.lit),
    aside,
    stood,
    held,
    chance,
  };
}

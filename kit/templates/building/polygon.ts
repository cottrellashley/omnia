import type { Offset } from '../../../contract/plane.ts';

/* Flat outlines, and what a building needs of them. A ring goes round leftward where its area is more than 0. */

/** The corners of a line that closes, in order. */
export type Ring = readonly Offset[];

/** A piece of a plan: everything inside its outer line, and outside the lines of its yards. */
export interface Plan {
  /** It goes round leftward. */
  readonly outline: Ring;
  /** Each goes round rightward, so what is built always lies on the left of whoever walks along a line. */
  readonly yards: readonly Ring[];
}

/** Twice the area of the triangle that three places make: more than 0 where they go round leftward. */
export function turn([aX, aY]: Offset, [bX, bY]: Offset, [cX, cY]: Offset): number {
  return (bX - aX) * (cY - aY) - (cX - aX) * (bY - aY);
}

export function areaOf(ring: Ring): number {
  const first = ring[0] as Offset;
  let sum = 0;
  for (let at = 2; at < ring.length; at += 1) sum += turn(first, ring[at - 1] as Offset, ring[at] as Offset);
  return sum / 2;
}

/**
 * How far one place in a building can lie from the next, in metres. It is a power of two, so sums and products of places
 * are exact, and nobody ever doubts on which side of a line a corner lies.
 */
export const STEP = 1 / 32;

/** A length, rounded to whole steps. */
export function toStep(length: number): number {
  return Math.round(length / STEP) * STEP + 0;
}

/**
 * A plan from the lines of a recipe. Its corners are rounded to steps, so that whoever reads them out of a page works with
 * the same ones. A corner that comes twice goes, and so does one in the middle of a straight line.
 */
export function planOf(outline: Ring, yards: readonly Ring[] = []): Plan | undefined {
  const tidy = (ring: Ring) => withoutIdle(ring.map(([x, y]) => [toStep(x), toStep(y)] as const));
  const round = tidy(outline);
  if (round.length < 3) return undefined;
  return {
    outline: areaOf(round) > 0 ? round : round.toReversed(),
    yards: yards
      .map(tidy)
      .filter(({ length }) => length > 2)
      .map((yard) => (areaOf(yard) < 0 ? yard : yard.toReversed())),
  };
}

function withoutIdle(ring: Ring): Ring {
  let kept = ring;
  for (;;) {
    const next = kept.filter((corner, at) => {
      const [before, after] = [kept.at(at - 1) as Offset, kept[(at + 1) % kept.length] as Offset];
      return turn(before, corner, after) !== 0;
    });
    if (next.length === kept.length || next.length < 3) return next;
    kept = next;
  }
}

/** Whether a ring that goes round leftward never turns right. */
export function isConvex(ring: Ring): boolean {
  return ring.every((corner, at) => {
    return turn(ring.at(at - 1) as Offset, corner, ring[(at + 1) % ring.length] as Offset) >= 0;
  });
}

/**
 * What lies of a convex piece where `x * places[0] + y * places[1] + rest` is 0 or more. A corner that all but lies on the
 * line counts as lying on it. So two pieces that are cut from one by both sides of a line have the same corners on it.
 */
export function cutBy(piece: Ring, x: number, y: number, rest: number): Ring {
  const far = piece.map(([toX, toY]) => {
    const height = x * toX + y * toY + rest;
    return Math.abs(height) < CLOSE ? 0 : height;
  });
  if (far.every((height) => height >= 0)) return piece;
  if (far.every((height) => height <= 0)) return [];
  const kept: Offset[] = [];
  for (const [at, corner] of piece.entries()) {
    const [here, next] = [far[at] as number, far[(at + 1) % piece.length] as number];
    if (here >= 0) kept.push(corner);
    if (here * next >= 0) continue;
    const other = piece[(at + 1) % piece.length] as Offset;
    const share = here / (here - next);
    kept.push([corner[0] + share * (other[0] - corner[0]), corner[1] + share * (other[1] - corner[1])]);
  }
  return kept;
}

/** Less than anybody can see. */
const CLOSE = 1e-6;

/** A box round a ring, however it lies: its middle, a way that it lies along, and how far it reaches. */
export interface Box {
  readonly middle: Offset;
  /** A way that is 1 long. */
  readonly along: Offset;
  /** Half of its length along that way, and half of its width across it. */
  readonly long: number;
  readonly wide: number;
}

/**
 * The box with the least area of those that lie along an edge of a ring. It lies along its longer way. So a roof over it runs
 * along a wall.
 */
export function boxRound(ring: Ring): Box {
  let best: Box | undefined;
  for (const [at, corner] of ring.entries()) {
    const before = ring.at(at - 1) as Offset;
    const [x, y] = [corner[0] - before[0], corner[1] - before[1]];
    const length = Math.sqrt(x * x + y * y);
    const box = boxAlong(ring, [x / length, y / length]);
    if (!best || box.long * box.wide < best.long * best.wide * (1 - CLOSE)) best = box;
  }
  return best as Box;
}

/** The box round a ring with its longer side as near as can be to a way. */
function boxAlong(ring: Ring, way: Offset): Box {
  const box = boxOn(ring, way);
  const [x, y] = way;
  return box.long >= box.wide ? box : { ...box, along: [0 - y, x], long: box.wide, wide: box.long };
}

/** The box round a ring that lies along a way, whichever of its sides is longer. */
export function boxOn(ring: Ring, [x, y]: Offset): Box {
  const [ahead, aside] = [
    ring.map(([toX, toY]) => toX * x + toY * y),
    ring.map(([toX, toY]) => toY * x - toX * y),
  ];
  const [from, to] = [Math.min(...ahead), Math.max(...ahead)];
  const [right, left] = [Math.min(...aside), Math.max(...aside)];
  const [a, b] = [(from + to) / 2, (right + left) / 2];
  return {
    middle: [a * x - b * y, a * y + b * x],
    along: [x, y],
    long: (to - from) / 2,
    wide: (left - right) / 2,
  };
}

/** Whether a place lies on a plan, and in none of its yards. */
export function isOn(plan: Plan, place: Offset): boolean {
  return isIn(plan.outline, place) && !plan.yards.some((yard) => isIn(yard, place));
}

/** Whether a line goes round a place: whether a ray from it to the right crosses the line an odd number of times. */
function isIn(ring: Ring, place: Offset): boolean {
  let isInside = false;
  let before = ring.at(-1) as Offset;
  for (const corner of ring) {
    const isUp = before[1] <= place[1] && corner[1] > place[1];
    const isDown = corner[1] <= place[1] && before[1] > place[1];
    if ((isUp && turn(before, corner, place) > 0) || (isDown && turn(before, corner, place) < 0)) {
      isInside = !isInside;
    }
    before = corner;
  }
  return isInside;
}

/**
 * For each corner of the outline of a house round one yard, the corner of the yard that belongs to it: the one that lies
 * nearest. There is no answer where the two lines do not go round alike, corner by corner.
 */
export function cornersOfYard({ outline, yards }: Plan): Ring | undefined {
  const [yard, ...others] = yards;
  const many = outline.length;
  if (!yard || others.length > 0 || yard.length !== many) return undefined;
  const nearest = outline.map(([x, y]) => {
    const far = yard.map(([toX, toY]) => (toX - x) ** 2 + (toY - y) ** 2);
    return far.indexOf(Math.min(...far));
  });
  // A yard goes round rightward. So what belongs to the next corner of the outline comes one before in it.
  const isAlike = nearest.every((at, corner) => nearest[(corner + 1) % many] === (at + many - 1) % many);
  return isAlike ? nearest.map((at) => yard[at] as Offset) : undefined;
}

/** Every line of a plan: the one round it, and those round its yards. What is built lies on the left of all of them. */
export function linesOf({ outline, yards }: Plan): readonly Ring[] {
  return yards.length === 0 ? [outline] : [outline, ...yards];
}

/** Whether two ways between places cross. Two that only touch do not. */
export function areCrossed(a: Offset, b: Offset, c: Offset, d: Offset): boolean {
  return turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;
}

/**
 * The same plan with every edge moved so far into what is built. Where one of its edges would go, or two of its lines
 * would meet, there is no such plan.
 */
export function insetBy(plan: Plan, far: number): Plan | undefined {
  const lines = linesOf(plan).map((ring) => movedIn(ring, far));
  if (lines.some((ring) => ring === undefined)) return undefined;
  const [outline, ...yards] = lines as Ring[];
  return outline && areApart([outline, ...yards]) ? { outline, yards } : undefined;
}

function movedIn(ring: Ring, far: number): Ring | undefined {
  const ways = ring.map((corner, at): Offset => {
    const next = ring[(at + 1) % ring.length] as Offset;
    const [x, y] = [next[0] - corner[0], next[1] - corner[1]];
    const length = Math.sqrt(x * x + y * y);
    return [x / length, y / length];
  });
  const moved: Offset[] = [];
  for (const [at, [x, y]] of ring.entries()) {
    const [[inX, inY], [outX, outY]] = [ways.at(at - 1) as Offset, ways[at] as Offset];
    // The more sharply a line turns, the further its corner goes. At a point like that of a needle it goes too far.
    const width = 1 + inX * outX + inY * outY;
    if (width < 0.15) return undefined;
    moved.push([x - (far * (inY + outY)) / width, y + (far * (inX + outX)) / width]);
  }
  const isWhole = moved.every(([x, y], at) => {
    const [nextX, nextY] = moved[(at + 1) % moved.length] as Offset;
    const [wayX, wayY] = ways[at] as Offset;
    return (nextX - x) * wayX + (nextY - y) * wayY > STEP;
  });
  return isWhole ? moved : undefined;
}

/** Whether no two edges of some lines cross. */
function areApart(lines: readonly Ring[]): boolean {
  const edges = lines.flatMap((ring) => {
    return ring.map((corner, at) => [corner, ring[(at + 1) % ring.length] as Offset] as const);
  });
  return edges.every(([a, b], at) => {
    return edges.slice(at + 1).every(([c, d]) => !areCrossed(a, b, c, d));
  });
}

/**
 * Cuts a plan into convex pieces. A convex plan is one piece, and any other becomes triangles. They keep all corners, so
 * where three lie in one line, a triangle may have no area.
 */
export function piecesOf({ outline, yards }: Plan): Ring[] {
  if (yards.length === 0 && isConvex(outline)) return [outline];
  const fromTheRight = yards.toSorted((a, b) => mostRight(b)[0] - mostRight(a)[0]);
  return trianglesIn(fromTheRight.reduce((ring, yard) => joined(ring, yard, yards), outline));
}

function mostRight(ring: Ring): Offset {
  return ring.reduce((most, corner) => (corner[0] > most[0] ? corner : most));
}

/**
 * Joins a yard to the line round it by a cut that has no width, so that one line goes round what is left. The cut goes
 * from the corner of the yard that lies furthest right to a corner that no wall stands before. If the yards are joined from
 * the right to the left, there always is one (Eberly, 2002).
 */
function joined(ring: Ring, yard: Ring, yards: readonly Ring[]): Ring {
  const from = mostRight(yard);
  const start = yard.indexOf(from);
  const seen = ring
    .map((corner, at) => ({ at, far: (corner[0] - from[0]) ** 2 + (corner[1] - from[1]) ** 2 }))
    .toSorted((a, b) => a.far - b.far)
    .find(({ at }) => {
      const to = ring[at] as Offset;
      if (!isInCorner(ring, at, from) || !isInCorner(yard, start, to)) return false;
      return [ring, ...yards].every((line) => isFree(from, to, line));
    });
  const at = seen?.at ?? 0;
  return [...ring.slice(0, at + 1), ...yard.slice(start), ...yard.slice(0, start + 1), ...ring.slice(at)];
}

/** Whether no edge of a ring stands between two places. An edge that ends in one of them does not. */
function isFree(from: Offset, to: Offset, ring: Ring): boolean {
  return ring.every((corner, at) => {
    const before = ring.at(at - 1) as Offset;
    if ([from, to].some((place) => isSame(corner, place) || isSame(before, place))) return true;
    return (
      turn(from, to, before) > 0 === turn(from, to, corner) > 0 ||
      turn(before, corner, from) > 0 === turn(before, corner, to) > 0
    );
  });
}

/** Whether the way from a corner of a ring to a place sets out into what the ring goes round. */
function isInCorner(ring: Ring, at: number, place: Offset): boolean {
  const corner = ring[at] as Offset;
  const [before, after] = [ring.at(at - 1) as Offset, ring[(at + 1) % ring.length] as Offset];
  const [isLeftOfFirst, isLeftOfNext] = [turn(before, corner, place) >= 0, turn(corner, after, place) >= 0];
  return turn(before, corner, after) >= 0 ? isLeftOfFirst && isLeftOfNext : isLeftOfFirst || isLeftOfNext;
}

function isSame(a: Offset, b: Offset): boolean {
  return a[0] === b[0] && a[1] === b[1];
}

/**
 * Cuts a ring into triangles, by taking off one corner after another that nothing else reaches into. A line that crosses
 * itself may have no such corner. Then the one that turns most sharply goes, so that this always ends.
 *
 * What is found out about a corner holds until one beside it goes, or the one that reaches into it does. A whole block of
 * houses has a line of some hundred corners, so nothing is asked twice.
 */
function trianglesIn(ring: Ring): Ring[] {
  const corners = ring.map((place, at): CornerLeft => {
    return { place, before: at - 1, after: at + 1, isGone: false, across: UNKNOWN, reaching: undefined };
  });
  (corners[0] as CornerLeft).before = ring.length - 1;
  (corners.at(-1) as CornerLeft).after = 0;
  const [beside, triangles]: [(at: number) => CornerLeft, Ring[]] = [(at) => corners[at] as CornerLeft, []];
  for (let left = ring.length; left > 3; left -= 1) {
    let [ear, least]: [CornerLeft | undefined, number] = [undefined, Number.POSITIVE_INFINITY];
    for (const corner of corners) {
      if (corner.isGone) continue;
      const [before, after] = [beside(corner.before).place, beside(corner.after).place];
      if (corner.across === UNKNOWN) corner.across = acrossAt(before, corner.place, after);
      // Of all the corners that can go, the one with the least waste goes first. So no long splinters are left over.
      if (corner.across >= least) continue;
      if (corner.reaching === undefined || corner.reaching?.isGone) {
        corner.reaching =
          corners.find(({ isGone, place }) => !isGone && isWithin(place, before, corner.place, after)) ??
          null;
      }
      if (corner.reaching === null) [ear, least] = [corner, corner.across];
    }
    const goes = ear ?? leastOf(corners.filter(({ isGone }) => !isGone));
    const [before, after] = [beside(goes.before), beside(goes.after)];
    triangles.push([before.place, goes.place, after.place]);
    goes.isGone = true;
    [before.after, after.before] = [goes.after, goes.before];
    for (const corner of [before, after]) [corner.across, corner.reaching] = [UNKNOWN, undefined];
  }
  triangles.push(corners.flatMap(({ isGone, place }) => (isGone ? [] : [place])));
  return triangles;
}

/** A corner of a ring that corners are taken off, and what is known of it. */
interface CornerLeft {
  readonly place: Offset;
  /** Those next to it that are left, by their places in the ring. */
  before: number;
  after: number;
  isGone: boolean;
  /** The square of the length of the line that is left when it goes, and endless where it turns inward. */
  across: number;
  /** One that lies in the triangle that would go with it, and null where nothing does. */
  reaching: CornerLeft | null | undefined;
}

const UNKNOWN = -1;

function acrossAt(before: Offset, corner: Offset, after: Offset): number {
  if (turn(before, corner, after) <= 0) return Number.POSITIVE_INFINITY;
  return (after[0] - before[0]) ** 2 + (after[1] - before[1]) ** 2;
}

/** The corner whose going changes the least. */
function leastOf(left: readonly CornerLeft[]): CornerLeft {
  const sizes = left.map(({ place }, at) => {
    const [before, after] = [left.at(at - 1), left[(at + 1) % left.length]] as [CornerLeft, CornerLeft];
    return Math.abs(turn(before.place, place, after.place));
  });
  return left[sizes.indexOf(Math.min(...sizes))] as CornerLeft;
}

/** Whether a place lies in a triangle or on its edge, and is none of its corners. */
function isWithin(place: Offset, a: Offset, b: Offset, c: Offset): boolean {
  if (isSame(place, a) || isSame(place, b) || isSame(place, c)) return false;
  return turn(a, b, place) >= 0 && turn(b, c, place) >= 0 && turn(c, a, place) >= 0;
}

/** A place on a plan, whatever else is told of it. */
type OnPlan = readonly [east: number, north: number, ...rest: number[]];

/**
 * Joins triangles in pairs that make a convex piece with four corners, those with the longest edge between them first. So
 * fewer pieces cover the same ground.
 */
export function joinedInPairs<Place extends OnPlan>(
  pieces: readonly (readonly Place[])[],
): (readonly Place[])[] {
  const edges = new Map<string, { readonly piece: number; readonly at: number }>();
  const called = (a: Place, b: Place) => `${a[0]} ${a[1]} ${b[0]} ${b[1]}`;
  const pairs: { one: number; oneAt: number; other: number; otherAt: number; long: number }[] = [];
  for (const [piece, corners] of pieces.entries()) {
    if (corners.length !== 3) continue;
    for (const [at, a] of corners.entries()) {
      const b = corners[(at + 1) % 3] as Place;
      const met = edges.get(called(b, a));
      if (met) {
        const long = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
        pairs.push({ one: met.piece, oneAt: met.at, other: piece, otherAt: at, long });
      } else edges.set(called(a, b), { piece, at });
    }
  }
  const gone = new Set<number>();
  const joined: (readonly Place[])[] = [];
  for (const { one, oneAt, other, otherAt } of pairs.sort((a, b) => b.long - a.long)) {
    if (gone.has(one) || gone.has(other)) continue;
    const [first, second] = [pieces[one] as readonly Place[], pieces[other] as readonly Place[]];
    const four = [
      first[oneAt],
      second[(otherAt + 2) % 3],
      first[(oneAt + 1) % 3],
      first[(oneAt + 2) % 3],
    ] as Place[];
    const bends = four.map((corner, at) =>
      bendAt(four.at(at - 1) as Place, corner, four[(at + 1) % 4] as Place),
    );
    if (bends.some((bend) => bend <= 0)) continue;
    gone.add(one).add(other);
    joined.push(four);
  }
  return [...pieces.filter((_, piece) => !gone.has(piece)), ...joined];
}

function bendAt(a: OnPlan, b: OnPlan, c: OnPlan): number {
  return turn([a[0], a[1]], [b[0], b[1]], [c[0], c[1]]);
}

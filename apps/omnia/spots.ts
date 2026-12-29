import type { Id } from '../../contract/names.ts';
import type { Named } from '../../engine/act/notices.ts';

/* Where the names of a picture stand on the page, and what a click hits. All of it is counted in pixels. */

/** A box on the page, from its left upper corner. */
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly across: number;
  readonly down: number;
}

/** The side of its mark that a name stands on. The name of a large disc stands over it, and there both sides are one. */
export type Side = 'right' | 'left';

/** A thing in the picture as the page shows it. */
export interface Spot {
  readonly thing: Id;
  readonly name: string;
  readonly x: number;
  readonly y: number;
  /** How far its disc reaches, or the ring of its mark. */
  readonly radius: number;
  readonly strength: number;
  /** Where its name stands, and on which side. Both are missing where another name is in the way, or no room is left. */
  readonly label?: Box;
  readonly side?: Side;
}

/** Where a name could stand. */
type Place = Required<Pick<Spot, 'label' | 'side'>>;

/** What the page knows of its own picture. */
export interface Room {
  readonly across: number;
  readonly down: number;
  /** What lies over the picture, where no name can stand. */
  readonly taken: readonly Box[];
  /** The thing whose name is on the card. It needs none in the picture. */
  readonly onCard?: Id | undefined;
  /** While time runs, marks pass through names again and again. So none goes over to the left then. */
  readonly runs?: boolean;
}

/** How far a name stands from the disc or the mark that it belongs to. */
const BESIDE = 7;
/** The name of a mark stands beside it, and that of a large disc over it. It goes round while the disc grows so far. */
const [ASIDE, OVER] = [24, 100];
/** So much room a name needs round it before it comes, and so much to stay. */
const [TO_COME, TO_STAY] = [7, 0];
/** A disc that fills so much of the short side of the picture is what the picture is about, and no name stands on it. */
const FILLS = 0.42;
/**
 * So far off the disc or the ring of another thing has to be, when a name comes to a side and while it stays there. On the
 * left it is three times as far as the mark of its own, or it would seem to belong to the other one.
 */
const CLEAR = { right: [8, 2], left: [3 * BESIDE, 2 * BESIDE] } as const;
/** A mark that shows less than this is in nobody's way. */
const SEEN = 0.3;
/** A mark is as easily hit as a disc of this radius. */
const HIT = 16;

/**
 * Where each thing is on the page, and where its name stands. The names come in their order, so the more important one
 * keeps its place. One that stood in the picture before stays for as long as no other comes over it, so nothing flickers.
 *
 * A name stands to the right of its mark. If another name or the ring of another thing lies there, it goes to the left,
 * but only where nothing else is near. If it cannot, another name drives it away, and a ring does not.
 */
export function spotsOf(
  names: readonly Named[],
  { across, down, taken, onCard, runs = false }: Room,
  sizeOf: (name: string) => readonly [across: number, down: number],
  stood: ReadonlyMap<Id, Side>,
): readonly Spot[] {
  const width = Math.min(across, down);
  const boxes = [...taken];
  const spots = names.map(({ thing, name, at: [right, up], radius, strength }): Spot => {
    const [x, y] = [across / 2 + right * width, down / 2 - up * width];
    return { thing, name, x, y, radius: radius * width, strength };
  });
  return spots.map((spot) => {
    if (spot.thing === onCard || spot.radius > FILLS * width) return spot;
    const size = sizeOf(spot.name);
    const was = stood.get(spot.thing);
    const placeOn = (side: Side): Place | undefined => {
      const label = labelOf(spot, size, side);
      const margin = side === was ? TO_STAY : TO_COME;
      const isFree = isWithin(label, across, down) && !boxes.some((box) => meets(box, label, margin));
      return isFree ? { label, side } : undefined;
    };
    const isClear = (place: Place | undefined) => {
      if (!place) return false;
      const [toCome, toStay] = CLEAR[place.side];
      const margin = place.side === was ? toStay : toCome;
      return !spots.some((other) => {
        return other !== spot && other.strength > SEEN && between(place.label, other) < margin;
      });
    };
    const [right, left] = [placeOn('right'), placeOn('left')];
    const [first, second] = was === 'left' ? [left, right] : [right, left];
    // Over a large disc both sides are one place.
    const keeps = runs || spot.radius >= OVER;
    const place = keeps || isClear(first) ? first : isClear(second) ? second : right;
    if (!place) return spot;
    boxes.push(place.label);
    return { ...spot, ...place };
  });
}

/**
 * Where a name stands. It touches the disc with the middle of its near end, then with its lower corner all the way round,
 * and in the end with the middle of its foot. So it never lies on the disc, and never jumps as that grows.
 */
function labelOf({ x, y, radius }: Spot, [across, down]: readonly [number, number], side: Side): Box {
  const gone = share(radius, ASIDE, OVER);
  const turn = (share(gone, 0.15, 0.7) * Math.PI) / 2;
  const [aside, under] = [share(gone, 0.7, 1) / 2, 0.5 + share(gone, 0, 0.15) / 2];
  const away = radius + BESIDE;
  const [toward, back] = side === 'right' ? [1, aside] : [-1, 1 - aside];
  return {
    left: x + toward * away * Math.cos(turn) - back * across,
    top: y - away * Math.sin(turn) - under * down,
    across,
    down,
  };
}

function share(at: number, from: number, to: number): number {
  return Math.min(1, Math.max(0, (at - from) / (to - from)));
}

function isWithin({ left, top, ...box }: Box, across: number, down: number): boolean {
  return left >= 0 && top >= 0 && left + box.across <= across && top + box.down <= down;
}

/** Whether two boxes come closer than so far. */
function meets(one: Box, other: Box, margin: number): boolean {
  return (
    one.left - margin < other.left + other.across &&
    other.left - margin < one.left + one.across &&
    one.top - margin < other.top + other.down &&
    other.top - margin < one.top + one.down
  );
}

/** How far a name is from the disc of a thing, or from the ring of its mark. It is less than nothing where it lies on it. */
function between({ left, top, across, down }: Box, { x, y, radius }: Spot): number {
  const aside = Math.max(left - x, 0, x - left - across);
  const over = Math.max(top - y, 0, y - top - down);
  return Math.hypot(aside, over) - radius;
}

/**
 * What a click hits. A name counts first. Then it is the smallest disc or mark, because that lies on whatever is larger. A
 * disc that fills the picture is hit by nobody.
 */
export function hitIn(
  spots: readonly Spot[],
  { across, down }: Room,
  x: number,
  y: number,
): Spot | undefined {
  const named = spots.find(({ label }) => {
    return label && meets(label, { left: x, top: y, across: 0, down: 0 }, 4);
  });
  if (named) return named;
  const reachOf = ({ radius }: Spot) => Math.max(radius, HIT);
  const awayFrom = (spot: Spot) => Math.hypot(spot.x - x, spot.y - y);
  const [hit] = spots
    .filter((spot) => spot.radius <= FILLS * Math.min(across, down) && awayFrom(spot) <= reachOf(spot))
    .sort((one, other) => reachOf(one) - reachOf(other) || awayFrom(one) - awayFrom(other));
  return hit;
}

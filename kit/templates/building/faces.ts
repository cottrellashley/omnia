import type { RoofShape } from '../../../contract/buildings.ts';
import type { Offset } from '../../../contract/plane.ts';
import { insetBy, joinedInPairs, linesOf, type Plan, piecesOf, type Ring, STEP } from './polygon.ts';
import { type RoofPiece, slopesOver } from './slopes.ts';
import type { Corner, Face, Solid, SortOfFace } from './solid.ts';
import { standingOn } from './standing.ts';

/**
 * The whole outside of a building, but for what lies under it. The walls come first, edge by edge, and then the roof with
 * all that stands on it. Every machine gives the same faces in the same order.
 */
export function facesOf(solid: Solid): Face[] {
  const sloped = slopesOver(solid);
  const whole = sloped && underSlopes(solid, sloped);
  // Where a roof does not fit the walls, the building gets a flat one, and is closed all the same.
  return whole ?? underDeck(solid);
}

/**
 * How many faces a building has at most. Of a box with a plain roof that is known by its form, and a town has hundreds of
 * those on every tile. Of any other building the faces are made and counted.
 */
export function mostFacesOf(solid: Solid): number {
  const { plan, roof } = solid;
  const corners = linesOf(plan).map(({ length }) => length);
  const isBox = corners.every((many) => many === 4);
  const isBare = roof.rim <= PAINTED && roof.lifts + roof.plant + roof.tanks === 0;
  if (!isBox || !isBare) return facesOf(solid).length;
  const known = roof.goesRound ? ROUND_A_YARD : ON_A_BOX[roof.shape]?.[plan.yards.length];
  return known ?? facesOf(solid).length;
}

/** Eight walls, and eight slopes that may each be cut in two. */
const ROUND_A_YARD = 24;
/** The most faces of a building with four corners, and of one that stands round a yard with four more. */
const ON_A_BOX: { readonly [shape in RoofShape]?: readonly number[] } = {
  flat: [5, 12],
  shed: [5, 12],
  gabled: [9],
  hipped: [8],
};

/** Where the walls of a building begin: where it says, or a little way down in the ground. */
function footOf({ from, foot }: Solid): number {
  return from > 0 ? from : 0 - foot;
}

/** How wide the rim of a flat roof is at most, in metres. Where the plan has no room for it, half of that may do. */
const RIM = 0.35;

/**
 * A rim no higher than this has no faces. The roof lies as high as its top, and the chip paints the rim on it, with its
 * depth and its shade. A town has so many roofs that their rims would be more faces than all of its walls. In metres.
 */
const PAINTED = 0.7;

function underDeck(solid: Solid): Face[] {
  const { plan, height, roof } = solid;
  const foot = footOf(solid);
  const walls = eachEdge(plan).map(([a, b, edge]): Face => {
    return {
      sort: 'wall',
      edge,
      corners: [
        [...a, foot],
        [...b, foot],
        [...b, height],
        [...a, height],
      ],
    };
  });
  const rim = Math.min(roof.rim, height - Math.max(foot, 0));
  const inner = rim > 0 ? (insetBy(plan, RIM) ?? insetBy(plan, RIM / 2)) : undefined;
  const [deck, high] = inner ? [inner, height - rim] : [plan, height];
  const top =
    inner && rim > PAINTED
      ? [...rimBetween(plan, inner, height, high), ...flat('deck', piecesOf(deck), high)]
      : flat('deck', piecesOf(plan), height);
  return [
    ...walls,
    ...(inner && rim <= PAINTED ? withRim(top, plan, rim) : top),
    ...standingOn(deck, high, solid),
  ];
}

/** The faces of a roof on which the chip paints a rim. Each is told which of its sides lie along an edge of the plan. */
function withRim(faces: readonly Face[], plan: Plan, high: number): Face[] {
  const called = ([x, y]: Corner | Offset) => (x / STEP) * 2 ** 17 + y / STEP;
  const after = new Map(eachEdge(plan).map(([a, b]) => [called(a), called(b)]));
  return faces.map((face) => {
    const { corners } = face;
    const sides = corners.reduce((sides, corner, at) => {
      const next = corners[(at + 1) % corners.length] as Corner;
      return after.get(called(corner)) === called(next) ? sides + sideFrom(at, corners.length) : sides;
    }, 0);
    return { ...face, rim: { high, sides } };
  });
}

/** The number of the side that begins at a corner. A face of three has its last corner twice, so its last side is the fourth. */
function sideFrom(at: number, count: number): number {
  return 2 ** (count === 3 && at === 2 ? 3 : at);
}

/** The rim round a flat roof: its top, and the side of it that looks onto the roof. */
function rimBetween(plan: Plan, inner: Plan, top: number, deck: number): Face[] {
  const inside = eachEdge(inner);
  return eachEdge(plan).flatMap(([a, b, edge]): Face[] => {
    const [c, d] = inside[edge] as (typeof inside)[number];
    return [
      {
        sort: 'rim',
        corners: [
          [...a, top],
          [...b, top],
          [...d, top],
          [...c, top],
        ],
      },
      {
        sort: 'rim',
        corners: [
          [...d, deck],
          [...c, deck],
          [...c, top],
          [...d, top],
        ],
      },
    ];
  });
}

function flat(sort: SortOfFace, pieces: readonly Ring[], high: number): Face[] {
  return joinedInPairs(pieces).flatMap((piece) => {
    return inFours(
      sort,
      piece.map(([x, y]): Corner => [x, y, high]),
    );
  });
}

/** A flat convex piece as faces of four corners, and one of three where a corner is left over. */
function inFours(sort: SortOfFace, corners: readonly Corner[]): Face[] {
  const faces: Face[] = [];
  for (let at = 1; at + 1 < corners.length; at += 2) {
    faces.push({ sort, corners: [corners[0] as Corner, ...corners.slice(at, at + 3)] });
  }
  return faces;
}

/** Every edge of a plan, from corner to corner, counted through the outline and then through the yards. */
function eachEdge(plan: Plan) {
  let count = -1;
  return linesOf(plan).flatMap((ring) => {
    return ring.map((a, at) => {
      count += 1;
      return [a, ring[(at + 1) % ring.length] as typeof a, count] as const;
    });
  });
}

/**
 * The walls under a roof that slopes, and the roof. The edges of the roof that no other piece of it meets are where the
 * walls end. If those do not go once round every line of the plan, the roof does not fit, and there is no answer.
 */
function underSlopes(solid: Solid, sloped: readonly (readonly RoofPiece[])[]): Face[] | undefined {
  const { plan, height } = solid;
  const foot = footOf(solid);
  const known = knownPlaces();
  const planes = sloped.map((pieces) => {
    return pieces.map((piece) => onceEach(piece.map(known.placeOf))).filter(({ length }) => length > 2);
  });
  const pieces = planes.flat();
  const met = new Set(pieces.flatMap((piece) => piece.map((a, at) => between(a, nextTo(piece, at)))));
  const after = new Map<number, number>();
  let open = 0;
  for (const piece of pieces) {
    for (const [at, a] of piece.entries()) {
      const b = nextTo(piece, at);
      if (met.has(between(b, a))) continue;
      after.set(a, b);
      open += 1;
    }
  }
  const walls: Face[] = [];
  for (const [a, b, edge] of eachEdge(plan)) {
    const last = known.placeOf([...b, 0]);
    for (let here = known.placeOf([...a, 0]); here !== last; open -= 1) {
      const next = after.get(here);
      if (next === undefined || open < 1) return undefined;
      const [[x, y, up], [toX, toY, toUp]] = [known.at(here), known.at(next)];
      const top: Corner[] = [
        [toX, toY, height + toUp],
        [x, y, height + up],
      ];
      walls.push({ sort: 'wall', edge, corners: [[x, y, foot], [toX, toY, foot], ...top] });
      after.delete(here);
      here = next;
    }
  }
  if (open !== 0) return undefined;
  const roof = planes.flatMap((pieces) => {
    const corners = pieces.map((piece) => piece.map(known.at));
    return joinedInPairs(corners).flatMap((piece) => {
      return inFours(
        'slope',
        piece.map(([x, y, up]): Corner => [x, y, height + up]),
      );
    });
  });
  return [...walls, ...roof];
}

function nextTo(piece: readonly number[], at: number): number {
  return piece[(at + 1) % piece.length] as number;
}

/** A way from one known place to another, as one number. No roof has as many places. */
function between(a: number, b: number): number {
  return a * 65_536 + b;
}

/** The numbers of a ring without those that come twice in a row. */
function onceEach(piece: readonly number[]): number[] {
  return piece.filter((place, at) => place !== piece.at(at - 1));
}

/** Two places that lie closer together than this are one, in metres. Rounding puts them a million times closer. */
const SAME = 1e-5;

/** Gives every place over a plan one number, however it was worked out, and one height. */
function knownPlaces() {
  const known: Corner[] = [];
  return {
    at: (place: number) => known[place] as Corner,
    placeOf(corner: Corner): number {
      const [x, y] = corner;
      const at = known.findIndex(([toX, toY]) => Math.abs(toX - x) < SAME && Math.abs(toY - y) < SAME);
      return at < 0 ? known.push(corner) - 1 : at;
    },
  };
}

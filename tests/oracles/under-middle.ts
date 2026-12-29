import type { Building, Colour, Style } from '../../contract/buildings.ts';
import type { Ground } from '../../contract/ground.ts';
import type { Pair } from '../../contract/places.ts';
import { type Compass, compassAt, type Offset, offsetOf, wayTo } from '../../contract/plane.ts';
import { type ExactDate, inSeconds, SECONDS_A_DAY, spanBetween } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { ROOFINGS, USUAL_ROOFING } from '../../kit/looks/roofs.ts';
import { USUAL_WALLS, WALLS } from '../../kit/looks/walls.ts';
import { facesOf } from '../../kit/templates/building/faces.ts';
import { solidOf } from '../../kit/templates/building/from-recipe.ts';
import type { SortOfFace } from '../../kit/templates/building/solid.ts';
import { isDuring } from './exists.ts';
import { placeOnGround } from './ground.ts';
import { heightOf, meanOf } from './heights.ts';
import { pictureOf } from './picture.ts';
import { groundAxes, groundOf, middleOf, noGround } from './pin.ts';
import { carriedAlong } from './plates.ts';
import { toNumber } from './precise.ts';
import { type Flat, firstMet, type Spot, squareTo } from './rays.ts';
import { type Covering, coveringOf } from './sheet.ts';
import { add, along, dot, scaled, subtract, UPRIGHT, type Vector } from './vectors.ts';

/*
 * What lies under the middle of a picture that is seen from close by, found in the plainest way. It follows the line of
 * sight down in small steps until that is in the ground, and tries every face of every building. It reads the recipes, and
 * knows of no page and of no tile.
 */

/** What the line comes to, in metres and as the eye sees it. */
export interface UnderMiddle {
  /** It is missing where the recipe does not say what is there. */
  readonly material?: string | undefined;
  /** How far before the middle of the picture it lies, toward the eye. */
  readonly nearer: number;
  readonly out: Spot;
  /** What it is, for a test that says what it has seen. */
  readonly sort: SortOfFace | 'cover' | 'bare ground';
  /** On the ground, how far it is from there to the nearest edge of anything that covers it. */
  readonly edge?: number;
  /** The colour of a wall or of a roof, as a screen shows it. */
  readonly colour?: Colour | undefined;
}

/** A piece of ground, ready for as many lines as a test follows. */
export interface GroundToMeet {
  readonly ground: Ground;
  readonly compass: Compass;
  readonly radius: number;
  readonly date: ExactDate;
  /** How high it lies at its own place, where its recipe gives no heights. */
  readonly flat: number;
  readonly faces: readonly {
    readonly corners: Flat;
    readonly sort: SortOfFace;
    readonly of: Style;
    readonly building: Building;
  }[];
  /** What each layer covers, from the highest to the lowest. */
  readonly layers: readonly { readonly material?: string | undefined; readonly covering: Covering }[];
}

export function groundToMeet(world: World, ground: Ground, radius: number, date: ExactDate): GroundToMeet {
  const { ground: middle = [0, 0], height: flat = 0 } = placeOnGround(world, ground.of) ?? {};
  const compass = compassAt(middle as Pair);
  const there = ground.buildings.filter(({ life }) => !life || isDuring(life, date));
  const faces = there.flatMap((building: Building) => {
    const of = ground.styles.find(({ name }) => name === building.style) as Style;
    const placed = solidOf(building, of, (place) => heightOf(ground, flat, place));
    if (!placed) return [];
    const { place, ground: high, solid } = placed;
    // Work from the recipe in days. Even in a town's last days a ray may reach a house whose roof is coming down.
    const { life, whole } = building;
    let raised = 1;
    if (life?.end && !whole) {
      const since = inSeconds(spanBetween(life.start.date, date)) / SECONDS_A_DAY;
      const left = inSeconds(spanBetween(date, life.end.date)) / SECONDS_A_DAY;
      const days = Math.min(250, (since + left) / 4);
      raised = Math.min(1, since / days, left / days);
      if (raised === 0) return [];
    }
    // Each corner is put on the ball by itself.
    const onBall = ([right, ahead, up]: Spot): Spot => {
      const way = wayTo(compass, [place[0] + right, place[1] + ahead], radius);
      return way.map((axis) => axis * (radius + high + (up > 0 ? raised * up : up))) as unknown as Spot;
    };
    return facesOf(solid).map(({ sort, corners }) => ({ sort, corners: corners.map(onBall), of, building }));
  });
  const layers = ground.layers
    .filter(({ shown }) => shown === 'always')
    .map(({ name, material }) => ({ material, covering: coveringOf(ground, name, date) }))
    .reverse();
  return { ground, compass, radius, date, flat, faces, layers };
}

/**
 * The line of sight through the middle of a picture: the place there, and the way to the eye. They are told along the axes
 * of a piece of ground: those of its body, as the plate has carried them that this ground lies on.
 */
export interface LineOfSight {
  readonly at: Spot;
  readonly toEye: Spot;
  /** The way that is to the right in the picture, and the way that is up. */
  readonly right: Spot;
  readonly up: Spot;
}

export function lineOfSight(world: World, view: View, { of }: Ground): LineOfSight {
  const { date } = view;
  const { body } = groundOf(world, view) ?? noGround(view.chosen);
  const axes = groundAxes(world, body, date);
  const plate = placeOnGround(world, of)?.plate;
  const carried = UPRIGHT.map((way) => along(axes, carriedAlong(world, body, way, plate, date)));
  const told = (way: Vector) => carried.map((axis) => toNumber(dot(way, axis))) as unknown as Spot;
  const { middle, high, eye } = pictureOf(world, view);
  const at = add(subtract(middle, middleOf(world, body, date)), scaled(eye[2], high));
  return { at: told(at), toEye: told(eye[2]), right: told(eye[0]), up: told(eye[1]) };
}

/**
 * The line goes down in steps of so many metres at least. High over the ground they are longer, but never by more than a
 * tenth of the way down. No ground here is so steep that the line could step over it.
 */
const STEP = 0.05;
/** It begins so far before the middle, and is followed so far behind it. */
const [BEFORE, BEHIND] = [600, 600];

/**
 * How far before the place that its view tells a picture has its middle, where the line of sight comes to the land so many
 * metres before that place. In a picture more than 32 times as wide as that is far, it stays. At 16 times it is on the land.
 * In between, each time that the width shrinks by the same share counts the same. It begins and ends without a jerk.
 */
export function middleTold(land: number, width: number): number {
  const times = width / Math.abs(land);
  if (land === 0 || times >= 32) return 0;
  if (times <= 16) return land;
  const gone = 5 - Math.log2(times);
  return land * (3 * gone ** 2 - 2 * gone ** 3);
}

/**
 * How far before the middle of the picture the line comes to the land, toward the eye, in metres. All of the land may have
 * risen no more than a part of the way to its own height.
 */
export function landUnder(
  { ground, compass, radius, flat }: Pick<GroundToMeet, 'ground' | 'compass' | 'radius' | 'flat'>,
  line: LineOfSight,
  risen = 1,
): number | undefined {
  const highOver = (nearer: number) => {
    const spot = spotOn(line, nearer);
    return Math.hypot(...spot) - radius - risen * heightOf(ground, flat, offsetOf(compass, spot, radius));
  };
  let [above, below] = [BEFORE, BEFORE];
  for (let high = highOver(below); high > 0; high = highOver(below)) {
    [above, below] = [below, below - Math.max(STEP, high / 10)];
    if (below < -BEHIND) return undefined;
  }
  for (let half = 0; half < 30; half += 1) {
    const middle = (above + below) / 2;
    if (highOver(middle) > 0) above = middle;
    else below = middle;
  }
  return below;
}

/**
 * The same where a picture from further off draws the land by its mean within some reach. This begins at the land of the
 * recipe, and goes along the line as far as the two differ there, until they no longer do.
 */
export function coarseLandUnder(told: GroundToMeet, line: LineOfSight, risen: number, reach: number): number {
  const { ground, compass, radius, flat } = told;
  let nearer = landUnder(told, line, risen) ?? Number.NaN;
  for (let round = 0; round < ROUNDS; round += 1) {
    const spot = spotOn(line, nearer);
    const far = Math.hypot(...spot);
    const over = far - radius - risen * meanOf(ground, flat, offsetOf(compass, spot, radius), reach);
    // So much higher a place on the line lies for each metre toward the eye.
    const up = spot.reduce((sum, axis, nth) => sum + axis * (line.toEye[nth] as number), 0) / far;
    nearer -= over / up;
  }
  return nearer;
}

/** On land that is not steep, each round leaves a small part of the way that was left. */
const ROUNDS = 8;

/** The place on a line of sight that lies so far before the middle of the picture, toward the eye. */
export function spotOn({ at, toEye }: Pick<LineOfSight, 'at' | 'toEye'>, nearer: number): Spot {
  return [at[0] + nearer * toEye[0], at[1] + nearer * toEye[1], at[2] + nearer * toEye[2]];
}

/** Where a line of sight is so high over a ball: the nearer one of the two places, which is the one that the eye meets. */
export function spotAsHigh(line: LineOfSight, radius: number, high: number): Spot {
  const along = line.at.reduce((sum, axis, nth) => sum + axis * (line.toEye[nth] as number), 0);
  const inside = (radius + high) ** 2 - Math.hypot(...line.at) ** 2;
  return spotOn(line, Math.sqrt(along ** 2 + inside) - along);
}

export function metUnder(told: GroundToMeet, line: LineOfSight): UnderMiddle | undefined {
  const { compass, radius, ground, faces, layers } = told;
  const { toEye, right, up } = line;
  const spotAt = (nearer: number): Spot => spotOn(line, nearer);
  const offsetAt = (spot: Spot): Offset => offsetOf(compass, spot, radius);
  const seen = (way: Spot): Spot => {
    const [across, high, toward] = [right, up, toEye].map((axis) => {
      return (way[0] * axis[0] + way[1] * axis[1] + way[2] * axis[2]) / Math.hypot(...way);
    }) as unknown as Spot;
    return [across, high, toward];
  };
  const below = landUnder(told, line);
  if (below === undefined) return undefined;
  const met = firstMet(faces, spotAt(BEFORE), toEye.map((axis) => 0 - axis) as unknown as Spot);
  if (met && BEFORE - met.far > below) {
    const { sort, of, building, corners } = met.face;
    return {
      material: madeOf(ground, sort, of),
      nearer: BEFORE - met.far,
      out: seen(squareTo(corners)),
      sort,
      colour: colourOf(sort, building, of),
    };
  }
  const spot = spotAt(below);
  const deep = layers.map(({ material, covering }) => ({ material, depth: covering.depth(offsetAt(spot)) }));
  const top = deep.find(({ depth }) => depth > 0);
  return {
    material: top?.material,
    nearer: below,
    out: seen(spot),
    sort: top ? 'cover' : 'bare ground',
    edge: Math.min(...deep.map(({ depth }) => Math.abs(depth))),
  };
}

function madeOf({ parts }: Ground, sort: SortOfFace, { material, roof }: Style): string | undefined {
  if (sort === 'wall') return material;
  if (sort === 'deck' || sort === 'slope') return roof.material;
  return parts.find(({ name }) => name === sort)?.material;
}

/** What a building says of its own colours comes first, then what its style says, and then the usual for such a look. */
function colourOf(sort: SortOfFace, building: Building, { walls, colour, roof }: Style): Colour | undefined {
  if (sort === 'wall') {
    const usual = WALLS.find(({ name }) => name === walls) ?? WALLS.find(({ name }) => name === USUAL_WALLS);
    return building.wallColour ?? colour ?? usual?.colour;
  }
  if (sort !== 'deck' && sort !== 'slope') return undefined;
  const most = roof.shape === 'flat' ? USUAL_ROOFING.flat : USUAL_ROOFING.sloping;
  const usual = ROOFINGS.find(({ name }) => name === roof.look) ?? ROOFINGS.find(({ name }) => name === most);
  return building.roofColour ?? roof.colour ?? usual?.colour;
}

/** The same line, so many metres to the right in the picture and so many up. */
export function aside({ at, ...line }: LineOfSight, [right, up]: Offset): LineOfSight {
  const moved = at.map((axis, nth) => {
    return axis + right * (line.right[nth] as number) + up * (line.up[nth] as number);
  });
  return { ...line, at: moved as unknown as Spot };
}

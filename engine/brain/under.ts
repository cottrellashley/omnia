import { directionOf } from '../../contract/directions.ts';
import type { GroundOutside, LayerOutside, OfOneColour, Substance } from '../../contract/outside.ts';
import { NO_PLATE } from '../../contract/places.ts';
import { pairOf } from '../../contract/plane.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import type { Need, RestsOn } from '../plan/plan.ts';
import type { PartOfBuilding, ThrownBack } from '../plan/shapes.ts';
import type { BallSeen } from './globe.ts';
import { type GroundOnBall, type HeightsUnder, heightsUnder } from './land.ts';
import { axesOfPlate } from './layers.ts';
import { nearestIn } from './lives.ts';
import { madeOfAt, substanceOf } from './made-of.ts';
import {
  buildingMet,
  crowdMet,
  liesAt,
  type MetThere,
  pagesNear,
  type StayNear,
  staysNear,
} from './meets.ts';
import type { PlaceOnGround } from './over.ts';
import { lineIn, onLine, outOfBall, type SightLine } from './sight-line.ts';
import type { Asked } from './standing.ts';
import { type Axes, lengthOf, minus, outOf, times, type Vector } from './vectors.ts';
import { risenAt } from './widths.ts';

/*
 * What lies under the middle of a picture, by decision note D-0211.
 *
 * Whoever only zooms goes toward whatever is there: a wall, a roof, a lawn. Here stands what that is and what it is made of,
 * so that the way leads on into it. The chip draws the same out of the same pages, and nobody asks it.
 */

export interface Under {
  /** It is left out while nothing that is held says what lies there, and where nobody says what that is made of. */
  readonly met?: MetUnder;
  readonly restsOn: RestsOn;
  /** What is not held of all that may say it. */
  readonly needs: readonly Need[];
}

/** What the line of sight through the middle of the picture comes to first. */
export interface MetUnder extends Substance {
  /** How far before the middle of the picture it lies, toward the eye, in metres. */
  readonly nearer: number;
  /** The way out of its surface there, as the eye sees it. It is 1 long. */
  readonly out: Vector;
  readonly place: PlaceOnGround;
  /** The colour of the wall or of the roof that it is. Nobody tells that of anything else yet. */
  readonly colour?: ThrownBack;
}

const NOTHING_UNDER: Under = { restsOn: { directory: [], pages: [] }, needs: [] };

/** What may lie under the middle of a picture. */
export interface OverGrounds {
  readonly balls: readonly BallSeen[];
  /** The pieces of ground on them that are seen from close by. */
  readonly grounds: readonly GroundOnBall[];
  /** What the picture asks for of all that stands on its balls. */
  asked(): readonly Asked[];
}

export function underMiddle(known: Known, date: ExactDate, { balls, grounds, asked }: OverGrounds): Under {
  const onGrounds = grounds.flatMap((on) => underOn(known, date, on, asked()) ?? []);
  // Where a piece of ground lies in another one, the smaller one says more of the place.
  const [nearest] = onGrounds
    .filter(({ met }) => met)
    .sort((one, other) => (other.met?.nearer ?? 0) - (one.met?.nearer ?? 0) || one.across - other.across);
  // Only once no piece of ground has anything more to say does the ball under all of them.
  const isLeftToBall = !nearest && onGrounds.every(({ needs }) => needs.length === 0);
  const bare = isLeftToBall ? bareUnder(onGrounds, balls) : undefined;
  const ofBall = bare && underBare(known, date, bare);
  const found = [...onGrounds, ...(ofBall ? [ofBall] : [])];
  const met = nearest?.met ?? ofBall?.met;
  if (found.length === 0) return NOTHING_UNDER;
  return {
    ...(met && { met }),
    restsOn: {
      directory: found.flatMap(({ restsOn }) => restsOn.directory),
      pages: [...new Set(found.flatMap(({ restsOn }) => restsOn.pages))],
    },
    needs: found.flatMap(({ needs }) => needs),
  };
}

/** Where a line of sight comes to a ball, and no piece of ground says what lies there. */
interface Bare {
  readonly ball: BallSeen;
  readonly there: Pick<MetUnder, 'nearer' | 'out' | 'place'>;
}

/**
 * Where that is. It lies on the smallest piece of ground that the line comes to. Where it comes to none, it lies on the
 * nearest ball. There is no such place where something stands in front of which nobody says what it is made of.
 */
function bareUnder(grounds: readonly UnderGround[], balls: readonly BallSeen[]): Bare | undefined {
  if (grounds.length > 0) {
    const [smallest] = [...grounds].sort((one, other) => one.across - other.across);
    return grounds.every(({ bare }) => bare) ? smallest?.bare : undefined;
  }
  const [nearest] = balls
    .flatMap((ball): Bare[] => {
      const line = lineIn({ axes: ball.axes, at: ball.at }, ball.metre);
      const nearer = ball.perspective > 0 ? undefined : outOfBall(line, ball.radius / ball.metre);
      if (nearer === undefined) return [];
      const onBall = onLine(line, nearer);
      const out = outOf(ball.axes, times(1 / lengthOf(onBall), onBall));
      return [{ ball, there: { nearer, out, place: { ground: pairOf(onBall) } } }];
    })
    .sort((one, other) => other.there.nearer - one.there.nearer);
  return nearest;
}

/** What lies there: whatever a map of the ball shows at that place, or else what the ball itself is made of. */
function underBare(known: Known, date: ExactDate, { ball, there }: Bare): Under {
  const asItLies = onLine(lineIn({ axes: ball.axes, at: ball.at }, ball.metre), there.nearer);
  const { of, read, missing } = madeOfAt(known, ball.outside, pairOf(asItLies), date);
  return {
    ...(of && { met: { ...of, ...there } }),
    restsOn: { directory: [], pages: read },
    needs: missing.map((page) => ({ outlines: page })),
  };
}

/** Where the line of sight through the middle of a picture comes to the ground, by the heights that are held of it. */
export interface LandUnder {
  /** How far before the middle of the picture that is, toward the eye, in metres. */
  readonly nearer: number;
  readonly restsOn: RestsOn;
}

/**
 * Finds that place in a picture without depth. Where several pieces of ground lie there, the smallest one says most of it.
 * It gives nothing where none lies there, or where nothing is held of how high it is.
 */
export function landUnder(
  known: Known,
  date: ExactDate,
  grounds: readonly GroundOnBall[],
): LandUnder | undefined {
  const [found] = grounds
    .flatMap((on) => {
      const { across, heights } = on.ground;
      const found = heights && lineToGround(known, date, on);
      return found ? [{ ...found, across }] : [];
    })
    .sort((one, other) => one.across - other.across);
  return found && { nearer: found.nearer, restsOn: found.read.restsOn };
}

/** What a piece of ground says of the middle of a picture. */
interface UnderGround extends Under {
  readonly across: number;
  /** Where the line comes to the ground itself, if nobody says what covers that there. */
  readonly bare?: Bare;
}

/** What lies under the middle on one piece of ground, or nothing where that piece does not lie there. */
function underOn(
  known: Known,
  date: ExactDate,
  on: GroundOnBall,
  asked: readonly Asked[],
): UnderGround | undefined {
  const { ball, ground, outside } = on;
  const found = lineToGround(known, date, on);
  if (!found) return undefined;
  const { axes, line, nearer, plate, read } = found;
  const onGround = onLine(line, nearer);
  const standing = asked.find(({ ball: other, lives }) => other === ball && lives.plate === plate);
  const pages = standing ? pagesNear(standing, line) : [];
  const when = { date, fastest: fastestIn(ball.metre, standing?.shortest ?? 0) };
  const near = pages.flatMap((page) => {
    const held = known.stays(page.page);
    return held && standing
      ? [staysNear(page, held, standing, nearestIn(page.dates, date), line, onGround)]
      : [];
  });
  const first = near
    .flatMap(({ standing }) => standing)
    .flatMap((stay) => metOf(stay, line, ground, when) ?? [])
    .reduce<Found | undefined>((best, met) => (best && best.nearer >= met.nearer ? best : met), undefined);
  const lowest = { nearer, out: times(1 / lengthOf(onGround), onGround) };
  const covers = near.flatMap(({ covers }) => covers);
  const { layers = [] } = outside.maps.find(({ name }) => name === ground.name) ?? {};
  const isInFront = first !== undefined && first.nearer > nearer;
  const met: Found = isInFront ? first : { ...lowest, of: coverOf(covers, onGround, layers, date) };
  const there = {
    nearer: met.nearer,
    out: outOf(axes, met.out),
    place: { ground: pairOf(onLine(line, met.nearer)), plate },
  };
  const isHeld = ({ page }: { readonly page: string }) => known.stays(page) !== undefined;
  return {
    across: ground.across,
    ...(met.of && { met: { ...met.of, ...there, ...(met.colour && { colour: met.colour }) } }),
    ...(!met.of && !isInFront && { bare: { ball, there } }),
    restsOn: {
      directory: [...read.restsOn.directory, ...(standing?.read ?? [])],
      pages: [...read.restsOn.pages, ...pages.filter(isHeld).map(({ page }) => page)],
    },
    needs: [
      ...read.needs,
      ...(standing?.missing ?? []).map((directory) => ({ directory })),
      ...pages.filter((page) => !isHeld(page)).map(({ page, bytes }) => ({ stays: page, bytes })),
    ],
  };
}

/** The line of sight through the middle of a picture, where it comes to a piece of ground. */
interface LineToGround {
  readonly plate: string;
  /** The axes of that plate, along which the line is told. */
  readonly axes: Axes;
  readonly line: SightLine;
  /** How far before the middle of the picture it comes to the ground. */
  readonly nearer: number;
  /** What says how high the ground lies there. */
  readonly read: ReturnType<HeightsUnder['read']>;
}

/** Follows that line. It gives nothing where the middle of the picture shows none of that ground. */
function lineToGround(known: Known, date: ExactDate, on: GroundOnBall): LineToGround | undefined {
  const { ball } = on;
  // Where the picture still has depth, or the ground still rises, nobody is close enough to come to anything.
  if (ball.perspective > 0 || risenAt(ball.wide / ball.metre) < 1) return undefined;
  const plate = on.place.plate ?? NO_PLATE;
  const axes = axesOfPlate(plate, ball.outside, ball.axes, date);
  const line = lineIn({ axes, at: ball.at }, ball.metre);
  const radius = ball.radius / ball.metre;
  const heights = heightsUnder(known, on, date);
  const nearer = toTheGround(line, radius, on, heights.over);
  if (nearer === undefined || !isOnIt(onLine(line, nearer), radius, on)) return undefined;
  return { plate, axes, line, nearer, read: heights.read() };
}

/** What the line meets, and what that is made of as far as anybody says so. */
interface Found extends MetThere {
  readonly of?: Substance | undefined;
  readonly colour?: ThrownBack;
}

function metOf(
  { held, row, foot, axes }: StayNear,
  line: SightLine,
  ground: GroundOutside,
  when: { readonly date: ExactDate; readonly fastest: number },
): Found | undefined {
  const shape = held.shapeOf(row);
  if (!shape || 'cover' in shape) return undefined;
  const met =
    'crowd' in shape
      ? crowdMet(shape.crowd, { foot, axes }, line, when)
      : buildingMet(shape.building, { foot, axes }, line);
  if (!met) return undefined;
  const { part, ...there } = met;
  return { ...there, of: madeOf(part, ground), ...('colour' in part && { colour: part.colour }) };
}

/**
 * How fast somebody may go to be met, in metres a second. In the shortest time for which anything still shows they cross no
 * more than a small share of the picture. Else whoever goes in on a street would come to everybody in turn who passes there.
 * While the clock stands still, so does everybody.
 */
function fastestIn(metre: number, shortest: number): number {
  const { crossesAtMostOneIn } = limits.pictures.underMiddle;
  return shortest === 0 ? Number.POSITIVE_INFINITY : 1 / (crossesAtMostOneIn * metre * shortest);
}

/** What a part is made of, by what its ground says of its look and its colour, or else of all that look like it. */
function madeOf(part: PartOfBuilding, { built }: GroundOutside): Substance | undefined {
  if (!built) return undefined;
  if ('part' in part) return built.parts[part.part];
  const [isLikeIt, most] =
    'walls' in part
      ? [(one: OfOneColour) => 'walls' in one && one.walls === part.walls, built.walls[part.walls]]
      : [(one: OfOneColour) => 'roof' in one && one.roof === part.roof, built.roofs[part.roof]];
  const own = built.byColour?.find((one) => one.dye === part.dye && isLikeIt(one));
  return own ? { material: own.material, ...(own.state !== undefined && { state: own.state }) } : most;
}

/** What the highest piece of the cover at a place is made of. */
function coverOf(
  covers: readonly StayNear[],
  onGround: Vector,
  layers: readonly LayerOutside[],
  date: ExactDate,
): Substance | undefined {
  const pieces = covers.flatMap((stay) => {
    const shape = stay.held.shapeOf(stay.row);
    return shape && 'cover' in shape ? [{ stay, cover: shape.cover }] : [];
  });
  const [top] = pieces
    .sort((one, other) => other.cover.layer - one.cover.layer)
    .filter(({ stay, cover }) => liesAt(cover, stay, onGround));
  const layer = top && layers[top.cover.layer];
  return layer?.material === undefined ? undefined : substanceOf(layer, date);
}

/** How many steps the line is followed in at most, from over the highest ground down to where it comes to it. */
const STEPS = 48;
/** How often the last of them is halved. What is left is less than any sample is large. */
const HALVED = 24;

/** How far before the middle of the picture the line comes to the ground, or nothing where it never does. */
function toTheGround(
  line: SightLine,
  radius: number,
  { ground }: GroundOnBall,
  over: (place: Vector) => number | undefined,
): number | undefined {
  if (!ground.heights) return outOfBall(line, radius);
  const { lowest, highest } = ground.heights;
  const [from, to] = [outOfBall(line, radius + highest), outOfBall(line, radius + lowest)];
  if (from === undefined || to === undefined) return undefined;
  /** How high the line is over the ground. Where nothing is held yet, the ground is drawn as the ball itself. */
  const high = (nearer: number) => {
    const place = onLine(line, nearer);
    return lengthOf(place) - radius - (over(place) ?? 0);
  };
  const step = (from - to) / STEPS;
  let above = from;
  let below = to;
  for (let at = 1; at < STEPS; at += 1) {
    const here = from - at * step;
    if (high(here) <= 0) {
      below = here;
      break;
    }
    above = here;
  }
  for (let time = 0; time < HALVED; time += 1) {
    const middle = (above + below) / 2;
    if (high(middle) > 0) above = middle;
    else below = middle;
  }
  return below;
}

/** Whether a place lies on a piece of ground, which is round. */
function isOnIt(place: Vector, radius: number, { ground, place: { ground: middle } }: GroundOnBall): boolean {
  const way = times(1 / lengthOf(place), place);
  return lengthOf(minus(way, directionOf(middle))) * radius <= ground.across / 2;
}

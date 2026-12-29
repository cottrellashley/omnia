import { coverOfLayer } from '../../contract/made.ts';
import type { Id } from '../../contract/names.ts';
import type { GroundOutside, LayerOutside, OfOneColour, Substance } from '../../contract/outside.ts';
import { NO_PLATE } from '../../contract/places.ts';
import { pairOf } from '../../contract/plane.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import type { Need, RestsOn, YearSeen } from '../plan/plan.ts';
import type { PartName, PartOfBuilding, ThrownBack, WhenMet } from '../plan/shapes.ts';
import { type GroundOnBall, heightsUnder } from './land.ts';
import { axesOfPlate } from './layers.ts';
import { nearestIn } from './lives.ts';
import {
  buildingMet,
  crowdMet,
  liesAt,
  type MetThere,
  pagesNear,
  type StayNear,
  staysNear,
} from './meets.ts';
import { isOnIt, toTheGround } from './on-land.ts';
import type { PlaceOnGround } from './over.ts';
import { lineIn, onLine, type SightLine } from './sight-line.ts';
import type { Asked } from './standing.ts';
import { lengthOf, outOf, times, type Vector } from './vectors.ts';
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

/** `asked` is what the picture asks for of all that stands on its balls. */
export function underMiddle(
  known: Known,
  date: ExactDate,
  grounds: readonly GroundOnBall[],
  asked: () => readonly Asked[],
  yearOn: (ball: Id) => YearSeen | undefined,
): Under {
  const found = grounds.flatMap((on) => underOn(known, date, on, asked(), yearOn) ?? []);
  // Where a piece of ground lies in another one, the smaller one says more of the place.
  const [nearest] = found
    .filter(({ met }) => met)
    .sort((one, other) => (other.met?.nearer ?? 0) - (one.met?.nearer ?? 0) || one.across - other.across);
  if (found.length === 0) return NOTHING_UNDER;
  return {
    ...(nearest?.met && { met: nearest.met }),
    restsOn: {
      directory: found.flatMap(({ restsOn }) => restsOn.directory),
      pages: [...new Set(found.flatMap(({ restsOn }) => restsOn.pages))],
    },
    needs: found.flatMap(({ needs }) => needs),
  };
}

/** What lies under the middle on one piece of ground, or nothing where that piece does not lie there. */
function underOn(
  known: Known,
  date: ExactDate,
  on: GroundOnBall,
  asked: readonly Asked[],
  yearOn: (ball: Id) => YearSeen | undefined,
): (Under & { readonly across: number }) | undefined {
  const { ball, ground, outside } = on;
  // Where the picture still has depth, or the ground still rises, nobody is close enough to come to anything.
  if (ball.perspective > 0 || risenAt(ball.wide / ball.metre) < 1) return undefined;
  const plate = on.place.plate ?? NO_PLATE;
  const axes = axesOfPlate(plate, ball.outside, ball.axes, date);
  const line = lineIn({ axes, at: ball.at }, ball.metre);
  const radius = ball.radius / ball.metre;
  const heights = heightsUnder(known, on, date);
  const nearer = toTheGround(line, radius, ground, heights.over, on.there);
  const read = heights.read();
  if (nearer === undefined || !isOnIt(onLine(line, nearer), radius, on)) return undefined;
  const onGround = onLine(line, nearer);
  const standing = asked.find(({ ball: other, lives }) => other === ball && lives.plate === plate);
  const pages = standing ? pagesNear(standing, line) : [];
  const fastest = fastestIn(ball.metre, standing?.shortest ?? 0);
  const when = { date, fastest, year: yearOn(ball.outside.id) };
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
  const layerOf = (number: number) => layers[on.made ? coverOfLayer(number) : number];
  const met: Found =
    first && first.nearer > nearer ? first : { ...lowest, of: coverOf(covers, onGround, layerOf, date) };
  const isHeld = ({ page }: { readonly page: string }) => known.stays(page) !== undefined;
  return {
    across: ground.across,
    ...(met.of && {
      met: {
        ...met.of,
        nearer: met.nearer,
        out: outOf(axes, met.out),
        place: { ground: pairOf(onLine(line, met.nearer)), plate },
        ...(met.colour && { colour: met.colour }),
      },
    }),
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

/** What the line meets, and what that is made of as far as anybody says so. */
interface Found extends MetThere {
  readonly of?: Substance | undefined;
  readonly colour?: ThrownBack;
}

function metOf(
  { held, row, foot, axes }: StayNear,
  line: SightLine,
  ground: GroundOutside,
  when: Omit<WhenMet, 'radius'>,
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

/** What a part counts as where its ground says nothing of it by name. A needle and a blade of grass are leaves as well. */
const COUNTS_AS: Partial<Record<PartName, PartName>> = {
  needle: 'leaf',
  frond: 'leaf',
  blade: 'leaf',
  moss: 'leaf',
};

/** What a part is made of, by what its ground says of its look and its colour, or else of all that look like it. */
function madeOf(part: PartOfBuilding, { built }: GroundOutside): Substance | undefined {
  if (!built) return undefined;
  if ('part' in part) return built.parts[part.part] ?? built.parts[COUNTS_AS[part.part] ?? part.part];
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
  layerOf: (number: number) => LayerOutside | undefined,
  date: ExactDate,
): Substance | undefined {
  const pieces = covers.flatMap((stay) => {
    const shape = stay.held.shapeOf(stay.row);
    return shape && 'cover' in shape ? [{ stay, cover: shape.cover }] : [];
  });
  const [top] = pieces
    .sort((one, other) => other.cover.layer - one.cover.layer)
    .filter(({ stay, cover }) => liesAt(cover, stay, onGround));
  const { material, states = [] } = (top && layerOf(top.cover.layer)) ?? {};
  if (material === undefined) return undefined;
  const state = states.findLast(({ from }) => !from || compareDates(from, date) <= 0)?.state;
  return { material, ...(state !== undefined && { state }) };
}

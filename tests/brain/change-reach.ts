import { compassAt, pairOf, wayTo } from '../../contract/plane.ts';
import type { Observation, Survey } from '../../contract/surveys.ts';
import { calendarOf } from '../../contract/time/calendar.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import type { View } from '../../contract/view.ts';
import { activeAt, indexIntervals } from '../../engine/act/intervals.ts';
import { type Patch, quarters, siteIn, wholePlot } from '../../engine/act/sites.ts';
import { compileSurvey, type SurveyAnswer, type SurveyPage, surveyAt } from '../../engine/act/surveys.ts';
import { spotOn } from '../../engine/brain/places.ts';
import { standOf } from '../../engine/brain/stand.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { blockOf, knownIn, made } from './known.ts';
import { WINDOW } from './views.ts';

/** The old bridge and plate in the first tiny world. Invented bank counts, bend, closure
 * and jurisdiction exercise a View on its real camera. They make no claim about Earth. */
export const world = tinyWorld('one');
export const known = knownIn(blockOf(world));
const town = world.parts.find((part) => part.kind === 'ground');
if (town?.kind !== 'ground') throw new Error('The reach needs a town.');
export const bridge = made(town.bridges[0]);
const deck = made(bridge.along[2]);
const calendar = made(calendarOf(world.release.calendar).value);
export const year = (y: number) => made(calendar.read(String(y)).value).from;
const address = made(world.things.find((thing) => thing.id === town.of)).place;
if (!address || !('ground' in address)) throw new Error('The town must lie on a globe.');
const plate = made(address.plate);
const radius = made(standOf(known, world.release.firstView)?.ground).ball.radius;
const centre = pairOf(wayTo(compassAt(address.ground), deck.at, radius));
export const pinned: View = {
  ...world.release.firstView,
  angles: { stars: [30, 20], ground: centre, height: deck.height },
  width: 70,
  layers: ['borders'],
  pin: { follows: 'place', rides: plate },
};
const compass = compassAt(centre);
const source = 'block:one/made-up';

const survey = (plot: string, readings: readonly [number, number][]): Survey => {
  const count = plot !== 'reach';
  return {
    release: pinned.release,
    revision: 'original',
    coverage: { from: year(1800), to: year(2021) },
    field: {
      subject: count ? 'block:one/trees' : 'block:one/water',
      property: count ? 'standing' : 'bend',
      unit: count ? 'sites' : 'm',
      frame: plate,
      footprint: plot,
    },
    linear: { name: 'linear between surveys', version: 1, from: [source] },
    observations: readings.map(
      ([y, value]): Observation => ({
        id: `block:one/${plot}/${y}`,
        value,
        evidence: { source, sure: 'made up' },
        when: { date: year(y), doubt: { days: 0, nanoseconds: 0 } },
      }),
    ),
  };
};
export const west = survey('west', [
  [1800, 96],
  [1960, 160],
  [2020, 112],
]);
const extra = survey('west', [[1900, 0]]);
export const corrected = {
  ...west,
  revision: 'one extra survey',
  observations: [...west.observations, ...extra.observations],
};
const east = survey('east', [
  [1800, 48],
  [1960, 144],
  [2020, 176],
]);
const eastPage = compileSurvey(east);
const bend = survey('reach', [
  [1800, 12],
  [1900, 25],
  [2020, 8],
]);
const channel = compileSurvey(bend);

export const control = indexIntervals([
  { from: year(1800).day, until: year(1891).day, value: 'A' },
  { from: year(1891).day, until: year(1893).day, value: 'B' },
  { from: year(1893).day, until: year(2021).day, value: 'A' },
]);
// The bridge closes a year after the change of control. The two facts are independent.
export const closure = indexIntervals([{ from: year(1892).day, until: year(1894).day, value: 'closed' }]);

interface Woodland {
  readonly state: SurveyAnswer['state'];
  readonly count?: number;
  readonly patches?: readonly Patch[];
  readonly sites?: readonly NonNullable<ReturnType<typeof siteIn>>[];
}

function woodland(request: Survey, page: SurveyPage | undefined, date: ExactDate, width: number): Woodland {
  const answer = surveyAt(request, page, date);
  if (!('value' in answer)) return { state: answer.state };
  const count = Math.round(answer.value);
  const summary = { state: answer.state, count };
  if (width >= 40_000) return summary;
  const { frame, footprint: plot } = request.field;
  const root = wholePlot({ plot, frame, family: 'woodland', seed: plot === 'west' ? 103 : 925 }, count);
  const patches = quarters(root).flatMap(quarters);
  if (width >= 5000) return { ...summary, patches };
  const sites = patches.flatMap((p) => Array.from({ length: p.count }, (_, i) => made(siteIn(p, i))));
  return { ...summary, patches, sites };
}

/** A two-tile reference curve. Each half has a separate mesh. Both own the same surveyed endpoint.
 * Project into the exact plate frame of this visit including its current tilt and height.
 */
export function reach(view: View, request: Survey, page?: SurveyPage) {
  const { date, width } = view;
  const stand = made(standOf(known, view));
  const ground = made(stand.ground);
  const change = surveyAt(bend, channel, date);
  if (!('value' in change)) throw new Error('Outside the survey.');
  function project(x: number, y: number) {
    const place = {
      ground: pairOf(wayTo(compass, [x, y], ground.ball.radius)),
      plate,
      height: deck.height,
    };
    const [east, north, toward] = spotOn(ground, place, date).at;
    const scale = WINDOW.down / (stand.width - stand.perspective * toward);
    return { x: east * scale, y: north * scale };
  }
  const a = change.value;
  const curve = (side: number, s: number) => project(4 * a * s * (1 - s), side * 120 * s);
  // A bridge belongs to the ground. The link names its place on the plate, even before the deck is built.
  const selected =
    view.chosen === pinned.chosen &&
    view.pin.follows === 'place' &&
    view.pin.rides === plate &&
    view.angles.ground?.[0] === centre[0] &&
    view.angles.ground[1] === centre[1]
      ? bridge.name
      : undefined;
  const present = !bridge.life || isThere(date, bridge.life);
  const closed = activeAt(closure, date.day).length > 0;
  return {
    date,
    pin: view.pin,
    selected,
    present,
    open: present && !closed,
    holder: activeAt(control, date.day)[0],
    tilt: stand.tilt,
    west: woodland(request, page, date, width),
    east: woodland(east, eastPage, date, width),
    curve,
    anchor: project(0, 0),
    amplitude: a,
    survey: change.state,
  };
}

import type { Id } from '../../contract/names.ts';
import type { PageAddress, PageName } from '../../contract/pages.ts';
import { inSeconds } from '../../contract/time/dates.ts';
import type { View, Window } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import type { Ball, Centre, Chosen, Crossing, Eye, Need, OrbitSeen, Plan, ThingSeen } from '../plan/plan.ts';
import { catalogueAhead, catalogueRead } from './catalogues.ts';
import { pagesOf } from './cuts.ts';
import { atItsDate, lampsOn } from './dated.ts';
import { ejectaIn } from './ejecta.ts';
import { paceOf } from './flow.ts';
import { type BallSeen, type GlobesRead, globesRead } from './globe.ts';
import { type GroundOnBall, landsRead } from './land.ts';
import { lightIn } from './light.ts';
import { staysRead } from './lives.ts';
import type { LooksAsked } from './looks.ts';
import { fromMiddle } from './perspective.ts';
import { ringsIn } from './rings.ts';
import { goneInto, type Here, middleOfSubject, type PageInside } from './round.ts';
import { type Scene, sceneOf } from './scene.ts';
import { halvesOf, inShares } from './shares.ts';
import { withClearRings } from './signs.ts';
import { NO_SPACE, spaceIn } from './space.ts';
import type { Stand } from './stand.ts';
import { orbitsSeen, thingsSeen } from './things.ts';
import { bodyUnder, lastOf, wayTo } from './tree.ts';
import type { Along } from './ways.ts';
import { leftSince } from './widths.ts';
import { type MatterRead, matterRead } from './within.ts';

/** What a picture has to be known by before anybody can say which tiles it shows. A plan says far more. */
export interface Outlook {
  readonly balls: readonly BallSeen[];
  readonly grounds: readonly GroundOnBall[];
  /** The pages that say what is there, as far as they are not held. */
  readonly needs: readonly Need[];
  /** Pages with coarse looks, with climates, and with the lights of a catalogue, that are good to have besides, held or not. */
  readonly besides: readonly Need[];
}

export function outlookOf(known: Known, view: View, window: Window): Outlook {
  const scene = sceneOf(known, view, window);
  const { balls = [], grounds = [], made, looks: { now, besides } = NO_LOOKS, climates = [] } = scene ?? {};
  const needs = needsOfThings(pagesOfThings(known, view), scene);
  const matter = scene ? matterRead(known, view, window, { ...scene, lamps: () => [] }) : NO_MATTER;
  const listed = scene ? catalogueAhead(scene.here, scene.stand, view.date) : [];
  return {
    balls,
    grounds,
    needs: [...needs, ...needsOfLooks(known, now), ...(made?.needs ?? []), ...matter.needs],
    besides: [
      ...climates.map((climate) => ({ climate })),
      ...[...new Set(besides)].map((page) => ({ looks: page })),
      ...listed,
      ...matter.besides,
    ],
  };
}

const NO_LOOKS: LooksAsked = { now: [], besides: [] };
const NO_MATTER: Pick<MatterRead, 'needs' | 'besides'> = { needs: [], besides: [] };

/** Of some pages with coarse looks, those that are not held. */
function needsOfLooks(known: Known, pages: readonly PageName[]): readonly Need[] {
  return [...new Set(pages)].flatMap((page) => (known.looks(page) ? [] : [{ looks: page }]));
}

/** The pages that say what is there and are not held, first things first. */
function needsOfThings({ missing }: PagesOfThings, scene: Scene | undefined): readonly Need[] {
  const { ways = [], places = [], pages = [], closest = [] } = scene ?? {};
  return [
    ...missing.map((directory) => ({ directory })),
    ...[...ways, ...places].flatMap((along, at) => needsOn(along, pages, closest[at])),
  ];
}

/**
 * Says what the chip is to draw for a view in a window, from what is held of the block. It asks nobody, waits for
 * nothing and remembers nothing, so the same view with the same pages gives the same plan.
 */
export function planOf(known: Known, view: View, window: Window): Plan {
  const scene = sceneOf(known, view, window);
  if (!scene) return planOfNothing(known, view, window);
  const { stand, here, lights, pages, closest, balls, grounds, made, looks, climates } = scene;
  const { width } = stand;
  const lamps = () => lightIn(here, width, () => false).lamps;
  const matter = matterRead(known, view, window, { ...scene, lamps });
  // Where a sample stands alone nothing of all else is seen, and nothing of it is asked for.
  if (matter.shown && !matter.shown.samples.cut) return planWithin(known, view, window, scene, matter);
  const halves = halvesOf(window);
  const read = globesRead(known, view, window, balls);
  const land = landsRead(known, view, window, grounds);
  const standing = staysRead(known, view.date, scene.standing());
  // Which pages of a made ground a picture shows is known once all of it has been asked for.
  const shown = new Map(grounds.flatMap(({ made }) => [...(made?.shown ?? [])]));
  const pace = inSeconds(paceOf(known, view));
  const allSeen = signsBeside(matter, thingsSeen(known, here, stand, view, halves, read));
  const extent = { width: 1, perspective: stand.perspective };
  const things = withClearRings(allSeen, extent, view, (thing) => known.outside(thing)?.parent);
  const rings = ringsIn(here, stand, view.date, halves);
  const ejecta = ejectaIn(here, stand, view.date, halves);
  const drawnAsBall = new Set(things.flatMap(({ thing, ball }) => (ball ? [thing] : [])));
  const asked = pagesOfThings(known, view);
  const light = lightIn(here, width, (thing) => drawnAsBall.has(thing));
  const named = new Map(here.map((one) => [one.outside.id, one]));
  const space = spaceIn({ things: here, lights }, light.lamps, stand, view.date, window);
  const listed = catalogueRead(known, here, stand, view.date, space);
  return {
    release: view.release,
    window,
    date: view.date,
    pace,
    width,
    chosen: chosenIn(stand, view),
    eye: eyeOf(stand),
    centre: centreOf(closest, here, stand, read),
    crossings: crossingsAmong(here),
    things,
    orbits: orbitsBeside(matter, orbitsSeen(here, stand, view, halves)),
    ...light,
    ...(rings.length > 0 && { rings }),
    ...(ejecta.length > 0 && { ejecta }),
    ...space,
    ...(listed.catalogue && { catalogue: listed.catalogue }),
    globes: [...read.globes.values()].map(({ globe }) => {
      const dated = atItsDate(globe, light.lamps, named, stand);
      const surveyAxes = made.carriers.get(globe.of);
      const withAxes = surveyAxes ? { ...dated, surveyAxes } : dated;
      const settlements = made.settlements.get(globe.of);
      const countryside = made.countryside.get(globe.of);
      if (!dated.picture || !(settlements || countryside)) return withAxes;
      return { ...withAxes, ...(settlements && { settlements }), ...(countryside && { countryside }) };
    }),
    lands: land.lands,
    stays: standing.stays.map((stays) => {
      const [year, lit] = [scene.yearOn(stays.of), lampsOn(named.get(stays.of), view.date)];
      return { ...stays, ...(year && { year }), ...(lit < 1 && { lit }) };
    }),
    ...(matter.shown && { samples: matter.shown.samples }),
    restsOn: {
      directory: [
        ...asked.held,
        ...scene.toldBy.directory,
        ...read.restsOn.directory,
        ...made.restsOn.directory,
        ...land.restsOn.directory,
        ...standing.restsOn.directory,
        ...matter.restsOn.directory,
      ],
      pages: [
        ...new Set([
          ...asked.outsides,
          ...scene.toldBy.pages,
          ...pages.filter(({ isHeld }) => isHeld).map(({ page }) => page),
          ...things.flatMap(({ ball }) => (ball ? pagesOfBall(ball) : [])),
          ...read.restsOn.pages,
          ...made.restsOn.pages,
          ...land.restsOn.pages,
          ...standing.restsOn.pages,
          ...listed.pages,
          ...matter.restsOn.pages,
        ]),
      ],
      ...(shown.size > 0 && { made: shown }),
    },
    needs: [
      ...needsOfThings(asked, scene),
      ...needsOfLooks(known, looks.now),
      ...climates.flatMap((climate) => (known.climate(climate) ? [] : [{ climate }])),
      ...read.needs,
      ...made.needs,
      ...land.needs,
      ...standing.needs,
      ...listed.needs,
      ...matter.needs,
    ],
    ...(([read, standing, listed].some(({ isComingOut }) => isComingOut) || things.some(isClimateComing)) && {
      isComingOut: true,
    }),
  };
}

/** Whether the land of a ball is still on its way into the colours of its climate, because that came late. */
function isClimateComing({ ball }: ThingSeen): boolean {
  return ball?.climate !== undefined && ball.climate.come < 1;
}

/** How much is left of all else beside a sample that is laid over it. */
function leftBeside({ shown }: MatterRead): number {
  return shown ? (shown.samples.cut?.rest ?? 0) : 1;
}

/**
 * The signs of things beside a sample, which are drawn over everything there is. They go into the dark with what they
 * stand for. The thing that leads down has lost its own as soon as the sample shows, because it lies right there.
 */
function signsBeside(matter: MatterRead, things: readonly ThingSeen[]): readonly ThingSeen[] {
  const { shown } = matter;
  if (!shown) return things;
  const left = leftBeside(matter);
  const own = Math.min(left, 1 - (shown.samples.cut?.shows ?? 1));
  return things
    .map((seen) => ({ ...seen, sign: seen.sign * (seen.thing === shown.thing ? own : left) }))
    .filter(({ drawn, sign }) => drawn !== 'mark' || sign > 0);
}

/** The same of the lines on which things go round. */
function orbitsBeside(matter: MatterRead, orbits: readonly OrbitSeen[]): readonly OrbitSeen[] {
  const left = leftBeside(matter);
  if (left === 1) return orbits;
  return left === 0 ? [] : orbits.map((orbit) => ({ ...orbit, strength: orbit.strength * left }));
}

/** The plan once a sample stands alone. It hides everything else that is there, however much that is. */
function planWithin(
  known: Known,
  view: View,
  window: Window,
  { stand, pages, toldBy }: Scene,
  { shown, restsOn, needs }: MatterRead,
): Plan {
  const asked = pagesOfThings(known, view);
  const { release, date } = view;
  const held = pages.filter(({ isHeld }) => isHeld).map(({ page }) => page);
  return {
    release,
    window,
    date,
    pace: inSeconds(paceOf(known, view)),
    width: stand.width,
    chosen: chosenIn(stand, view),
    eye: eyeOf(stand),
    ...(shown && { centre: { thing: shown.thing, stage: 'specimen' }, samples: shown.samples }),
    crossings: [],
    things: [],
    orbits: [],
    lamps: [],
    shadows: [],
    globes: [],
    ...NO_SPACE,
    lands: [],
    stays: [],
    restsOn: {
      directory: [...asked.held, ...toldBy.directory, ...restsOn.directory],
      pages: [...new Set([...asked.outsides, ...held, ...toldBy.pages, ...restsOn.pages])],
    },
    needs: [...asked.missing.map((directory) => ({ directory })), ...needs],
  };
}

/** The pages that the coarse looks of a ball are read from, its coarse picture and its climate. */
function pagesOfBall({ layers, coarse, climate }: Ball): readonly PageName[] {
  const ofLooks = layers.flatMap(({ faces }) => faces.flatMap((shown) => [...pagesOf(shown)]));
  return [...ofLooks, ...(coarse ? [coarse.page] : []), ...(climate ? [climate.page] : [])];
}

/** The plan while it is not known where the chosen thing is, or where the release holds no such thing. */
function planOfNothing(known: Known, view: View, window: Window): Plan {
  const { release, date, width, chosen } = view;
  const isNone = known.thing(chosen) === 'none';
  const asked = pagesOfThings(known, view);
  return {
    release,
    window,
    date,
    pace: 0,
    width,
    chosen: { thing: chosen, state: isNone ? 'not in the release' : 'not known yet' },
    crossings: [],
    things: [],
    orbits: [],
    lamps: [],
    shadows: [],
    globes: [],
    ...NO_SPACE,
    lands: [],
    stays: [],
    restsOn: { directory: asked.held, pages: asked.outsides },
    needs: needsOfThings(asked, undefined),
  };
}

/** The pages that say where the chosen thing lies, and where what a click has kept does. */
interface PagesOfThings {
  readonly held: readonly PageAddress[];
  /** While the page of a thing itself is missing: the pages with outsides that its way is read from. */
  readonly outsides: readonly PageName[];
  readonly missing: readonly PageAddress[];
}

function pagesOfThings(known: Known, { chosen, kept, width }: View): PagesOfThings {
  // Where the release holds no such thing, no page can say where it is.
  if (known.thing(chosen) === 'none') return { held: [], outsides: [], missing: [] };
  const isKept = kept !== undefined && kept.thing !== chosen && leftSince(kept.since, width) > 0;
  const things = isKept ? [chosen, kept.thing] : [chosen];
  const [held, missing] = ['object', 'undefined'].map((sort) => {
    return things.filter((id) => typeof known.thing(id) === sort);
  }) as [Id[], Id[]];
  // The way to a thing can be known before its own page is here, from the pages of others.
  const others = missing
    .flatMap((id) => wayTo(known, id) ?? [])
    .flatMap(({ id }) => known.outsideFrom(id) ?? []);
  const directory = [
    ...held.map((id) => pageOfThing(known, id)),
    ...others.flatMap((page) => ('directory' in page ? [page.directory] : [])),
  ];
  return {
    // Two ways can be read from one page.
    held: directory.filter(({ of }, at) => directory.findIndex((page) => page.of === of) === at),
    outsides: [...new Set(others.flatMap((page) => ('outsides' in page ? [page.outsides] : [])))],
    missing: missing.map((id) => pageOfThing(known, id)),
  };
}

/** Where the directory speaks of a thing. The root of the release speaks of the thing of the first view. */
function pageOfThing({ release: { name: release, firstView } }: Known, of: Id): PageAddress {
  return of === firstView.chosen ? { release, holds: 'root' } : { release, holds: 'thing', of };
}

function chosenIn(stand: Stand, { chosen, date }: View): Chosen {
  const { state, way } = stand.subject;
  const at = middleOfSubject(stand, date);
  return { thing: chosen, state, about: lastOf(way).id, ...(at && { at: inShares(at, stand.width) }) };
}

function eyeOf({ frame, ground, from: [longitude, latitude], turned, tilt, perspective }: Stand): Eye {
  return {
    frame,
    ...(frame === 'ground' && ground && { ground: ground.body.id }),
    from: [longitude + 0, latitude + 0],
    turned: turned + 0,
    tilt,
    perspective,
  };
}

/**
 * What draws the middle of the picture: of the things on the two ways that the view is close to, the one nearer to it. Of
 * something on a ground it is the body that has the ground, because the light and the ink of the picture go by that.
 */
function centreOf(
  closest: readonly (Here | undefined)[],
  here: readonly Here[],
  picture: Stand,
  { globes }: GlobesRead,
): Centre {
  const { subject } = picture;
  const [centre] = closest
    .flatMap((thing) => thing ?? [])
    .sort((a, b) => fromMiddle(picture, a.at) - fromMiddle(picture, b.at));
  const { id } = centre?.outside ?? subject.way[0] ?? lastOf(subject.way);
  const thing = (centre && bodyUnderIt(centre)) ?? id;
  if (globes.has(thing)) return { thing, stage: 'surface' };
  const hasBalls = here.some(({ outside, ball }) => {
    return ball && (outside.id === thing || outside.parent === thing);
  });
  return { thing, stage: hasBalls ? 'system' : 'deep space' };
}

/** The body on whose ground something lies that is no ball, as a town does. That one draws the middle of the picture. */
function bodyUnderIt({ outside, ball, along }: Here): Id | undefined {
  if (ball || !along) return undefined;
  const { way } = along.stand.subject;
  return bodyUnder(way.slice(0, way.indexOf(outside) + 1))?.id;
}

function crossingsAmong(things: readonly Here[]): readonly Crossing[] {
  return things.flatMap((here): Crossing[] => {
    const gone = goneInto(here);
    return gone > 0 && gone < 1 ? [{ into: here.outside.id, gone }] : [];
  });
}

/**
 * The pages with outsides on a way that are not held. The one that the closest thing lies in comes first, because it
 * holds the first picture of a thing just chosen. Then come those further in, and then those further out.
 */
function needsOn(along: Along, pages: readonly PageInside[], closest: Here | undefined): readonly Need[] {
  const own = pages.filter((page) => page.along === along);
  const depth = along.stand.subject.way.findIndex(({ id }) => id === closest?.outside.id);
  const [inward, outward] = [
    own.filter((page) => page.depth >= depth - 1),
    own.filter((page) => page.depth < depth - 1),
  ];
  return [...inward, ...outward.reverse()]
    .filter(({ isHeld }) => !isHeld)
    .map(({ page }) => ({ outsides: page }));
}

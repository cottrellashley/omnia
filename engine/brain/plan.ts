import type { Id } from '../../contract/names.ts';
import type { PageAddress, PageName } from '../../contract/pages.ts';
import type { View, Window } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import type { Centre, Chosen, Crossing, Eye, Need, Plan } from '../plan/plan.ts';
import { type GlobesRead, globesRead } from './globe.ts';
import { lightIn } from './light.ts';
import { goneInto, type Here, middleOfSubject, type PageInside, roundOf } from './round.ts';
import { fromMiddle, halvesOf, inShares } from './shares.ts';
import { type Stand, standOf } from './stand.ts';
import { ballsCloseBy, orbitsSeen, thingsSeen } from './things.ts';
import { lastOf, wayTo } from './tree.ts';
import { type Along, waysThrough } from './ways.ts';
import { GROUND_JOIN, leftSince, sizeOf } from './widths.ts';

/**
 * Says what the chip is to draw for a view in a window, from what is held of the block. It asks nobody, waits for
 * nothing and remembers nothing, so the same view with the same pages gives the same plan.
 */
export function planOf(known: Known, view: View, window: Window): Plan {
  const stand = standOf(known, view);
  if (!stand) return planOfNothing(known, view, window);
  const { width, date } = view;
  const ways = waysThrough(known, view, stand);
  const { things: here, pages } = roundOf(known, ways, view);
  const halves = halvesOf(window);
  const read = globesRead(known, view, window, ballsCloseBy(here, stand, view, halves));
  const things = thingsSeen(here, stand, view, halves, read);
  const drawnAsBall = new Set(things.flatMap(({ thing, ball }) => (ball ? [thing] : [])));
  const closest = ways.map((along) => closestOn(along, here, width));
  const asked = pagesOfThings(known, view);
  return {
    release: view.release,
    window,
    date,
    width,
    chosen: chosenIn(stand, view),
    eye: eyeOf(stand),
    centre: centreOf(closest, here, stand, read),
    crossings: crossingsAmong(here, width),
    things,
    orbits: orbitsSeen(here, stand, view, halves),
    ...lightIn(here, width, (thing) => drawnAsBall.has(thing)),
    globes: [...read.globes.values()].map(({ globe }) => globe),
    restsOn: {
      directory: [...asked.held, ...read.restsOn.directory],
      pages: [
        ...new Set([
          ...asked.outsides,
          ...pages.filter(({ isHeld }) => isHeld).map(({ page }) => page),
          ...read.restsOn.pages,
        ]),
      ],
    },
    needs: [
      ...asked.missing.map((directory) => ({ directory })),
      ...ways.flatMap((along, at) => needsOn(along, pages, closest[at])),
      ...read.needs,
    ],
  };
}

/** The plan while it is not known where the chosen thing is, or where the release holds no such thing. */
function planOfNothing(known: Known, view: View, window: Window): Plan {
  const { release, date, width, chosen } = view;
  const isNone = known.thing(chosen) === 'none';
  const { held, outsides, missing } = pagesOfThings(known, view);
  return {
    release,
    window,
    date,
    width,
    chosen: { thing: chosen, state: isNone ? 'not in the release' : 'not known yet' },
    crossings: [],
    things: [],
    orbits: [],
    lamps: [],
    shadows: [],
    globes: [],
    restsOn: { directory: held, pages: outsides },
    needs: isNone ? [] : missing.map((directory) => ({ directory })),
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
    outsides: others.flatMap((page) => ('outsides' in page ? [page.outsides] : [])),
    missing: missing.map((id) => pageOfThing(known, id)),
  };
}

/** Where the directory speaks of a thing. The root of the release speaks of the thing of the first view. */
function pageOfThing({ release: { name: release, firstView } }: Known, of: Id): PageAddress {
  return of === firstView.chosen ? { release, holds: 'root' } : { release, holds: 'thing', of };
}

function chosenIn(stand: Stand, { chosen, date, width }: View): Chosen {
  const { state, way } = stand.subject;
  const at = middleOfSubject(stand, date);
  return { thing: chosen, state, about: lastOf(way).id, ...(at && { at: inShares(at, width) }) };
}

function eyeOf({ frame, ground, from: [longitude, latitude], turned }: Stand): Eye {
  return {
    frame,
    ...(frame === 'ground' && ground && { ground: ground.body.id }),
    from: [longitude + 0, latitude + 0],
    turned: turned + 0,
  };
}

/** The narrowest thing on a way that the view is close to. What lies in it fills the picture, or goes beyond that. */
function closestOn(along: Along, here: readonly Here[], width: number): Here | undefined {
  return here.findLast((thing) => {
    return thing.along === along && width < GROUND_JOIN * sizeOf(thing.outside);
  });
}

/** What draws the middle of the picture: of the things on the two ways that the view is close to, the one nearer to it. */
function centreOf(
  closest: readonly (Here | undefined)[],
  here: readonly Here[],
  { subject }: Stand,
  { globes }: GlobesRead,
): Centre {
  const [centre] = closest
    .flatMap((thing) => thing ?? [])
    .sort((a, b) => fromMiddle(a.at) - fromMiddle(b.at));
  const thing = (centre?.outside ?? subject.way[0] ?? lastOf(subject.way)).id;
  if (globes.has(thing)) return { thing, stage: 'surface' };
  const hasBalls = here.some(({ outside, ball }) => {
    return ball && (outside.id === thing || outside.parent === thing);
  });
  return { thing, stage: hasBalls ? 'system' : 'deep space' };
}

function crossingsAmong(things: readonly Here[], width: number): readonly Crossing[] {
  return things.flatMap((here): Crossing[] => {
    const gone = goneInto(here, width);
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

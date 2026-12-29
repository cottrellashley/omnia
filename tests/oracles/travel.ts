import { type Journey, progressAt } from '../../contract/journeys.ts';
import type { Pair } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Away, View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { leant, tiltOf } from './lean.ts';
import { dated, instantsOf, released, seenFrom, showing, zoomed } from './moves.ts';
import {
  aimOf,
  asDeep,
  howFlat,
  leaningOver,
  measuredAt,
  type Picture,
  pictureOf,
  seenAt,
} from './picture.ts';
import {
  frameOf,
  groundAxes,
  groundOf,
  joinOf,
  lookingFrom,
  noGround,
  sideFrom,
  starAxes,
  turnedLeft,
} from './pin.ts';
import { exactly, precise, toNumber } from './precise.ts';
import { inDegrees, shorterWay, side } from './sides.ts';
import { dateInFinest, inFinest, toldIn } from './time.ts';
import { type Axes, along, dot, subtract } from './vectors.ts';

/*
 * What a journey shows between two stops. Each step is a sentence of decision note D-0050. The way is told outward from
 * the closer of the two stops, whichever way the journey goes. A share of it is 0 at the closer stop and 1 at the wider.
 */

/** The view that a journey has come to after so many seconds of watching. */
export function viewAfter(world: World, journey: Journey, seconds: number): View {
  const { from, to, share, pace } = progressAt(journey, seconds);
  return { ...wayBetween(world, from, to)(share), pace };
}

/** The views on the way from one stop to another, each for how much of the way is done. */
export function wayBetween(world: World, from: View, to: View): (done: number) => View {
  const isIn = to.width <= from.width;
  const [close, wide] = isIn ? [to, from] : [from, to];
  const { steps, reach, end } = wayOut(world, close, wide);
  // At the wider stop its own picture is seen, so all that sets it apart is still to go there.
  let toGo: ToGo = { ...apart(world, end, pictureOf(world, wide)), share: 1, width: end.width };
  const stretches: { readonly since: number; readonly toGo: ToGo }[] = [];
  // Where the way out alone would jump, the picture stays, and what is still to go is measured anew.
  for (const { share, inside, outside } of steps.toReversed()) {
    stretches.push({ since: share, toGo });
    toGo = { ...apart(world, inside, setApart(world, outside, toGo, share)), share, width: inside.width };
  }
  return (done) => {
    if (done === 0) return from;
    if (done === 1) return to;
    const out = isIn ? 1 - done : done;
    const view = reach(out);
    const picture = setApart(world, view, stretches.find(({ since }) => since <= out)?.toGo ?? toGo, out);
    // The pin lets go of its place, as it does at a click or a drag. So the view can hold any picture.
    return showing(world, seenFrom(world, released(view), picture.above), picture);
  };
}

/** The way out of somebody who only zooms and lets time run, from the closer stop to the width and the date of the wider. */
interface WayOut {
  /** The view before and after each place at which the picture could jump, in order. */
  readonly steps: readonly { readonly share: number; readonly inside: View; readonly outside: View }[];
  /** The view once so much of the way is done. */
  readonly reach: (share: number) => View;
  readonly end: View;
}

function wayOut(world: World, close: View, wide: View): WayOut {
  const [first, last] = [inFinest(close.date), inFinest(wide.date)];
  const widthAt = (share: number) => close.width * (wide.width / close.width) ** share;
  const dateAt = (share: number) => {
    return dateInFinest(first + toldIn((last - first) * BigInt(Math.round(share * 2 ** 52)), 2n ** 52n));
  };
  const goOn = (view: View, share: number, date: ExactDate) => {
    return dated(world, zoomed(world, view, widthAt(share)), date);
  };
  const steps: WayOut['steps'][number][] = [];
  let view = close;
  const goTo = (share: number, date: ExactDate) => {
    const join = joinOf(world, view);
    if (view.width < join && widthAt(share) >= join) {
      // The ground goes from the front, on the date that the way has come to by then.
      const crossing = Math.log(join / close.width) / Math.log(wide.width / close.width);
      const inside = dated(world, zoomed(world, view, join * (1 - 2 ** -53)), dateAt(crossing));
      view = zoomed(world, inside, join);
      steps.push({ share: crossing, inside, outside: view });
    }
    view = goOn(view, share, date);
  };
  const isLater = last > first;
  const instants = instantsOf(world)
    .filter((instant) => instant > first !== instant > last)
    .toSorted((a, b) => (a < b === isLater ? -1 : 1));
  for (const instant of instants) {
    // The two sides of an instant lie the finest step of time apart.
    const [before, after] = isLater ? [instant - 1n, instant] : [instant, instant - 1n];
    const share = Number(instant - first) / Number(last - first);
    goTo(share, dateInFinest(before));
    const inside = view;
    view = dated(world, inside, dateInFinest(after));
    steps.push({ share, inside, outside: view });
  }
  goTo(1, wide.date);
  const reach = (share: number) => {
    const passed = steps.findLast((step) => step.share <= share);
    return goOn(passed?.outside ?? close, share, dateAt(share));
  };
  return { steps, reach, end: view };
}

/** What sets a picture apart from the one that a view gives, both seen in the frame that the view has in front. */
interface Apart {
  /** How far the side that it is seen from lies from that of the other, in degrees. Over a ground, how far the place does. */
  readonly side: Pair;
  /** How far it is turned to the left against the other, in degrees. */
  readonly turned: number;
  /** How far the middle that the view is on its way to lies from where the other has it, in widths of the picture. */
  readonly by: Away['by'];
  /** The perspective that it has itself. */
  readonly perspective: number;
  /** How many doublings wider it is itself where its middle is told than the view is. */
  readonly doublings: number;
}

function apart(world: World, view: View, picture: Picture): Apart {
  const [one, other] = [picture, pictureOf(world, view)].map((picture) => stanceOf(world, view, picture)) as [
    Apart,
    Apart,
  ];
  return {
    ...one,
    side: [shorterWay(one.side[0] - other.side[0]), one.side[1] - other.side[1]],
    turned: shorterWay(one.turned - other.turned),
    by: [one.by[0] - other.by[0], one.by[1] - other.by[1], one.by[2] - other.by[2]],
  };
}

/** What was still to go at a share of the way out, and how wide the picture was there. */
interface ToGo extends Apart {
  readonly share: number;
  readonly width: number;
}

/** The picture at a share of the way out: that of the view there, and what is then still to go. */
function setApart(world: World, view: View, toGo: ToGo, share: number): Picture {
  const left = share / toGo.share;
  // Counted in widths of the picture, as a slide is, a way over the ground then goes evenly as well.
  const leftOfSide = frameOf(world, view) === 'ground' ? (left * view.width) / toGo.width : left;
  const own = stanceOf(world, view, pictureOf(world, view));
  const north = own.side[1] + leftOfSide * toGo.side[1];
  const from: Pair = [own.side[0] + leftOfSide * toGo.side[0], Math.min(90, Math.max(-90, north))];
  const above = turnedLeft(lookingFrom(axesOf(world, view), side(from)), own.turned + left * toGo.turned);
  const perspective = own.perspective + left * (toGo.perspective - own.perspective);
  const eye = leant(above, tiltOf(world, view, howFlat(perspective)));
  const [right, up, nearer] = own.by.map((widths, axis) => {
    return precise(exactly((widths + left * (toGo.by[axis] ?? 0)) * view.width));
  });
  const aside = along(eye, [right ?? 0n, up ?? 0n, nearer ?? 0n]);
  const { middle, high } = aimFor(world, view, above, eye);
  const [here, there] = [own, toGo].map((either) => {
    return either.doublings * asDeep(perspective, either.perspective);
  }) as [number, number];
  const picture = { middle: subtract(middle, aside), high, eye, above, width: view.width, perspective };
  return measuredAt(picture, view.width * 2 ** (here + left * (there - here)));
}

/**
 * The side that a picture is seen from, how far it is turned against north at the top, and where the middle lies in it. Over
 * the ground that the view has in front, the eye may lean by an angle of its own. The side is then the place from which that
 * eye sees the same picture.
 */
function stanceOf(world: World, view: View, picture: Picture): Apart {
  const { eye, perspective } = picture;
  const above = leant(eye, -tiltOf(world, view, howFlat(perspective)));
  const from = sideFrom(axesOf(world, view), above);
  const [right, up] = lookingFrom(axesOf(world, view), from);
  const [across = 0, upright = 1] = [right, up].map((axis) => toNumber(dot(above[1], axis)));
  const { middle, high } = aimFor(world, view, above, eye);
  const here = measuredAt(picture, view.width);
  return {
    side: inDegrees(from),
    turned: (Math.atan2(across, upright) * 180) / Math.PI,
    // How near the two middles are to the eye is counted from as high over each of them.
    by: seenAt({ ...here, high: here.high - high }, middle),
    perspective,
    doublings: Math.log2(picture.width / view.width),
  };
}

/**
 * What an eye looks at in the picture that a view is on its way to. Over a ground the place under it is in the middle, and
 * stays there however the eye leans back.
 */
function aimFor(world: World, view: View, above: Axes, eye: Axes): Pick<Picture, 'middle' | 'high'> {
  const away: Away = { since: view.width, by: [0, 0, 0], turned: 0 };
  const aim = aimOf(world, { ...seenFrom(world, view, above), away });
  return { ...aim, middle: leaningOver(world, view, aim, above, eye) };
}

/** The axes that the pair of the frame in front is counted along. */
function axesOf(world: World, view: View): Axes {
  if (frameOf(world, view) === 'stars') return starAxes(world, view.chosen);
  const { body } = groundOf(world, view) ?? noGround(view.chosen);
  return groundAxes(world, body, view.date);
}

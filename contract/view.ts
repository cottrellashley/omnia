import { type Id, id } from './names.ts';
import { heightOverBall, metres, type Pair, pair, three } from './places.ts';
import {
  andThen,
  inAnyOrder,
  list,
  name,
  number,
  oneOf,
  optional,
  type Reader,
  record,
  say,
} from './reading.ts';
import type { ExactDate } from './time/dates.ts';
import { exactDate, exactSpan } from './time/exact.ts';
import { type ByFlow, type Pace, paceOrFlow, STILL } from './time/pace.ts';

/**
 * The whole state of where a person is. Links, photographs, saved plans, the stops of a story and the journeys of the
 * rig all hold views. A picture follows from a view and a window, and from nothing else.
 */
export interface View {
  /** The release that the view was made in. */
  readonly release: string;
  /**
   * The one thing that the view is about. It never changes with the date. Decision note D-0040 says what stands in for
   * it while it is not there.
   */
  readonly chosen: Id;
  readonly pin: Pin;
  readonly angles: Angles;
  /** What a click or a drag left over. Once it counts for nothing, the view holds it no longer. */
  readonly away?: Away;
  /** What was chosen before the last click, while it stays in detail. Then the view holds it no longer. */
  readonly kept?: Kept;
  /** What a click has picked. It gets a ring and its name, and the first step in goes to it. Decision note D-0091 says how. */
  readonly picked?: Id;
  /**
   * The length of the short side of the picture in metres, measured across the line of sight at the pin. In space what lies
   * further off is seen smaller, so there it holds for the middle of the picture alone. Decision note D-0090 says how.
   */
  readonly width: number;
  readonly date: ExactDate;
  /**
   * How much of the block's time passes in one second of watching, where somebody has set it. A pace that was set stays
   * until it is set anew. Otherwise the date runs by the flow of what the picture is about, on or back.
   */
  readonly pace: Pace | ByFlow;
  /**
   * While another pace comes in: by which paces the picture shows whatever goes round, in the order in which they came in.
   * All of them together count as 1. Without them, it goes by the pace of the view. Decision note D-0232 says why. The
   * engine sets them for a picture that is on its way, and a link leaves them out.
   */
  readonly roundsBy?: readonly PaceShare[];
  /** The layers that are shown beside those that always are, by name. Each stands here once, in the order of the names. */
  readonly layers: readonly string[];
  /** Each of these stands here once, in the order of their things and then of their styles. */
  readonly marks: readonly Mark[];
}

/** A requested view that cannot be reached on the current date. Its own date is the reference
 * for the pin. When the way opens again the visit uses the visible date and sky direction. */
export interface Intent {
  readonly view: View;
  /** Requested width at the largest extent of an expanding whole, if the ruler clipped it. */
  readonly full?: number;
  /** The chosen frame can outlive a visible ground pin, even on land without a mapped plate. */
  readonly tracking?: 'land' | 'coordinates';
}

/** A pace by which a picture shows whatever goes round, while it goes over from one to another. */
export interface PaceShare {
  readonly pace: Pace;
  /** How much it counts beside the others: more than 0, and up to 1. */
  readonly counts: number;
  /** The date on which it began to count. */
  readonly since: ExactDate;
}

/** What stays in the middle of the zoom as the date moves. */
export interface Pin {
  /**
   * The middle of the chosen thing, or a place on its ground: the one that the ground pair of the angles names. After a
   * click, a drag, and a zoom over the join, it is the middle. Where the eye stands over the ground of a chosen body, the
   * pin takes up the place under it as the date starts to move. Decision note D-0047 says why.
   */
  readonly follows: 'body' | 'place';
  /** For a place, the plate that carries it, by name. Without one, the place keeps its longitude and latitude. */
  readonly rides?: string;
  /** Which substance on the line of sight the pin lands on. Without one, the first that hides what is behind it. */
  readonly substance?: string;
}

/**
 * What the two angles are measured against. The stars hold still for space, the ground of a body for its surface, and
 * the sample for a sample of matter.
 */
export type Frame = 'stars' | 'ground' | 'sample';

/**
 * One pair of angles for each frame on the path. The pair of the frame in front steers the picture, and the others are
 * kept for the way back.
 *
 * A pair is the side that the middle is seen from. The eye looks from that longitude and latitude straight at the
 * middle, and the top of the picture lies the way that latitude grows along that longitude. So the ground pair is the
 * place under the middle of the picture, and it stays that place where the fixed tilt tips the eye over.
 *
 * Where the pin follows the body of a thing on the ground, its own place lies under the middle instead, and the ground
 * pair waits. After a click, the eye goes from the place that the pair names to the thing's own. Where the ground is in
 * front and has no pair, the pair follows from that of the stars at the date. It is written down before the date moves.
 *
 * Both are measured along the axes of the chosen thing, or of the body that it lies on: the stars' pair along those that
 * keep still, and the ground pair along those that turn. Where the pin rides a plate, or the chosen thing lies on one,
 * that plate carries the place as well. The ground pair then says where the place lies when the plate has turned by 0,
 * as the outlines of a map do.
 *
 * While the chosen thing is only a mark in the picture of what lies round it, the top of the picture follows that
 * instead. Decision note D-0017 says why.
 */
export interface Angles {
  readonly stars: Pair;
  readonly ground?: Pair;
  /**
   * How high over the ball the place lies that the ground pair names, in metres. The middle of the picture lies there.
   * Without it, the place lies on the ball. Decision note D-0205 says who sets it.
   */
  readonly height?: number;
  readonly sample?: Pair;
}

/**
 * How the picture still differs from the one that the rest of the view gives. A click chooses another thing and moves
 * nothing, so the picture of the new choice is moved and turned until it shows what was seen before. As the width
 * changes, this wears off, and the chosen thing comes to the middle. A drag among the stars can leave a turn over too.
 * Decision notes D-0041, D-0044 and D-0047 give the rule.
 */
export interface Away {
  /**
   * The width of the picture at the click, or at a drag before which nothing was left over. All of what follows counts
   * there. A drag on the way changes what follows, and leaves this as it is.
   */
  readonly since: number;
  /**
   * Where the middle that the view is on its way to lay, seen from the middle of the picture: to the right, upward and
   * toward the eye, in widths of the picture. The third moves nothing in the picture. A drag among the stars turns the
   * eye about the middle of the picture, and has to know how far away that is. What lies close to the eye is not drawn,
   * and that follows from it as well. With the ground in front, the middle is the place on it that the eye stands over.
   */
  readonly by: readonly [right: number, up: number, nearer: number];
  /** How far the picture was turned against the one that the view is on its way to, in degrees, to the left. */
  readonly turned: number;
  /**
   * How much perspective the picture had, where it is not as much as the rest of the view gives: how many widths more it
   * took in for each width that one goes further off.
   */
  readonly perspective?: number;
  /**
   * How wide the picture was before the click, where that is not the width of the click. In perspective a click measures the
   * width anew, at the thing that it chooses. What stands in front is still counted from where the middle was before.
   */
  readonly before?: number;
}

/**
 * What stays in detail after a click. A click leaves the picture as it is, so it goes on showing what lies in the thing
 * that was chosen before, and the tiles of its ground. As the width changes this wears off, just as what a click left
 * over does. Without this, only what lies in the chosen thing and round it would be shown.
 */
export interface Kept {
  readonly thing: Id;
  /** The width of the picture at the click. All of it is shown there. */
  readonly since: number;
}

/** A thing that is marked, in a style that the site has named. */
export interface Mark {
  readonly thing: Id;
  readonly style: string;
}

/** How a view is written where it stands. A recipe gives its dates in words, and a link in whole numbers. */
interface Writing {
  readonly release: Reader<string>;
  readonly date: Reader<ExactDate>;
  readonly pace: Reader<Pace | ByFlow>;
}

export function viewIn({ release, date, pace }: Writing): Reader<View> {
  const fields = record<View>({
    release,
    chosen: id,
    pin: optional(pin, { follows: 'body' }),
    angles,
    away: optional(
      record<Away>({
        since: metres,
        by: three(BY),
        turned,
        perspective: optional(perspective),
        before: optional(metres),
      }),
    ),
    kept: optional(record<Kept>({ thing: id, since: metres })),
    picked: optional(id),
    width: metres,
    date,
    pace,
    roundsBy: optional(list(record<PaceShare>({ pace: exactSpan, counts: share, since: date }))),
    layers: optional(
      inAnyOrder(name, (layer) => layer),
      [],
    ),
    marks: optional(
      inAnyOrder(record<Mark>({ thing: id, style: name }), ({ thing, style }) => `${thing} ${style}`),
      [],
    ),
  });
  return andThen(fields, (view, given) => {
    if (view.pin.follows === 'body' || view.angles.ground) return view;
    return say(
      given,
      'The pin follows a place, and nothing says which. Give the "ground" pair of the "angles".',
    );
  });
}

/** A height belongs to the place that the ground pair names. */
const angles: Reader<Angles> = andThen(
  record<Angles>({
    stars: pair,
    ground: optional(pair),
    height: optional(heightOverBall),
    sample: optional(pair),
  }),
  (angles, given) => {
    if (angles.height === undefined || angles.ground) return angles;
    return say(given, 'A height is given, and nothing says of which place. Give the "ground" pair as well.');
  },
);

const BY = 'three lengths [to the right, upward, toward the eye], in widths of the picture';

const turned = number('degrees, from -180 to 180', (degrees) => degrees >= -180 && degrees <= 180);

const share = number('more than 0, and up to 1', (counts) => counts > 0 && counts <= 1);

const perspective = number(
  'how many widths more the picture takes in for each width that one goes further off, 0 or more',
  (more) => more >= 0,
);

const pin: Reader<Pin> = andThen(
  record<Omit<Pin, 'follows'> & { follows: Pin['follows'] | 'matter' }>({
    follows: oneOf('body', 'place', 'matter'),
    rides: optional(name),
    substance: optional(name),
  }),
  ({ follows, ...pin }, given) => {
    if (follows === 'matter')
      return say(given, 'A pin cannot follow a piece of matter yet. Follow a body or a place.');
    if (follows === 'body' && pin.rides)
      return say(given, 'Only a place rides a plate. Let the pin follow a place.');
    return { follows, ...pin };
  },
);

/** Reads a view that is given exactly, as in a link, a saved plan or the list of photographs. */
export const view = viewIn({
  release: name,
  date: exactDate,
  pace: optional(paceOrFlow(exactSpan), STILL),
});

/** What a view is drawn into. */
export interface Window {
  /** The size of the picture on the screen, in pixels. */
  readonly across: number;
  readonly down: number;
  readonly quality: Quality;
  /** How far the beat has gone, from 0 up to 1. Samples and gentle loops move on the beat, and not on the date. */
  readonly beat: number;
}

/** What the engine can hold at this moment on this machine. */
export interface Quality {
  /** The size in pixels at which colour and light are worked. */
  readonly across: number;
  readonly down: number;
  /** How many pictures are shown in a second. */
  readonly pictures: number;
}

const pixels = number(
  'a whole number of pixels, at least 1',
  (count) => Number.isSafeInteger(count) && count > 0,
);

export const pictureWindow = record<Window>({
  across: pixels,
  down: pixels,
  quality: record<Quality>({
    across: pixels,
    down: pixels,
    pictures: number('a whole number of pictures a second, at least 1', (count) => {
      return Number.isSafeInteger(count) && count > 0;
    }),
  }),
  beat: number('a number from 0 up to 1, and less than 1', (phase) => phase >= 0 && phase < 1),
});

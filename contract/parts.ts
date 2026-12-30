import { kelvin, watts } from './amounts.ts';
import { type OfAnyKind, ofAnyKind, substance } from './any-part.ts';
import { type Catalogue, catalogue } from './catalogues.ts';
import type { Change } from './change.ts';
import { type Cloud, cloud } from './clouds.ts';
import { type Ejecta, ejecta } from './ejecta.ts';
import { type Ground, ground } from './ground.ts';
import { type Id, id } from './names.ts';
import { perhaps } from './nearest.ts';
import { type MapPicture, mapPicture, PICTURE } from './pictures.ts';
import { areOpposite, type Carrier, metres, NO_PLATE, type Pair, pair } from './places.ts';
import { quaternionOf, sharePole, turnBetween } from './plates.ts';
import {
  andThen,
  eachNamed,
  type Given,
  inside,
  list,
  name,
  number,
  oneForm,
  oneOf,
  optional,
  type Path,
  type Reader,
  record,
  refuse,
  say,
  under,
} from './reading.ts';
import type { Terms } from './release.ts';
import { type Outline, outline, row, wayRound } from './shapes.ts';
import { type Swarm, swarm } from './swarms.ts';
import type { Tilting } from './tilt.ts';
import { addSpan, compareDates, type ExactDate, type Span } from './time/dates.ts';
import type { DateWithDoubt } from './time/given.ts';
import { date, duration, inOrder } from './time/life.ts';
import { SURFACES, type Surface } from './typical.ts';

/** One piece of how a thing or a happening is drawn. */
export type Part = MapOnGlobe | Body | Ground | Swarm | Cloud | Catalogue | Lines;

/** A ball, and what it goes through. A thing has no more than one, which its ground lies on. */
export interface Body extends OfAnyKind<'body'> {
  readonly phases: readonly Phase[];
  /**
   * The two widths in metres between which the eye leans back over its ground: at the first it still looks straight down,
   * and at the second it has come to the fixed tilt. Without them they follow from the radius (`tilt.ts`).
   */
  readonly tilt?: Tilting;
}

/** The most by which a body may be shorter from pole to pole than across, as a share. One that spins faster breaks up. */
const FLATTEST = 0.5;

function isFlat(share: number): boolean {
  return share > 0 && share <= FLATTEST;
}

/** How a body is from one date until its next phase. A first phase without a date is there from the start. */
export interface Phase {
  readonly date?: DateWithDoubt;
  /**
   * How long the body takes from its date on to come to this phase. Over that time its size, its shape, its light and its look go
   * straight from those of the phase before to these. Every phase that changes one of them, or the surface, gives it.
   */
  readonly takes?: Span;
  readonly radius: number;
  /**
   * How much shorter it is from pole to pole than across, as a share: 0.1 where it is a tenth shorter. A body that spins
   * fast is. Its radius is then the one at its equator. Without this the body is round.
   */
  readonly flat?: number;
  readonly look: string;
  /** What it is made of, from the date on. That changes in one step. */
  readonly material: string;
  /** Which of its states that is in. Without this, it is in the first one of its record. */
  readonly state?: string;
  readonly light?: Light;
  readonly ejecta?: Ejecta;
  /**
   * Whether its surface holds still enough for a ground. A body without one, such as a planet in the hours after a
   * collision, is seen against the stars, and nothing lies on it.
   */
  readonly surface: 'stable' | 'not stable';
}

/** What a body gives as a lamp. */
export interface Light {
  /** All the light that it gives out, on every side. */
  readonly watts: number;
  /** The colour of the light, as the temperature of something that glows in that colour. */
  readonly kelvin: number;
}

/** Outlines on a globe, in layers that each change at dates of their own, and a picture under them. It has one of the two. */
export interface MapOnGlobe extends OfAnyKind<'map on a globe'> {
  /** The size in metres of the smallest thing that the map shows. */
  readonly detail: number;
  readonly plates: readonly Plate[];
  /** The ground as it is seen from above. It is one picture for as long as the map is there. */
  readonly picture?: MapPicture;
  /** The layers, from the lowest to the highest. Where none lies, the picture shows, or else the body itself. */
  readonly layers: readonly MapLayer[];
}

/** A piece of the crust, which turns about a pole, or about one after another, and carries what lies on it. */
export interface Plate {
  readonly name: string;
  /**
   * How it lies at some dates. It rests before the first and after the last. Between two of them it turns at one speed:
   * about their pole where they share one, and otherwise the shortest way from how it lies at the one to how it lies at
   * the other.
   */
  readonly turns: readonly PlateTurn[];
}

/** How a plate lies at a date: turned so far about a pole, counted from how its outlines are drawn. */
export interface PlateTurn {
  readonly date: DateWithDoubt;
  /** A recipe gives it once, at the plate, where turns share it. */
  readonly pole: Pair;
  /** In degrees, eastward about the pole. */
  readonly by: number;
}

export interface MapLayer {
  /** What this layer contributes directly to typical ground wherever the globe has it. */
  readonly surface?: Surface;
  readonly name: string;
  readonly look: string;
  /**
   * Whether every view shows it, or only a view that names it among its layers. One that is never shown lies under all the
   * others. It says what the ground is made of where the picture of the map covers it, so that whoever comes close enough
   * can go on into that.
   */
  readonly shown: 'always' | 'when asked' | 'never';
  /** What it is made of. A border is made of nothing, and there the ground under it counts. */
  readonly material?: string;
  /** Which of its states that is in, wherever a key does not say otherwise. */
  readonly state?: string;
  readonly change: Change;
  readonly keys: readonly MapKey[];
}

/** The outlines of a layer from one date on. A first key without a date stands at the start of the map. */
export interface MapKey {
  readonly date?: DateWithDoubt;
  /** Which state the material of the layer is in until the next key. So a lake can freeze. */
  readonly state?: string;
  readonly shapes: readonly MapShape[];
}

export interface MapShape {
  readonly outline: Outline;
  readonly plate?: Carrier;
}

export interface Lines extends OfAnyKind<'lines'> {
  readonly lines: readonly Line[];
}

export type Line = Track | Course;

/** The whole orbit of a thing, for as long as that thing is there. */
export interface Track {
  readonly track: Id;
  readonly look: string;
}

/** A line along the ground, from place to place by the shortest way. */
export interface Course {
  readonly points: readonly Pair[];
  /** When the line reached each of its points, where it grew. */
  readonly dates?: readonly DateWithDoubt[];
  /** Its width on the ground in metres, for a river or a road. Without one it is as wide as the look draws it. */
  readonly width?: number;
  readonly look: string;
  readonly plate?: Carrier;
}

/** The eleven kinds. One without a reader is known, and cannot be used yet. One with words is told in another way. */
const KINDS: Readonly<Record<string, ((terms: Terms) => Reader<Part>) | string | undefined>> = {
  'map on a globe': mapOnGlobe,
  ground,
  prop: undefined,
  body,
  swarm,
  cloud,
  catalogue,
  lines,
  clip: undefined,
  specimen:
    'A specimen serves many things, and is a part of none. Its recipe begins with "specimen" and gives an id. The recipe of a material leads to it.',
  'set of data': undefined,
};

export function part(terms: Terms): Reader<Part> {
  return (given) => {
    const kind = under(given, 'part');
    const known = Object.keys(KINDS).find((name) => name === kind.value);
    if (known === undefined)
      return refuse(
        kind,
        `Give one of the eleven kinds: ${Object.keys(KINDS).join(', ')}.${perhaps(kind.value, Object.keys(KINDS))}`,
      );
    const reader = KINDS[known];
    if (typeof reader === 'string') return say(kind, reader);
    if (reader) return reader(terms)(given);
    const open = Object.keys(KINDS).filter((name) => typeof KINDS[name] === 'function');
    return say(kind, `The kind "${known}" cannot be used yet. These can: ${open.join(', ')}.`);
  };
}

/** The instant at which a body has come to a phase. A phase without a date is there from the start. */
export function comeTo({ date, takes }: Phase): ExactDate | undefined {
  return date && takes ? addSpan(date.date, takes) : date?.date;
}

function body(terms: Terms): Reader<Body> {
  return record<Body>({
    ...ofAnyKind('body', terms, 'phases', 'tilt'),
    name: (given) => {
      if (given.value === undefined) return 'body';
      return say(
        given,
        'A thing has one ball, so that ball goes by no name of its own. Leave the "name" out.',
      );
    },
    phases: andThen(
      inOrder(
        record<Phase>({
          date: optional(date(terms)),
          takes: optional(duration(terms)),
          radius: metres,
          flat: optional(number(`a share more than 0, and ${FLATTEST} at most`, isFlat)),
          look: name,
          material: substance('Say what the ball is made of.'),
          state: optional(name),
          light: optional(record<Light>({ watts, kelvin })),
          ejecta: optional(ejecta(terms)),
          surface: optional(oneOf('stable', 'not stable'), 'stable'),
        }),
      ),
      oneAfterAnother,
    ),
    tilt: optional(
      andThen(record<Tilting>({ from: metres, to: metres }), (widths, given) => {
        if (widths.to < widths.from) return widths;
        return refuse(given, 'The eye leans back on the way in. Give a "to" that is less than the "from".');
      }),
    ),
  });
}

/** Every phase after the first changes something. What shows of it takes some time, and is over when the next begins. */
function oneAfterAnother(phases: readonly Phase[], given: Given): readonly Phase[] {
  for (const [at, phase] of phases.entries()) {
    const { date, takes, material, state } = phase;
    const [before, next] = [phases[at - 1], phases[at + 1]];
    if (phase.ejecta) {
      if (!before || !date || phase.ejecta.distance <= Math.max(phase.radius, before.radius)) {
        return refuse(
          inside(given, at, 'ejecta'),
          'Give a preceding body and a dated launch with the orbit outside the body.',
        );
      }
      const end = addSpan(addSpan(date.date, phase.ejecta.after), phase.ejecta.takes);
      if (next?.date && compareDates(end, next.date.date) > 0) {
        return refuse(
          inside(given, at, 'ejecta'),
          'Let the orbiting material gather before the next phase begins.',
        );
      }
    }
    if (!before) {
      if (!takes) continue;
      say(
        inside(given, at, 'takes'),
        'No phase comes before the first, so nothing leads to it. Leave "takes" out, or give a phase before this one.',
      );
    }
    const shows = looksOther(before, phase);
    if (!shows && material === before.material && state === before.state) {
      say(inside(given, at), 'Nothing changes in this phase. Correct it, or leave it out.');
    }
    if (!shows && takes) {
      say(
        inside(given, at, 'takes'),
        'Only what the body is made of changes here, and that changes at the date. Leave "takes" out.',
      );
    }
    if (shows && !takes) {
      say(
        inside(given, at),
        'The body is not as it was in the phase before, and nothing says how long it took to change. Give "takes", such as "takes: 100 years".',
      );
    }
    if (date && takes && next?.date && compareDates(addSpan(date.date, takes), next.date.date) > 0) {
      say(
        inside(given, at, 'takes'),
        'The next phase begins before this change is over. Give a shorter time, or a later date for the next phase.',
      );
    }
  }
  return phases;
}

/** Whether a change from one phase to another shows, or gives or takes a ground. */
function looksOther(one: Phase, other: Phase): boolean {
  const told = ({ radius, flat, look, light, surface }: Phase) => [
    radius,
    flat,
    look,
    surface,
    light?.watts,
    light?.kelvin,
  ];
  const [before, after] = [told(one), told(other)];
  return before.some((value, at) => value !== after[at]);
}

function mapOnGlobe(terms: Terms): Reader<MapOnGlobe> {
  const fields = record<MapOnGlobe>({
    ...ofAnyKind('map on a globe', terms, 'detail', 'plates', 'picture', 'layers'),
    detail: metres,
    plates: optional(eachNamed(plate(terms), 0), []),
    picture: optional(mapPicture(terms)),
    layers: optional(eachNamed(layer(terms)), []),
  });
  return andThen(fields, (map, given) => {
    if (map.picture || map.layers.length > 0) return map;
    return say(under(given, 'layers'), 'This map shows nothing. Give it "layers", or a "picture".');
  });
}

function plate(terms: Terms): Reader<Plate> {
  const named = andThen(name, (name, given) => {
    if (name !== NO_PLATE) return name;
    return refuse(given, 'That word says that no plate carries something. Give another name.');
  });
  const turn = record<Written<PlateTurn, 'pole'>>({
    date: date(terms),
    pole: optional(pair),
    by: number('degrees', () => true),
  });
  const fields = record<{ name: string; pole?: Pair; turns: readonly Written<PlateTurn, 'pole'>[] }>({
    name: named,
    pole: optional(pair),
    turns: inOrder(turn),
  });
  return andThen(fields, ({ name, pole: shared, turns }, given) => {
    const without = turns.findIndex(({ pole = shared }) => !pole);
    if (without >= 0) {
      say(
        inside(given, 'turns', without),
        'Nothing says about which pole the plate has turned here. Give this turn a "pole", or give the plate one for all of its turns.',
      );
    }
    const all = turns.map((turn): PlateTurn => ({ ...turn, pole: turn.pole ?? shared ?? [0, 90] }));
    const halfway = all.findIndex((turn, at) => at > 0 && isHalfTurn(all[at - 1] as PlateTurn, turn));
    if (without < 0 && halfway >= 0) {
      say(
        inside(given, 'turns', halfway),
        'From how the plate lies at the date before, it is half a turn to here, so no way is the shortest. Put another date between the two.',
      );
    }
    return { name, turns: all };
  });
}

/** A record as a recipe may write it, where one field can be left out. */
type Written<Whole, Field extends keyof Whole> = Omit<Whole, Field> & Partial<Pick<Whole, Field>>;

/** Whether a plate lies about half a turn from how it lay, where it has to go the shortest way from the one to the other. */
function isHalfTurn(before: PlateTurn, turn: PlateTurn): boolean {
  if (sharePole(before, turn)) return false;
  // The last number is the cosine of half of the angle, so it comes down to 0 as that angle grows to half a turn.
  return turnBetween(quaternionOf(before), quaternionOf(turn))[3] < 1e-6;
}

function layer(terms: Terms): Reader<MapLayer> {
  const fields = record<MapLayer>({
    surface: optional(oneOf(...SURFACES)),
    name: andThen(name, (name, given) => {
      if (name !== PICTURE) return name;
      return refuse(given, 'The picture of a map goes by that word. Give another name.');
    }),
    look: name,
    shown: optional(oneOf('always', 'when asked', 'never'), 'always'),
    material: optional(substance('Where a layer is made of nothing, as a border is, leave "material" out.')),
    state: optional(name),
    change: oneOf<Change>('moves', 'grows', 'jumps', 'blends'),
    keys: inOrder(
      record<MapKey>({
        date: optional(date(terms)),
        state: optional(name),
        shapes: list(record<MapShape>({ outline, plate: optional(name) }), 0),
      }),
    ),
  });
  return andThen(fields, (layer, given) => {
    if (layer.surface && layer.shown !== 'always') {
      say(inside(given, 'surface'), 'A physical surface must be shown in every view.');
    }
    if (layer.shown === 'never' && layer.material === undefined) {
      say(
        inside(given, 'shown'),
        'A layer that is never shown only says what the ground is made of. Give its "material", or leave "shown" out.',
      );
    }
    for (const {
      plate = NO_PLATE,
      path: [, ...path],
    } of shapesOf([layer])) {
      if (layer.change !== 'moves' || plate !== NO_PLATE) continue;
      say(
        inside(given, ...path),
        'This layer moves, and nothing says what carries this outline. Name its "plate".',
      );
    }
    if (layer.change === 'grows') canGrow(layer.keys, inside(given, 'keys'));
    return layer;
  });
}

/** Refuses keys of a layer that grows where a point has no place in the next key, or no straight way there. */
function canGrow(keys: readonly MapKey[], given: Given): void {
  const [first = '', ...later] = keys.map(({ shapes }) => {
    return shapes.map((shape) => shape.outline.length).join();
  });
  const other = later.findIndex((counts) => counts !== first);
  if (other >= 0) {
    say(
      inside(given, other + 1),
      'A layer that grows takes each point to its place in the next key. Give every key as many outlines as the first, with as many points in each.',
    );
  }
  for (const [k, { shapes }] of keys.entries()) {
    for (const [s, shape] of shapes.entries()) {
      const { outline, plate = NO_PLATE } = shape;
      const before = keys[k - 1]?.shapes[s] ?? shape;
      if ((before.plate ?? NO_PLATE) !== plate) {
        say(
          inside(given, k, 'shapes', s),
          'In the key before, another plate carries this outline, or none does. An outline that grows stays with its plate, so name the same one in every key.',
        );
      }
      const at = outline.findIndex((place, at) => areOpposite(before.outline[at] as Pair, place));
      if (at >= 0) {
        say(
          inside(given, k, 'shapes', s, 'outline', at),
          'In the key before, this point lies right across the globe, so it has no straight way here. Put another key between the two.',
        );
      } else if ([wayRound(before.outline), wayRound(outline)].sort().join() === 'left,right') {
        say(
          inside(given, k, 'shapes', s, 'outline'),
          'On its way here this outline would turn inside out: the key before goes round its inside the other way. Give the points of both in the same order, and let neither go round more than half of the globe.',
        );
      }
    }
  }
}

/** Every outline of some layers, with the way to it. */
export function* shapesOf(layers: readonly MapLayer[]): Generator<MapShape & { path: Path }> {
  for (const [l, { keys }] of layers.entries()) {
    for (const [k, { shapes }] of keys.entries()) {
      for (const [s, shape] of shapes.entries()) yield { ...shape, path: [l, 'keys', k, 'shapes', s] };
    }
  }
}

function lines(terms: Terms): Reader<Lines> {
  const course = record<Course>({
    points: row,
    dates: optional(list(date(terms))),
    width: optional(metres),
    look: name,
    plate: optional(name),
  });
  return record<Lines>({
    ...ofAnyKind('lines', terms, 'lines'),
    lines: list(
      oneForm<Line>({
        track: record<Track>({ track: id, look: name }),
        points: andThen(course, (line, given) => {
          const { points, dates = [] } = line;
          if (line.dates && dates.length !== points.length) {
            const said = `There are ${points.length} points and ${dates.length} dates. Give one date for each point.`;
            say(inside(given, 'dates'), said);
          }
          const back = dates.slice(1).findIndex(({ date }, at) => {
            return compareDates(date, (dates[at] as DateWithDoubt).date) < 0;
          });
          if (back < 0) return line;
          return say(
            inside(given, 'dates', back + 1),
            'This is earlier than the date before it. Give the points in the order in which the line reached them, or as two lines.',
          );
        }),
      }),
    ),
  });
}

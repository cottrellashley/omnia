import { type Axes, axesIn, type OwnAxes, UPRIGHT } from '../axes.ts';
import type { Checked } from '../checked.ts';
import type { Id } from '../names.ts';
import type { Day, Lean, Turn } from '../places.ts';
import type { Path } from '../reading.ts';
import type { Thing } from '../things.ts';
import { type RoundLamp, turnByDay } from '../turns.ts';
import { type Faults, type Held, type Records, thingsById } from './records.ts';

/* What a recipe says of an up or of a day counts from something that stands in other recipes. */

/** A lean says whether it is counted from some axes or from an orbit, wherever the two do not lie along each other. */
export function* leansCount(records: Records): Faults {
  const axesOf = axesBy(records);
  for (const held of records.things) {
    const { id, parent = '', place, frame } = held.value;
    const outer = axesOf(parent);
    if (place && 'orbit' in place) {
      yield* countsFromOne(held, ['place', 'orbit', 'lean'], place.orbit.lean, outer.axes, outer.circle, {
        apart: `The axes of "${parent}" do not lie along its own orbit`,
        none: `"${parent}" goes round nothing`,
      });
    }
    yield* countsFromOne(held, ['frame', 'lean'], frame.lean, outer.axes, axesOf(id).circle, {
      apart: `The orbit of this does not lie along the axes of "${parent}"`,
      none: 'This goes round nothing',
    });
  }
}

/** The words tell what the axes and the orbit are, where they lie apart and where there is no orbit. */
function* countsFromOne(
  held: Held<unknown>,
  path: Path,
  lean: Lean | undefined,
  axes: Axes,
  circle: Axes | undefined,
  { apart, none }: { readonly apart: string; readonly none: string },
): Faults {
  if (lean?.against === 'orbit' && !circle) {
    const said = `${none}, so there is no orbit to count from. Give "against: axes".`;
    yield held.wrong([...path, 'against'], said);
  } else if (lean && lean.against === undefined && circle && !areAlong(axes, circle)) {
    const said = `${apart}, and nothing says which of the two this is counted from. Add "against: orbit" or "against: axes".`;
    yield held.wrong(path, said);
  }
}

/** Whether three axes are the same as three others, but for what is rounded off. */
function areAlong(axes: Axes, others: Axes): boolean {
  return axes.every((axis, at) => {
    return axis.every((share, on) => Math.abs(share - (others[at]?.[on] ?? 0)) < 1e-9);
  });
}

/** Where a ground turns by the day, a lamp makes its noon, and it turns eastward against the stars. */
export function* daysCount(records: Records): Faults {
  const turnOf = turnsByDay(records);
  for (const held of records.things) {
    const { id, frame } = held.value;
    if (!frame.turn || !('noon' in frame.turn)) continue;
    const { fault } = turnOf(id, frame.turn);
    if (fault !== undefined) yield held.wrong(['frame', 'turn', 'day' in frame.turn ? 'day' : 'keys'], fault);
  }
}

/** The things of a world in which every day counts. Each ground that turns by the day turns against the stars in them. */
export function againstStars(records: Records): Thing[] {
  const turnOf = turnsByDay(records);
  return records.things.map(({ value }): Thing => {
    const { turn, ...frame } = value.frame;
    if (!turn) return { ...value, frame };
    const { value: plain, fault } = 'noon' in turn ? turnOf(value.id, turn) : { value: turn };
    if (fault !== undefined) throw new Error(fault);
    return { ...value, frame: { ...frame, turn: plain } };
  });
}

/** Says how the ground of a thing turns against the stars, out of the day that its recipe gives. */
function turnsByDay(records: Records): (id: Id, day: Day) => Checked<Turn> {
  const [things, axesOf, isLit] = [thingsById(records), axesBy(records), litMiddles(records)];
  /** The first on the way up from a thing that goes round a lamp, which may be the thing itself. */
  function roundLamp(id: Id): RoundLamp | undefined {
    for (let at = things.get(id); at?.parent !== undefined; at = things.get(at.parent)) {
      const { circle } = axesOf(at.id);
      if (circle && at.place && 'orbit' in at.place && isLit(at.parent)) {
        return { orbit: at.place.orbit, circle };
      }
    }
    return undefined;
  }
  return (id, day) => {
    const round = roundLamp(id);
    const instead = 'Give the turn against the stars, with a "period" and a "zero".';
    if (!round) {
      return {
        fault: `Neither this nor anything that it lies in goes round a lamp, so no noon comes here. ${instead}`,
      };
    }
    const turn = turnByDay(day, axesOf(id), round);
    if (turn) return { value: turn };
    return {
      fault: `This stands upside down against its way round the lamp, and goes once round it or more from one noon to the next. So its ground would turn backward, or keep still. ${instead}`,
    };
  };
}

/** Says whether a lamp shines in the middle of a thing at some date. It is the thing itself, or lies in its middle. */
function litMiddles({ things, parts }: Records): (id: Id) => boolean {
  const lamps = new Set(
    parts.flatMap(({ value }) => {
      return value.kind === 'body' && value.phases.some(({ light }) => light) ? value.of : [];
    }),
  );
  const inMiddles = Map.groupBy(
    things.flatMap(({ value }) => (value.place ? [] : value)),
    ({ parent }) => parent,
  );
  const isLit = (id: Id): boolean => {
    return lamps.has(id) || (inMiddles.get(id) ?? []).some((inMiddle) => isLit(inMiddle.id));
  };
  return isLit;
}

/** Says how everything in a world stands. Each thing is worked out once. */
function axesBy(records: Records): (id: Id) => OwnAxes {
  const things = thingsById(records);
  const known = new Map<Id, OwnAxes>();
  const axesOf = (id: Id): OwnAxes => {
    const thing = things.get(id);
    if (!thing) return { axes: UPRIGHT };
    const own = known.get(id) ?? axesIn(axesOf(thing.parent ?? ''), thing);
    known.set(id, own);
    return own;
  };
  return axesOf;
}

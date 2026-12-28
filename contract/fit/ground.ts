import type { Id } from '../names.ts';
import { type Body, type Phase, shapesOf } from '../parts.ts';
import { type Carrier, NO_PLATE } from '../places.ts';
import type { Path } from '../reading.ts';
import type { Terms } from '../release.ts';
import type { Thing } from '../things.ts';
import { addSpan, compareDates } from '../time/dates.ts';
import type { DateWithDoubt } from '../time/given.ts';
import type { Life } from '../time/life.ts';
import { keepsWithin } from './lives.ts';
import { type Faults, type Held, type Records, thingsById } from './records.ts';

/** Whether a body has a ground at some date: in any phase in which its surface is stable. */
export function hasGround(phases: readonly Phase[] = []): boolean {
  return phases.some(isStable);
}

export function isStable({ surface }: Phase): boolean {
  return surface === 'stable';
}

/**
 * The radius of the ground of a body, where that is largest. It is the same on every date. How finely a map can be cut
 * goes by it, and not by the size of a cloud from before.
 */
export function largestGround(phases: readonly Phase[]): number {
  return Math.max(...phases.filter(isStable).map(({ radius }) => radius));
}

/** The radius of the ground of a body, where that is smallest. It is the same on every date, and so is where the eye leans. */
export function smallestGround(phases: readonly Phase[]): number {
  return Math.min(...phases.filter(isStable).map(({ radius }) => radius));
}

/** Whose ground it is that something lies on, by the place of each thing and by which of them have one of their own. */
export function groundsOf(
  things: Pick<ReadonlyMap<Id, Pick<Thing, 'place' | 'parent'>>, 'get'>,
  hasOwn: (id: Id) => boolean,
) {
  /** Whether a thing lies on the ground of another. One without a place of its own lies where its parent does. */
  function isOnGround(id: Id): boolean {
    const { place, parent } = things.get(id) ?? {};
    return place ? 'ground' in place : parent !== undefined && isOnGround(parent);
  }
  /** The body whose ground is meant where something lies on a thing: its own, or that of the body under it. */
  function under(id: Id): Id | undefined {
    const { place, parent } = things.get(id) ?? {};
    if (hasOwn(id) && !isOnGround(id)) return id;
    const isInSpace = place !== undefined && !('ground' in place);
    return isInSpace || parent === undefined ? undefined : under(parent);
  }
  return { isOnGround, under };
}

/** The grounds of a world: whose each is, when it is there, and which plates it has. */
export function groundsIn(records: Records) {
  const byId = thingsById(records);
  const balls = new Map(
    records.parts.flatMap(({ value }) => (value.kind === 'body' ? [[value.of, value] as const] : [])),
  );
  const plates = new Set(
    records.parts.flatMap(({ value }) => {
      return value.kind === 'map on a globe' ? value.plates.map(({ name }) => `${name} of ${value.of}`) : [];
    }),
  );
  const withPlates = new Set(
    records.parts.flatMap(({ value }) => {
      return value.kind === 'map on a globe' && value.plates.length > 0 ? value.of : [];
    }),
  );
  /** Every stretch of time in which the ground of a body is there, in order. */
  function livesOfGround(body: Id): readonly Life[] {
    const ball = balls.get(body);
    const life = ball?.life ?? byId.get(body)?.life;
    return ball && life ? [...stretchesIn(ball, life)] : [];
  }
  return {
    ...groundsOf(byId, (id) => hasGround(balls.get(id)?.phases)),
    livesOfGround,
    ballOf: (body?: Id) => balls.get(body ?? ''),
    hasPlate: (body: Id, plate: string) => plates.has(`${plate} of ${body}`),
    hasPlates: (body: Id) => withPlates.has(body),
  };
}

/**
 * The ground of a body comes as the body starts to go over to a phase with a stable surface. It goes once the body has
 * gone over to one without.
 */
function* stretchesIn({ phases }: Body, life: Life): Generator<Life> {
  let start: DateWithDoubt | undefined;
  for (const phase of phases) {
    const { date = life.start, takes } = phase;
    if (isStable(phase)) {
      start ??= compareDates(date.date, life.start.date) < 0 ? life.start : date;
    } else if (start) {
      const end = takes ? { ...date, date: addSpan(date.date, takes) } : date;
      yield { start, end: life.end && compareDates(life.end.date, end.date) < 0 ? life.end : end };
      start = undefined;
    }
  }
  if (start) yield { start, ...(life.end && { end: life.end }) };
}

/**
 * Something on the ground of a thing, with the way to its place in the recipe and the way to its life. A map has no
 * place of its own, but each of its outlines has one.
 */
interface OnGround {
  readonly held: Held<unknown>;
  readonly on: Id;
  readonly place: Path;
  readonly life: Life;
  readonly lasts: Path;
  readonly carried: readonly Carried[];
}

/** What a recipe says of the plate under a place, and the way to the record that says it. */
interface Carried {
  readonly plate?: Carrier;
  readonly path: Path;
}

function* allOnGround(records: Records): Generator<OnGround> {
  const { things, happenings, parts } = records;
  for (const held of things) {
    const { place, parent, life } = held.value;
    if (!parent || !place || !('ground' in place)) continue;
    const carried = [{ ...place, path: ['place'] }];
    yield { held, on: parent, place: ['place', 'ground'], life, lasts: ['life'], carried };
  }
  for (const held of happenings) {
    const { where, life } = held.value;
    if (where === 'everywhere' || !where.ground) continue;
    const carried = [{ ...where, path: ['where'] }];
    yield { held, on: where.thing, place: ['where', 'ground'], life, lasts: ['life'], carried };
  }
  for (const held of [...things, ...happenings]) {
    for (const [at, { on, life, within }] of held.value.effects.entries()) {
      if (within === 'everywhere' || 'ring' in within) continue;
      const place = ['effects', at, 'within'];
      yield { held, on, place, life, lasts: ['effects', at, 'life'], carried: [{ ...within, path: place }] };
    }
  }
  const scenes = scenesIn(records);
  for (const held of parts) {
    const scene = scenes.get(held.value.of);
    if (!scene) continue;
    const [on, life] = [scene.on, held.value.life ?? scene.life];
    if (held.value.kind === 'map on a globe') {
      const carried = [...shapesOf(held.value.layers)].map(({ path, ...shape }) => {
        return { ...shape, path: ['layers', ...path] };
      });
      yield { held, on, place: ['of'], life, lasts: ['life'], carried };
    }
    // The plate that carries a piece of ground is that of its thing, which says it.
    if (held.value.kind === 'ground') yield { held, on, place: ['of'], life, lasts: ['life'], carried: [] };
    if (held.value.kind !== 'lines') continue;
    for (const [at, line] of held.value.lines.entries()) {
      if (!('points' in line)) continue;
      const carried = [{ ...line, path: ['lines', at] }];
      yield { held, on, place: ['lines', at, 'points'], life, lasts: ['life'], carried };
    }
  }
}

/** On which thing the parts of a thing or of a happening are drawn, and when. */
function scenesIn({ things, happenings }: Records) {
  // What took place everywhere took place in the root of the tree.
  const root = things.find(({ value }) => value.parent === undefined)?.value.id ?? '';
  return new Map<Id, { readonly on: Id; readonly life: Life }>([
    ...things.map(({ value: { id, life } }) => [id, { on: id, life }] as const),
    ...happenings.map(({ value: { id, life, where } }) => {
      return [id, { on: where === 'everywhere' ? root : where.thing, life }] as const;
    }),
  ]);
}

/** What is on the ground finds one there. */
export function* onGround(records: Records): Faults {
  const { under } = groundsIn(records);
  for (const { held, on, place } of allOnGround(records)) {
    if (under(on) !== undefined) continue;
    const said = `"${on}" has no ground. Name a thing that has a part of the kind "body" with a stable surface, or give it one.`;
    yield held.wrong(place, said);
  }
}

/** What is on the ground is there only while that ground is. */
export function* withGround(records: Records, terms: Terms): Faults {
  const { under, livesOfGround } = groundsIn(records);
  for (const { held, on, life, lasts } of allOnGround(records)) {
    const lives = livesOfGround(under(on) ?? '');
    // Where the ground comes and goes, the one that counts is the one that came last before this did.
    const ground = lives.findLast(({ start }) => compareDates(start.date, life.start.date) <= 0) ?? lives[0];
    yield* keepsWithin(ground, 'the ground under it', held, lasts, life, terms);
  }
}

/**
 * What lies on the ground turns with it, and so does all that is in it. So does what lies at the middle of a ball and is
 * no ball itself, because the ground of that one is what lies under it.
 */
export function* turnsWithGround(records: Records): Faults {
  const { isOnGround, under } = groundsIn(records);
  for (const held of records.things) {
    const { id, place, parent = '', frame } = held.value;
    const body = under(id);
    const hasOwnFrame = frame.lean !== undefined || frame.turn !== undefined;
    if (hasOwnFrame && isOnGround(id)) {
      yield held.wrong(['frame'], 'This lies on the ground, and turns with it. Leave its "frame" out.');
    } else if (hasOwnFrame && body !== undefined && body !== id) {
      const said = `This lies at the middle of "${body}" and is no ball itself, so it turns with that one. Leave its "frame" out.`;
      yield held.wrong(['frame'], said);
    }
    if (place && !('ground' in place) && isOnGround(parent)) {
      const said = `"${parent}" lies on the ground, and so does all that is in it. Give a place on the "ground".`;
      yield held.wrong(['place'], said);
    }
  }
}

/** A map goes round the globe of the thing that it shows, and is not laid on the ground of another. */
export function* roundGlobes(records: Records): Faults {
  const { under } = groundsIn(records);
  const scenes = scenesIn(records);
  for (const held of records.parts) {
    const { kind, of } = held.value;
    const globe = kind === 'map on a globe' ? under(scenes.get(of)?.on ?? of) : undefined;
    if (globe === undefined || globe === of) continue;
    yield held.wrong(['of'], `"${of}" has no globe of its own. Put this map on "${globe}".`);
  }
}

/** On a body with plates, all that lies on the ground says which of them carries it, or that none does. */
export function* onPlates(records: Records): Faults {
  const { under, hasPlate, hasPlates } = groundsIn(records);
  for (const { held, on, carried } of allOnGround(records)) {
    const body = under(on);
    if (body === undefined) continue;
    for (const { plate, path } of carried) {
      if (plate === undefined && hasPlates(body)) {
        const said = `The ground of "${body}" moves on plates, and nothing says which of them carries this. Name its "plate", or give "plate: ${NO_PLATE}" to keep it at its longitude and latitude.`;
        yield held.wrong(path, said);
      } else if (plate !== undefined && plate !== NO_PLATE && !hasPlate(body, plate)) {
        const said = `No map of "${body}" has a plate "${plate}". Correct the name, or describe it on a map.`;
        yield held.wrong([...path, 'plate'], said);
      }
    }
  }
}

/** The line of an orbit follows a thing that has one. */
export function* onOrbits(records: Records): Faults {
  const byId = thingsById(records);
  for (const held of records.parts) {
    if (held.value.kind !== 'lines') continue;
    for (const [at, line] of held.value.lines.entries()) {
      if (!('track' in line)) continue;
      const place = byId.get(line.track)?.place;
      if (place && 'orbit' in place) continue;
      const said = `"${line.track}" goes round nothing. Give it a "place" with an "orbit", or leave this line out.`;
      yield held.wrong(['lines', at, 'track'], said);
    }
  }
}

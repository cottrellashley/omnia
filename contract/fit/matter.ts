import type { Ground } from '../ground.ts';
import { type MadeOf, type Material, madeOfIn } from '../materials.ts';
import type { MapKey, Part } from '../parts.ts';
import type { Path } from '../reading.ts';
import type { Terms } from '../release.ts';
import { TIMES_SMALLER } from '../specimens.ts';
import { NOTHING } from '../things.ts';
import type { DateWithDoubt } from '../time/given.ts';
import type { Life } from '../time/life.ts';
import { keepsWithin } from './lives.ts';
import { type Faults, type Records, thingsById } from './records.ts';

/* What things are made of, and the way down into it. */

/** Each material that a recipe names has a record, and that record knows each state that it is said to be in. */
export function* materialsDescribed(records: Records): Faults {
  const known = new Map(records.materials.map(({ value }) => [value.name, value]));
  const { materials: _, ...others } = records;
  for (const held of Object.values(others).flat()) {
    for (const made of madeOfIn(held.given)) {
      const said = faultIn(made, known);
      if (said !== undefined) yield held.wrong(made.path, said);
    }
  }
}

function faultIn({ material, state }: MadeOf, known: ReadonlyMap<string, Material>): string | undefined {
  if (material === undefined) return 'This names a state, and nothing says of what. Give the "material" too.';
  if (material === NOTHING) {
    return state === undefined ? undefined : 'Nothing is here, so it is in no state. Leave "state" out.';
  }
  const record = known.get(material);
  if (!record) {
    if (state !== undefined) return undefined; // It is told of the name of the material.
    const names = [...known.keys()].sort().join(', ');
    const described = names === '' ? 'None is described yet.' : `These have one: ${names}.`;
    return `No recipe here describes the material "${material}". ${described} Correct the name, or add a recipe that begins with "material: ${material}".`;
  }
  if (state === undefined || record.states.some(({ name }) => name === state)) return undefined;
  const states = record.states.map(({ name }) => name).join(', ');
  return `The recipe for "${material}" knows no state "${state}". It has these: ${states}. Correct the word, or add the state there.`;
}

/** Nothing is made of what is not there yet, or of what is there no longer. */
export function* madeOfWhatIsThere(records: Records, terms: Terms): Faults {
  const lives = new Map(records.materials.map(({ value: { name, life } }) => [name, life]));
  const byId = thingsById(records);
  for (const held of records.things) {
    const { material = '', filledWith = [], life } = held.value;
    yield* keepsWithin(lives.get(material), inWords(material), held, ['life'], life, terms);
    for (const [at, { material, date }] of filledWith.entries()) {
      const lasts = between(date, filledWith[at + 1]?.date, life);
      yield* keepsWithin(lives.get(material), inWords(material), held, ['filled with', at], lasts, terms);
    }
  }
  for (const held of records.parts) {
    const life = held.value.life ?? byId.get(held.value.of)?.life;
    if (!life) continue;
    for (const { material, path, lasts } of usesIn(held.value, life)) {
      yield* keepsWithin(lives.get(material), inWords(material), held, path, lasts, terms);
    }
  }
}

function inWords(material: string): string {
  return `the material "${material}"`;
}

interface Use {
  readonly material: string;
  readonly path: Path;
  readonly lasts: Life;
}

/** What the pieces of a part are made of, and from when to when. */
function* usesIn(part: Part, life: Life): Generator<Use> {
  if (part.kind === 'swarm' || part.kind === 'cloud' || part.kind === 'catalogue') {
    yield { material: part.material, path: ['material'], lasts: life };
  }
  if (part.kind === 'body') {
    for (const [at, { material, date }] of part.phases.entries()) {
      yield { material, path: ['phases', at], lasts: between(date, part.phases[at + 1]?.date, life) };
    }
  }
  if (part.kind === 'map on a globe') {
    for (const [at, { material, keys }] of part.layers.entries()) {
      if (material === undefined) continue;
      const isBare = ({ shapes }: MapKey) => shapes.length === 0;
      const first = keys.findIndex((key) => !isBare(key));
      if (first < 0) continue;
      // Where the last keys are bare, the layer is gone from the first of them on.
      const gone = keys[keys.findLastIndex((key) => !isBare(key)) + 1];
      yield { material, path: ['layers', at], lasts: between(keys[first]?.date, gone?.date, life) };
    }
  }
  if (part.kind === 'ground') yield* usesOnGround(part, life);
}

/** Each shape of a layer, each building and each group of a crowd has years of its own. The way leads to their record. */
function* usesOnGround({ layers, styles, buildings, crowds }: Ground, life: Life): Generator<Use> {
  for (const [l, { material, shapes }] of layers.entries()) {
    if (material === undefined) continue;
    for (const [s, shape] of shapes.entries()) {
      yield { material, path: ['layers', l, 'shapes', s], lasts: shape.life ?? life };
    }
  }
  const byName = new Map(styles.map((style) => [style.name, style]));
  for (const [b, { style, life: own = life }] of buildings.entries()) {
    const { material, roof } = byName.get(style) ?? {};
    for (const used of new Set([material, roof?.material])) {
      if (used !== undefined) yield { material: used, path: ['buildings', b], lasts: own };
    }
  }
  for (const [c, { material, life: own = life, groups }] of crowds.entries()) {
    if (material === undefined) continue;
    for (const [g, group] of groups.entries()) {
      yield { material, path: ['crowds', c, 'groups', g], lasts: group.life ?? own };
    }
  }
}

function between(start: DateWithDoubt | undefined, end: DateWithDoubt | undefined, life: Life): Life {
  const until = end ?? life.end;
  return { start: start ?? life.start, ...(until && { end: until }) };
}

/** Each sample on the way down lies inside the one before it, and is much smaller. So no way comes back to its start. */
export function* waysLeadDown({ specimens }: Records): Faults {
  const byId = new Map(specimens.map(({ value }) => [value.id, value]));
  for (const held of specimens) {
    const { reach, next } = held.value;
    const inner = next && byId.get(next.specimen);
    if (!next || !inner) continue;
    if (inner.reach * TIMES_SMALLER > reach) {
      const said = `"${inner.id}" reaches ${inner.reach} m, and this reaches ${reach} m. A sample opens inside one that reaches at least ${TIMES_SMALLER} times as far. Correct one of the two, or name another.`;
      yield held.wrong(['next', 'specimen'], said);
    }
    const [x, y, z] = next.at;
    const far = Math.sqrt(x * x + y * y + z * z);
    if (far + inner.reach > reach) {
      const said = `This place lies ${far} m from the middle, and "${inner.id}" reaches ${inner.reach} m round it. This sample ends ${reach} m from its middle. Give a place further in.`;
      yield held.wrong(['next', 'at'], said);
    }
  }
}

/** Only a way down into matter goes by where a surface faces. So something has to say what matter that is. */
export function* facesOfMatter({ things }: Records): Faults {
  for (const held of things) {
    const { place, material = NOTHING } = held.value;
    if (!place || !('ground' in place) || place.faces === undefined || material !== NOTHING) continue;
    const said =
      'This says which way a surface faces, and nothing says what it is made of. Give the "material" of this thing, or leave "faces" out.';
    yield held.wrong(['place', 'faces'], said);
  }
}

/** Some way down leads to every sample. Nobody could ever come to one that no recipe names. */
export function* onSomeWay({ materials, specimens }: Records): Faults {
  const named = new Set([
    ...materials.flatMap(({ value }) => value.states.flatMap(({ sample }) => sample ?? [])),
    ...specimens.flatMap(({ value }) => value.next?.specimen ?? []),
  ]);
  for (const held of specimens) {
    const { id } = held.value;
    if (named.has(id)) continue;
    const said = `No way down leads to "${id}", so nobody could ever see it. Name it as the "sample" of a state of a material, or as the "next" of another specimen.`;
    yield held.wrong(['specimen'], said);
  }
}

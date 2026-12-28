import { type Id, id } from '../names.ts';
import { type Path, read } from '../reading.ts';
import type { FaultInFile, Faults, Held, Records } from './records.ts';

/** No id and no name is given twice, and no thing has two descents. */
export function* oneOfEach(records: Records): Faults {
  const taken = new Map<string, FaultInFile>();
  for (const [held, path, what, otherwise = 'or rename this one'] of namedIn(records)) {
    const first = taken.get(what);
    if (first) {
      const where = `${first.path}:${first.line}`;
      yield held.wrong(path, `There is a ${what} already, in ${where}. Keep one of the two, ${otherwise}.`);
    } else {
      taken.set(what, held.wrong(path, ''));
    }
  }
}

type Named = [held: Held<unknown>, path: Path, what: string, otherwise?: string | undefined];

function* namedIn({
  sources,
  things,
  happenings,
  parts,
  materials,
  specimens,
  descents,
  journeys,
}: Records): Generator<Named> {
  for (const held of [...sources, ...things, ...happenings, ...specimens])
    yield [held, [], `recipe for "${held.value.id}"`];
  for (const held of materials) {
    yield [held, [], `material "${held.value.name}"`, 'and give all its states in it'];
  }
  for (const held of descents) {
    yield [held, [], `descent of "${held.value.of}"`, 'and name all that this came from in it'];
  }
  for (const held of parts) {
    const { kind, name, of } = held.value;
    yield [held, ['name'], `part "${name}" of "${of}"`, ONE_OF_A_THING[kind]];
  }
  for (const held of parts) {
    if (held.value.kind !== 'map on a globe') continue;
    for (const [at, { name }] of held.value.plates.entries()) {
      yield [held, ['plates', at, 'name'], `plate "${name}" of "${held.value.of}"`];
    }
    for (const [at, { name }] of held.value.layers.entries()) {
      yield [held, ['layers', at, 'name'], `layer "${name}" of "${held.value.of}"`];
    }
  }
  for (const held of parts) {
    if (held.value.kind !== 'lines') continue;
    for (const [at, line] of held.value.lines.entries()) {
      if (!('track' in line)) continue;
      const why = 'because a thing goes round on one orbit';
      yield [held, ['lines', at, 'track'], `line for the orbit of "${line.track}"`, why];
    }
  }
  for (const held of happenings) {
    if (held.value.clock) yield [held, ['clock', 'name'], `clock "${held.value.clock.name}"`];
  }
  for (const held of journeys) yield [held, [], `journey "${held.value.name}"`];
}

/** What to do with a second part of a kind of which a thing has only one. */
const ONE_OF_A_THING: Readonly<Record<string, string>> = {
  body: 'and let its phases say how it changes',
  ground: 'and put all that lies on it into that one',
};

/** Each id that a recipe mentions is described, and as what the recipe takes it for. */
export function* described(records: Records): Faults {
  const sorts = new Map<Id, string>();
  for (const { value } of records.specimens) sorts.set(value.id, 'specimen');
  for (const { value } of records.sources) sorts.set(value.id, 'source');
  for (const { value } of records.things) sorts.set(value.id, 'thing');
  for (const { value } of records.happenings) sorts.set(value.id, 'happening');
  for (const held of Object.values(records).flat()) {
    for (const { id, path } of mentionsIn(held.given)) {
      // Its own id describes it. Where another record has taken that id, `oneOfEach` tells.
      if (path.length === 1 && 'id' in held.value && held.value.id === id) continue;
      const field = path.findLast((step) => typeof step === 'string') ?? '';
      const asked = ASKED[field] ?? ['thing'];
      const sort = sorts.get(id);
      if (sort === undefined) {
        yield held.wrong(path, `No recipe here describes "${id}". Correct the id, or add the recipe.`);
      } else if (!asked.includes(sort)) {
        yield held.wrong(path, `"${id}" is a ${sort}. This asks for a ${asked.join(' or a ')}.`);
      }
    }
  }
}

/** What the id in a field belongs to. In every other field it belongs to a thing. */
const ASKED: Readonly<Record<string, readonly string[]>> = {
  source: ['source'],
  happening: ['happening'],
  of: ['thing', 'happening'],
  specimen: ['specimen'],
  sample: ['specimen'],
};

/** Every id in a recipe, wherever it stands, with the way to it. No field is listed here, so none can be forgotten. */
function* mentionsIn(given: unknown, path: Path = []): Generator<{ id: Id; path: Path }> {
  const { value: mentioned } = read(id, given);
  if (mentioned !== undefined) yield { id: mentioned, path };
  if (typeof given !== 'object' || given === null) return;
  const steps = Array.isArray(given) ? given.entries() : Object.entries(given);
  for (const [step, held] of steps) yield* mentionsIn(held, [...path, step]);
}

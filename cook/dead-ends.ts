import type { Faults, Held, Records } from '../contract/fit/records.ts';
import type { Ground } from '../contract/ground.ts';
import type { Material } from '../contract/materials.ts';
import type { Path } from '../contract/reading.ts';
import { NOTHING } from '../contract/things.ts';
import limits from '../limits/limits.json' with { type: 'json' };

/**
 * Whatever a visitor comes to on a ground leads down into what it is made of, and so does what fills a thing by date. So
 * nobody zooms in and comes to an end.
 *
 * A world without a single sample of matter is let be, because nothing in it leads anywhere yet. As soon as there is one,
 * the kit has a plain look for the others too.
 */
export function* noDeadEnds(records: Pick<Records, 'things' | 'parts' | 'materials' | 'specimens'>): Faults {
  const { materials, specimens } = records;
  if (specimens.length === 0) return;
  const known = new Map(materials.map((held) => [held.value.name, held]));
  const reaches = new Map(specimens.map(({ value: { id, reach } }) => [id, reach]));
  const told = new Set<string>();
  for (const { held, whose, path, material, state, isAskedLate } of metIn(records)) {
    const record = material === undefined ? undefined : known.get(material);
    if (!record) {
      yield held.wrong(
        path,
        `Nobody says what ${whose} is made of, so whoever zooms into it comes to an end. Give it a "material".`,
      );
      continue;
    }
    const at = stateIn(record, state);
    const step = record.value.states[at];
    const reach = step?.sample === undefined ? undefined : reaches.get(step.sample);
    if (isAskedLate && reach !== undefined && reach > REACH_AT_MOST) {
      yield held.wrong(
        path,
        `The first sample of the material "${material}" reaches ${reach} m when it is "${step?.name}". What fills a thing is asked for only once the view is ${ASKED_FROM} m wide, so that sample would show all at once. Name one that reaches ${REACH_AT_MOST} m or less.`,
      );
    }
    // A town can have a hundred styles of one brick. That is one fault, and it lies in the record of the brick.
    if (!step || step.sample !== undefined || told.has(`${material} ${step.name}`)) continue;
    told.add(`${material} ${step.name}`);
    yield record.wrong(
      ['states', at],
      `The material "${material}" leads nowhere when it is "${step.name}", so whoever zooms into ${whose} comes to an end. Give this state a "sample". A plain block is enough to begin with.`,
    );
  }
}

const { fromMetres: ASKED_FROM, reachAtMostMetres: REACH_AT_MOST } = limits.pictures.underMiddle;

/** All that leads down in a world, with the recipe that says so. */
function* metIn({ things, parts }: Pick<Records, 'things' | 'parts'>): Generator<MetIn> {
  for (const held of things) {
    const { id, filledWith = [] } = held.value;
    for (const [at, { material, state }] of filledWith.entries()) {
      if (material === NOTHING) continue;
      const met = madeOf('', ['filled with', at], material, state);
      yield { ...met, held, whose: `what fills "${id}"`, isAskedLate: true };
    }
  }
  for (const held of parts) {
    const { value } = held;
    if (value.kind !== 'ground') continue;
    for (const met of metOn(value))
      yield { ...met, held, whose: `${met.what} on the ground of "${value.of}"` };
  }
}

interface MetIn extends Met {
  readonly held: Pick<Held<unknown>, 'wrong'>;
  readonly whose: string;
  /** Whether nobody asks for its samples before a view is quite narrow. */
  readonly isAskedLate?: boolean;
}

/** Where nobody says in which state something is, it is in the first one of its record. */
function stateIn({ value: { states } }: Held<Material>, state: string | undefined): number {
  return state === undefined ? 0 : states.findIndex(({ name }) => name === state);
}

interface Met {
  /** What a person would call it. */
  readonly what: string;
  readonly path: Path;
  readonly material?: string;
  readonly state?: string;
}

/** All that can lie under the middle of a picture on a ground, by its sorts. */
function* metOn({ layers, styles, parts }: Ground): Generator<Met> {
  for (const [at, { name, material, state }] of layers.entries()) {
    yield madeOf(`the layer "${name}"`, ['layers', at], material, state);
  }
  for (const [at, { name, material, state, roof }] of styles.entries()) {
    yield madeOf(`a wall of the style "${name}"`, ['styles', at], material, state);
    yield madeOf(`a roof of the style "${name}"`, ['styles', at, 'roof'], roof.material, roof.state);
  }
  for (const [at, { name, material, state }] of parts.entries()) {
    yield madeOf(`the part "${name}"`, ['parts', at], material, state);
  }
}

function madeOf(what: string, path: Path, material?: string, state?: string): Met {
  return { what, path, ...(material !== undefined && { material }), ...(state !== undefined && { state }) };
}

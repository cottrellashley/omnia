import type { Faults, Held, Records } from '../contract/fit/records.ts';
import type { Ground } from '../contract/ground.ts';
import type { Material } from '../contract/materials.ts';
import type { Path } from '../contract/reading.ts';

/**
 * Whatever a visitor comes to on a ground leads down into what it is made of. So nobody zooms in and comes to an end.
 *
 * A world without a single sample of matter is let be, because nothing in it leads anywhere yet. As soon as there is one,
 * the kit has a plain look for the others too.
 */
export function* noDeadEnds({
  parts,
  materials,
  specimens,
}: Pick<Records, 'parts' | 'materials' | 'specimens'>): Faults {
  if (specimens.length === 0) return;
  const known = new Map(materials.map((held) => [held.value.name, held]));
  const told = new Set<string>();
  for (const held of parts) {
    if (held.value.kind !== 'ground') continue;
    for (const { what, path, material, state } of metOn(held.value)) {
      const whose = `${what} on the ground of "${held.value.of}"`;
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
      // A town can have a hundred styles of one brick. That is one fault, and it lies in the record of the brick.
      if (!step || step.sample !== undefined || told.has(`${material} ${step.name}`)) continue;
      told.add(`${material} ${step.name}`);
      yield record.wrong(
        ['states', at],
        `The material "${material}" leads nowhere when it is "${step.name}", so whoever zooms into ${whose} comes to an end. Give this state a "sample". A plain block is enough to begin with.`,
      );
    }
  }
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

import type { Sureness } from '../../contract/evidence.ts';
import type { Id } from '../../contract/names.ts';
import type { PageLink } from '../../contract/pages.ts';
import type { Specimen } from '../../contract/specimens.ts';
import type { StepDown, WayDown } from '../../contract/way-down.ts';
import type { Block } from '../block.ts';
import { outsideOfSample } from '../specimen/outside.ts';
import type { Directory } from './reader.ts';

/** The page that holds what a specimen is built from. */
export type PageOfSpecimen = (id: Id) => PageLink;

/** What the directory says of a material: the way down from each of its states, in the order of the recipe. */
export function waysDownInto(block: Block, material: string, pageOf: PageOfSpecimen): WayDown[] {
  const { names, states } = block.material(material);
  return states.map(({ name: state, names: own = names, sample }): WayDown => {
    const steps = stepsFrom(block, sample);
    const [first] = steps;
    return {
      state,
      names: own,
      ...(first && { outside: outsideOfSample(first) }),
      steps: steps.map((specimen) => stepDown(specimen, pageOf(specimen.id))),
    };
  });
}

/** The samples from the first one down. Each is much smaller than the one before it, so this ends. */
export function stepsFrom(block: Block, sample: Id | undefined): Specimen[] {
  if (sample === undefined) return [];
  const specimen = block.specimen(sample);
  return [specimen, ...stepsFrom(block, specimen.next?.specimen)];
}

function stepDown(specimen: Specimen, { page, bytes }: PageLink): StepDown {
  const { id, names, shows, reach, top, next, oneBeat, words, pieces } = specimen;
  const isBlock = top !== undefined && pieces.some(({ madeOf }) => madeOf.some((form) => 'block' in form));
  return {
    specimen: id,
    names,
    shows,
    reach,
    ...(top !== undefined && { top }),
    ...(isBlock && { isBlock }),
    ...(next && { next: next.at }),
    ...(oneBeat !== undefined && { oneBeat }),
    sure: surenessOf(specimen),
    words,
    page,
    bytes,
  };
}

/** How sure the pieces of a specimen are. A line without facts speaks for them only where no other line names them. */
function surenessOf({ evidence }: Specimen): Sureness[] {
  const named = evidence.filter(({ facts }) => facts?.includes('pieces'));
  const lines = named.length > 0 ? named : evidence.filter(({ facts }) => facts === undefined);
  return [...new Set(lines.map(({ sure }) => sure))];
}

/** Says of which materials the directory does not tell the ways down, each just as the recipes have it. */
export async function waysUntold(block: Block, directory: Directory): Promise<string[]> {
  const untold: string[] = [];
  for (const part of block.materials) {
    const { value: held, fault } = await directory.read({ holds: 'material', part });
    if (fault !== undefined) {
      untold.push(fault);
      continue;
    }
    // Whether the pages that it names are there is asked elsewhere.
    const links = new Map(held.flatMap(({ steps }) => steps.map((step) => [step.specimen, step] as const)));
    const pageOf = (id: Id) => ({ page: links.get(id)?.page ?? '', bytes: links.get(id)?.bytes ?? 0 });
    const truth = waysDownInto(block, part, pageOf);
    for (const [at, way] of truth.entries()) {
      if (JSON.stringify(held[at]) === JSON.stringify(way)) continue;
      const said = `The page of the material "${part}" does not tell the way down from its state "${way.state}" as the recipes have it.`;
      untold.push(said);
    }
    if (held.length > truth.length) {
      untold.push(`The page of the material "${part}" tells of a state that its recipe does not have.`);
    }
  }
  return untold;
}

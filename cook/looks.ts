import type { Faults, Held, Records } from '../contract/fit/records.ts';
import { inList, type Path } from '../contract/reading.ts';
import { CROWDS } from '../kit/looks/crowds.ts';
import { GROUNDS } from '../kit/looks/grounds.ts';
import { NAMES_OF_LOOKS } from '../kit/looks/names.ts';
import { NAMES_OF_PARTS } from '../kit/looks/parts.ts';

/** Every look and every part that a recipe names is one that the kit has. */
export function namesInTheKit(records: Pick<Records, 'parts' | 'typicalGrounds'>): Faults {
  return [...looksInTheKit(records), ...partsInTheKit(records), ...typicalInTheKit(records)];
}

const COVERS: readonly string[] = GROUNDS.map(({ name }) => name);
const THINGS: readonly string[] = CROWDS.map(({ name }) => name);

/** Every cover and every thing of typical ground is one that the kit draws. */
function typicalInTheKit({ typicalGrounds }: Pick<Records, 'typicalGrounds'>): Faults {
  return typicalGrounds.flatMap((held) => {
    const { covers, things } = held.value;
    const wrong = (field: string, drawn: readonly string[], all: readonly { readonly look: string }[]) => {
      return all.flatMap(({ look }, at) => {
        if (drawn.includes(look)) return [];
        const near = nearTo(look, drawn);
        const maybe = near.length > 0 ? ` Did you mean ${inList(near, 'or')}?` : '';
        const said = `There is no look "${look}" for this.${maybe} The kit has these: ${inList(drawn, 'and')}.`;
        return [held.wrong([field, at, 'look'], said)];
      });
    };
    return [...wrong('covers', COVERS, covers), ...wrong('things', THINGS, things)];
  });
}

/**
 * Every look that a ball or a map names is one that the kit has. The engine shows any other as plain grey ground, and by
 * then nobody can tell why.
 */
function looksInTheKit({ parts }: Pick<Records, 'parts'>): Faults {
  return parts.flatMap((held) => {
    return namedBy(held).flatMap(({ look, path }) => {
      if (NAMES_OF_LOOKS.includes(look)) return [];
      const near = nearTo(look, NAMES_OF_LOOKS);
      const maybe = near.length > 0 ? ` Did you mean ${inList(near, 'or')}?` : '';
      const all = `The kit has these: ${inList(NAMES_OF_LOOKS, 'and')}.`;
      return [
        held.wrong(
          path,
          `There is no look "${look}", so this would show as plain grey ground.${maybe} ${all}`,
        ),
      ];
    });
  });
}

/** Every part that a ground says something of is one that the kit draws. Any other would never be met. */
function partsInTheKit({ parts }: Pick<Records, 'parts'>): Faults {
  return parts.flatMap((held) => {
    if (held.value.kind !== 'ground') return [];
    return held.value.parts.flatMap(({ name }, at) => {
      if (NAMES_OF_PARTS.includes(name)) return [];
      const near = nearTo(name, NAMES_OF_PARTS);
      const maybe = near.length > 0 ? ` Did you mean ${inList(near, 'or')}?` : '';
      const all = `The kit draws these: ${inList(NAMES_OF_PARTS, 'and')}.`;
      const said = `There is no part "${name}", so nobody would ever come to it.${maybe} ${all}`;
      return [held.wrong(['parts', at, 'name'], said)];
    });
  });
}

function namedBy({ value }: Held<Records['parts'][number]['value']>): { look: string; path: Path }[] {
  if (value.kind === 'body')
    return value.phases.map(({ look }, at) => ({ look, path: ['phases', at, 'look'] }));
  if (value.kind === 'map on a globe') {
    return value.layers.map(({ look }, at) => ({ look, path: ['layers', at, 'look'] }));
  }
  return [];
}

/** The names that somebody may have meant by another one: those that share a word with it, or nearly all its letters. */
function nearTo(name: string, names: readonly string[]): string[] {
  const words = name.toLowerCase().split(/[\s_-]+/);
  return names.filter((other) => {
    if (other.split(' ').some((word) => words.includes(word))) return true;
    return lettersApart(name.toLowerCase(), other) <= Math.max(2, Math.floor(other.length / 3));
  });
}

/** How many letters have to be put in, taken out or changed to make one word of another. */
function lettersApart(one: string, other: string): number {
  let row = Array.from({ length: other.length + 1 }, (_, at) => at);
  for (const [down, letter] of [...one].entries()) {
    const next = [down + 1];
    for (const [across, its] of [...other].entries()) {
      const [left = 0, over = 0, both = 0] = [next[across], row[across + 1], row[across]];
      next.push(Math.min(left + 1, over + 1, both + (letter === its ? 0 : 1)));
    }
    row = next;
  }
  return row[other.length] ?? 0;
}

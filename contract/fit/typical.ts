import { perhaps } from '../nearest.ts';
import type { Faults, Records } from './records.ts';

/** Typical ground and a climate belong to a globe. */
export function* onGlobes({ parts, typicalGrounds, climates }: Records): Faults {
  const globes = new Set(parts.flatMap(({ value }) => (value.kind === 'body' ? [value.of] : [])));
  for (const [field, all] of [
    ['typical ground', typicalGrounds],
    ['climate', climates],
  ] as const) {
    for (const held of all) {
      if (globes.has(held.value.of)) continue;
      const said = `"${held.value.of}" is no globe. Name a thing that has a part of the kind "body".`;
      yield held.wrong([field], said);
    }
  }
}

/** Typical towns stand on a kind of typical ground, and their streets are covered with what that ground has. */
export function* onTypicalGround({ typicalGrounds, typicalTowns }: Records): Faults {
  for (const held of typicalTowns) {
    const { of, ground, covers } = held.value;
    const under = typicalGrounds.find(({ value }) => value.of === of)?.value;
    if (!under) {
      const said = `"${of}" has no typical ground, and a town needs some to stand on. Describe that first.`;
      yield held.wrong(['typical towns'], said);
      continue;
    }
    const kinds = under.kinds.map(({ name }) => name);
    const kind = under.kinds.find(({ name }) => name === ground);
    if (!kind) {
      const said = `"${of}" has no kind of ground "${ground}".${perhaps(ground, kinds)}`;
      yield held.wrong(['ground'], said);
    } else if (!kind.on.includes('land')) {
      yield held.wrong(['ground'], 'A town stands on land. Name a kind of ground that lies there.');
    }
    const laid = under.covers.map(({ name }) => name);
    for (const [at, { cover }] of covers.entries()) {
      if (laid.includes(cover)) continue;
      const said = `The ground of "${of}" has no cover "${cover}".${perhaps(cover, laid)}`;
      yield held.wrong(['covers', at, 'cover'], said);
    }
  }
}

/** Typical ground goes by the layers of the maps on its own globe. One that is not there would never say anything. */
export function* underItsMaps({ parts, typicalGrounds }: Records): Faults {
  for (const held of typicalGrounds) {
    const { of, under } = held.value;
    const layers = parts.flatMap(({ value }) => {
      if (value.kind !== 'map on a globe' || value.of !== of) return [];
      return value.layers.map(({ name }) => name);
    });
    for (const [u, { layers: named }] of under.entries()) {
      for (const [at, name] of named.entries()) {
        if (layers.includes(name)) continue;
        const said = `No map of "${of}" has a layer "${name}".${perhaps(name, layers)} Correct the name, or leave it out.`;
        yield held.wrong(['under', u, 'layers', at], said);
      }
    }
  }
}

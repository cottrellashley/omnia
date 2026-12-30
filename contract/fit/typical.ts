import { perhaps } from '../nearest.ts';
import type { Path } from '../reading.ts';
import type { Faults, Records } from './records.ts';

/** Typical ground, a climate and known ground belong to a globe. */
export function* onGlobes({ parts, typicalGrounds, climates, knownGrounds }: Records): Faults {
  const globes = new Set(parts.flatMap(({ value }) => (value.kind === 'body' ? [value.of] : [])));
  for (const [field, all] of [
    ['typical ground', typicalGrounds],
    ['climate', climates],
    ['known ground', knownGrounds],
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
    const { of, ground, grounds, covers } = held.value;
    const under = typicalGrounds.find(({ value }) => value.of === of)?.value;
    if (!under) {
      const said = `"${of}" has no typical ground, and a town needs some to stand on. Describe that first.`;
      yield held.wrong(['typical towns'], said);
      continue;
    }
    const kinds = under.kinds.map(({ name }) => name);
    const named = [
      { name: ground, path: ['ground'] },
      ...grounds.map((other, at) => ({ name: other.ground, path: ['grounds', at, 'ground'] })),
    ];
    for (const { name, path } of named) {
      const kind = under.kinds.find((kind) => kind.name === name);
      if (!kind) {
        const said = `"${of}" has no kind of ground "${name}".${perhaps(name, kinds)}`;
        yield held.wrong(path, said);
      } else if (!kind.on.includes('land')) {
        yield held.wrong(path, 'A town stands on land. Name a kind of ground that lies there.');
      }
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
    const declared = new Set<string>();
    const layers = parts.flatMap(({ value }) => {
      if (value.kind !== 'map on a globe' || value.of !== of) return [];
      return value.layers.map(({ name, surface }) => {
        if (surface) declared.add(name);
        return name;
      });
    });
    for (const [u, { layers: named }] of under.entries()) {
      for (const [at, name] of named.entries()) {
        if (declared.has(name))
          yield held.wrong(
            ['under', u, 'layers', at],
            `The layer "${name}" already declares its surface. Give it only once.`,
          );
        if (layers.includes(name)) continue;
        const said = `No map of "${of}" has a layer "${name}".${perhaps(name, layers)} Correct the name, or leave it out.`;
        yield held.wrong(['under', u, 'layers', at], said);
      }
    }
  }
}

/** Known ground names kinds of typical ground, because only that says what such a ground is like. */
export function* knownKinds({ typicalGrounds, knownGrounds }: Records): Faults {
  for (const held of knownGrounds) {
    const { of, mixes, underIce, used } = held.value;
    const typical = typicalGrounds.find(({ value }) => value.of === of)?.value;
    if (!typical) {
      yield held.wrong(
        ['known ground'],
        `No recipe tells the typical ground of "${of}", so nobody knows what its kinds are like. Write one, or leave this out.`,
      );
      continue;
    }
    const kinds = typical.kinds.map(({ name }) => name);
    const named: [Path, string][] = [
      ...mixes.flatMap((mix, m) =>
        mix.map(({ kind }, at): [Path, string] => [['mixes', m, at, 'kind'], kind]),
      ),
      [['under ice'], underIce],
      ...used.kinds.map((kind, at): [Path, string] => [['used', 'kinds', at], kind]),
      ...used.notOn.map((kind, at): [Path, string] => [['used', 'not on', at], kind]),
    ];
    for (const [at, kind] of named) {
      if (kinds.includes(kind)) continue;
      const said = `The typical ground of "${of}" has no kind "${kind}".${perhaps(kind, kinds)} Correct the name, or add the kind there.`;
      yield held.wrong(at, said);
    }
  }
}

/** The land that people work is laid out by what known ground tells: its uses, and the parts of the world. */
export function* landAsKnown({ typicalGrounds, knownGrounds }: Records): Faults {
  for (const held of typicalGrounds) {
    const { of, land } = held.value;
    if (!land) continue;
    const known = knownGrounds.find(({ value }) => value.of === of)?.value;
    if (!known) {
      const said = `Nobody tells how much of the land of "${of}" people worked. Write its known ground, or leave this out.`;
      yield held.wrong(['land'], said);
      continue;
    }
    const uses = known.used.kinds;
    for (const field of ['farmed', 'grazed'] as const) {
      if (uses.includes(land[field])) continue;
      const said = `The known ground of "${of}" has no use "${land[field]}".${perhaps(land[field], uses)}`;
      yield held.wrong(['land', field], said);
    }
    const all = known.towns?.parts ?? [];
    for (const which of ['villages', 'uses'] as const) {
      for (const [nth, { parts }] of land[which].entries()) {
        for (const [at, part] of parts.entries()) {
          if (all.includes(part)) continue;
          const said = `The known ground of "${of}" has no part of the world "${part}".${perhaps(part, all)}`;
          yield held.wrong(['land', which, nth, 'parts', at], said);
        }
      }
    }
  }
}

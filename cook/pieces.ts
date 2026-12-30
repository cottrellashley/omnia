import { createHash } from 'node:crypto';
import type { Id } from '../contract/names.ts';
import type { MapKey, MapLayer, MapOnGlobe, Part } from '../contract/parts.ts';
import { nanosecondsInDigits } from '../contract/time/dates.ts';
import type { World } from '../contract/world.ts';
import { type Block, blockOf, type MapInBlock } from './block.ts';

/*
 * The pieces that recipes are made of, each with a name in words. Whatever the cook makes says which of them it was
 * made from. So it can be told which pages a change in a recipe can reach, and which it cannot.
 *
 * A piece is one field of one recipe. The layers of a map are cut up in the same way, and so are the keys of a layer.
 * What a thing has, such as its children, is written in the recipes of others, so it is a piece as well.
 */

export function calledRelease(): string {
  return 'release';
}

export function calledThing(id: Id): string {
  return `thing ${id}`;
}

export function calledHappening(id: Id): string {
  return `happening ${id}`;
}

/** A thing has one ground, and the map of what covers it goes by the same name. So the two are called by other words. */
export function calledPart({ kind, name, of }: Part): string {
  return kind === 'ground' ? `the ground of ${of}` : `part "${name}" of ${of}`;
}

export function calledLayer(map: MapOnGlobe, { name }: MapLayer): string {
  return `${calledPart(map)}, layer "${name}"`;
}

export function calledKey(map: MapOnGlobe, layer: MapLayer, { date }: MapKey): string {
  const from = date ? `from day ${date.date.day} and ${nanosecondsInDigits(date.date)} ns` : 'from the start';
  return `${calledLayer(map, layer)}, ${from}`;
}

export function calledDescent(of: Id): string {
  return `what ${of} came from`;
}

export function calledMaterial(name: string): string {
  return `material "${name}"`;
}

export function calledTypical(of: Id): string {
  return `the typical ground of ${of}`;
}

export function calledClimate(of: Id): string {
  return `the climate of ${of}`;
}

export function calledKnown(of: Id): string {
  return `the known ground of ${of}`;
}

export function calledSpecimen(id: Id): string {
  return `specimen ${id}`;
}

export function ofOrbit(of: Id): string {
  return `how the orbit of ${of} is drawn`;
}

export function ofWhat(
  of: Id,
  what:
    | 'children'
    | 'ball'
    | 'matter'
    | 'catalogue'
    | 'maps'
    | 'ground'
    | 'typical ground'
    | 'climate'
    | 'known ground',
): string {
  return `which ${what} ${of} has`;
}

export function ofAll(what: 'things' | 'happenings' | 'materials' | 'specimens'): string {
  return `which ${what} there are`;
}

/** Only one thing has no parent, so this rests on the parents of all. */
export const WHICH_ROOT = 'which thing is the root of the tree';

/** The names of some fields of a recipe. */
export function fieldsIn<Recipe extends object>(
  called: string,
  ...fields: readonly (keyof Recipe & string)[]
): string[] {
  return fields.map((field) => `${called}: ${field}`);
}

/**
 * What a layer shows from one of its keys up to the next: its outlines, and in a layer that grows those that they are
 * on their way to. The name of a key holds its date, so another date counts as another key.
 */
export function ofStretch(map: MapOnGlobe, layer: MapLayer, at: number): string[] {
  const [key, next] = [layer.keys[at], layer.keys[at + 1]];
  const shapesOf = (key: MapKey) => fieldsIn<MapKey>(calledKey(map, layer, key), 'shapes');
  return [
    ...fieldsIn<MapLayer>(calledLayer(map, layer), 'change'),
    ...(key ? shapesOf(key) : []),
    ...(layer.change === 'grows' && key ? [`${calledKey(map, layer, key)}: ${NEXT_KEY}`] : []),
    ...(layer.change === 'grows' && next ? shapesOf(next) : []),
  ];
}

/** Which key of its layer follows another. One that is put between two, or taken out, changes the way that goes past. */
const NEXT_KEY = 'which key comes next';

/** Which fields a recipe has at all. */
export const FIELDS = 'fields';

/** A hash of every piece of a world, by the name of the piece. */
export function piecesOf(world: World): Readonly<Record<string, string>> {
  const block = blockOf(world);
  return Object.fromEntries([
    ...fieldsOf(calledRelease(), block.release),
    [WHICH_ROOT, hashOf(block.root)],
    [ofAll('things'), hashOf(block.things)],
    [ofAll('happenings'), hashOf(block.happenings.map(({ id }) => id))],
    [ofAll('materials'), hashOf(block.materials)],
    [ofAll('specimens'), hashOf(block.specimens)],
    ...block.things.flatMap((id) => ofThing(block, id)),
    ...world.parts.flatMap((part) => {
      return part.kind === 'map on a globe' ? [] : fieldsOf(calledPart(part), part);
    }),
    ...world.happenings.flatMap((happening) => fieldsOf(calledHappening(happening.id), happening)),
    ...world.materials.flatMap((material) => fieldsOf(calledMaterial(material.name), material)),
    ...world.specimens.flatMap((specimen) => fieldsOf(calledSpecimen(specimen.id), specimen)),
    ...world.descents.flatMap((descent) => fieldsOf(calledDescent(descent.of), descent)),
    ...world.journeys.flatMap((journey) => fieldsOf(`journey "${journey.name}"`, journey)),
    ...world.typicalGrounds.flatMap((ground) =>
      fieldsOf(calledTypical(ground.of), block.typical(ground.of) ?? ground),
    ),
    ...world.climates.flatMap((climate) => fieldsOf(calledClimate(climate.of), climate)),
    ...world.knownGrounds.flatMap((ground) => fieldsOf(calledKnown(ground.of), ground)),
    ...world.sources.flatMap((source) => fieldsOf(`source ${source.id}`, source)),
  ]);
}

type Named = readonly [piece: string, hash: string];

function ofThing(block: Block, id: Id): Named[] {
  const orbit = block.orbit(id);
  return [
    ...fieldsOf(calledThing(id), block.thing(id)),
    [ofWhat(id, 'children'), hashOf(block.children(id))],
    [ofWhat(id, 'ball'), hashOf(block.ball(id)?.name ?? '')],
    [ofWhat(id, 'maps'), hashOf(block.maps(id).map(({ name }) => name))],
    [ofWhat(id, 'ground'), hashOf(block.ground(id)?.name ?? '')],
    [ofWhat(id, 'matter'), hashOf(block.matter(id).map(({ name }) => name))],
    [ofWhat(id, 'catalogue'), hashOf(block.catalogue(id)?.name ?? '')],
    [ofWhat(id, 'typical ground'), hashOf(block.typical(id)?.of ?? '')],
    [ofWhat(id, 'climate'), hashOf(block.climate(id)?.of ?? '')],
    [ofWhat(id, 'known ground'), hashOf(block.known(id)?.of ?? '')],
    ...(orbit ? [[ofOrbit(id), hashOf(orbit)] as const] : []),
    ...block.maps(id).flatMap(ofMap),
  ];
}

function ofMap(map: MapInBlock): Named[] {
  const { layers, ...rest } = map;
  return [
    ...fieldsOf(calledPart(map), { ...rest, layers: layers.map(({ name }) => name) }),
    ...layers.flatMap((layer) => {
      const { keys, ...fields } = layer;
      return [
        ...fieldsOf(calledLayer(map, layer), {
          ...fields,
          keys: keys.map(({ date }) => date ?? 'the start'),
        }),
        ...keys.flatMap((key, at): Named[] => {
          const called = calledKey(map, layer, key);
          return [...fieldsOf(called, key), [`${called}: ${NEXT_KEY}`, hashOf(keys[at + 1]?.date ?? 'none')]];
        }),
      ];
    }),
  ];
}

function fieldsOf(called: string, recipe: object): Named[] {
  return [
    [`${called}: ${FIELDS}`, hashOf(Object.keys(recipe))],
    ...Object.entries(recipe).map(([field, value]): Named => [`${called}: ${field}`, hashOf(value)]),
  ];
}

/** The pieces that two worlds do not share: those that were changed, added or taken out. */
export function changedPieces(
  before: Readonly<Record<string, string>>,
  after: Readonly<Record<string, string>>,
): string[] {
  const all = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...all].filter((piece) => before[piece] !== after[piece]).sort();
}

/** A hash of plain data. A long list goes in part by part, because a whole city is longer than any one text can be. */
export function hashOf(value: unknown): string {
  const hash = createHash('sha256');
  if (!Array.isArray(value) || value.length <= IN_ONE_GO) {
    return hash.update(JSON.stringify(value)).digest('hex');
  }
  for (let from = 0; from < value.length; from += IN_ONE_GO) {
    const part = JSON.stringify(value.slice(from, from + IN_ONE_GO));
    hash.update(from === 0 ? '[' : ',').update(part.slice(1, -1));
  }
  return hash.update(']').digest('hex');
}

/** So many entries of a list become one text. The hash is the same as that of the whole list in one. */
const IN_ONE_GO = 4096;

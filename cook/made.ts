import type { Block, MapInBlock } from './block.ts';
import {
  calledClimate,
  calledDescent,
  calledHappening,
  calledKey,
  calledKnown,
  calledLayer,
  calledMaterial,
  calledPart,
  calledRelease,
  calledSpecimen,
  calledThing,
  calledTypical,
  FIELDS,
  ofAll,
  ofOrbit,
  ofWhat,
  WHICH_ROOT,
} from './pieces.ts';

/** Something that the cook made, with the names of all that it was made from: pieces of recipes, and other pages. */
export interface Made<Value> {
  readonly value: Value;
  readonly from: readonly string[];
}

/**
 * Makes something out of a block, and tells every piece of the recipes that was read for it. It is the reading itself
 * that writes them down, so none can be forgotten. What was looked for and is not there is told as well, because the
 * thing would come out otherwise if it were.
 */
export function madeFrom<Value>(block: Block, make: (block: Block) => Value): Made<Value> {
  const read = new Set<string>();
  const ask = <Answer>(piece: string, answer: Answer): Answer => {
    read.add(piece);
    return answer;
  };
  const noted: Block = {
    release: noting(calledRelease(), block.release, read),
    get root() {
      return ask(WHICH_ROOT, block.root);
    },
    get things() {
      return ask(ofAll('things'), block.things);
    },
    get happenings() {
      const happenings = ask(ofAll('happenings'), block.happenings);
      return happenings.map((happening) => noting(calledHappening(happening.id), happening, read));
    },
    thing: (id) => noting(calledThing(id), block.thing(id), read),
    children: (of) => ask(ofWhat(of, 'children'), block.children(of)),
    ball(of) {
      const ball = ask(ofWhat(of, 'ball'), block.ball(of));
      return ball && noting(calledPart(ball), ball, read);
    },
    matter(of) {
      const matter = ask(ofWhat(of, 'matter'), block.matter(of));
      return matter.map((part) => noting(calledPart(part), part, read));
    },
    catalogue(of) {
      const catalogue = ask(ofWhat(of, 'catalogue'), block.catalogue(of));
      return catalogue && noting(calledPart(catalogue), catalogue, read);
    },
    maps: (of) => ask(ofWhat(of, 'maps'), block.maps(of)).map((map) => notingMap(map, read)),
    ground(of) {
      const ground = ask(ofWhat(of, 'ground'), block.ground(of));
      return ground && noting(calledPart(ground), ground, read);
    },
    origins: (of) => ask(`${calledDescent(of)}: from`, block.origins(of)),
    typical(of) {
      const typical = ask(ofWhat(of, 'typical ground'), block.typical(of));
      return typical && noting(calledTypical(of), typical, read);
    },
    climate(of) {
      const climate = ask(ofWhat(of, 'climate'), block.climate(of));
      return climate && noting(calledClimate(of), climate, read);
    },
    known(of) {
      const known = ask(ofWhat(of, 'known ground'), block.known(of));
      return known && noting(calledKnown(of), known, read);
    },
    orbit: (of) => ask(ofOrbit(of), block.orbit(of)),
    get materials() {
      return ask(ofAll('materials'), block.materials);
    },
    get specimens() {
      return ask(ofAll('specimens'), block.specimens);
    },
    material: (name) => noting(calledMaterial(name), block.material(name), read),
    specimen: (id) => noting(calledSpecimen(id), block.specimen(id), read),
  };
  // Writing it out reads whatever has not been read yet, and leaves plain data.
  const value = JSON.parse(JSON.stringify(make(noted))) as Value;
  return { value, from: [...read] };
}

/** The same recipe. Whoever reads a field of it leaves the name of that piece behind, whether the field is there or not. */
function noting<Recipe extends object>(called: string, recipe: Recipe, read: Set<string>): Recipe {
  return new Proxy(recipe, {
    get(held, field) {
      read.add(`${called}: ${String(field)}`);
      return Reflect.get(held, field);
    },
    has(held, field) {
      read.add(`${called}: ${String(field)}`);
      return Reflect.has(held, field);
    },
    ownKeys(held) {
      read.add(`${called}: ${FIELDS}`);
      return Reflect.ownKeys(held);
    },
  });
}

/** The same map. Its layers and their keys are noted one by one. */
function notingMap(map: MapInBlock, read: Set<string>): MapInBlock {
  const layers = map.layers.map((layer) => {
    const keys = layer.keys.map((key) => noting(calledKey(map, layer, key), key, read));
    return noting(calledLayer(map, layer), { ...layer, keys }, read);
  });
  return noting(calledPart(map), { ...map, layers }, read);
}

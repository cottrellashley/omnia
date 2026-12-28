import { expect, test } from 'vitest';
import type { Thing } from '../../contract/things.ts';
import { blockOf } from '../../cook/block.ts';
import { madeFrom } from '../../cook/made.ts';
import { outsideOf } from '../../cook/outside/outside.ts';
import { changedPieces, hashOf, piecesOf } from '../../cook/pieces.ts';
import { tinyWorld } from '../worlds/worlds.ts';

const block = blockOf(tinyWorld('one'));

test('what is made says every piece of the recipes that was read for it, and no other', () => {
  const { value, from } = madeFrom(block, (block) => ({ rank: block.thing('block:one/moon').rank }));
  expect(value).toEqual({ rank: 85 });
  expect(from).toEqual(['thing block:one/moon: rank']);
});

test('it also says what was looked for and is not there', () => {
  const { from } = madeFrom(block, (block) => [
    block.thing('block:one/moon').material,
    block.ball('block:one/town')?.phases,
    block.origins('block:one/home'),
    block.orbit('block:one/town'),
    'place' in block.thing(block.root),
  ]);
  expect(from).toEqual([
    'thing block:one/moon: material',
    'which ball block:one/town has',
    'what block:one/home came from: from',
    'how the orbit of block:one/town is drawn',
    'which thing is the root of the tree',
    'thing block:one/all: place',
  ]);
});

test('whoever takes all of a recipe rests on which fields it has', () => {
  const { from } = madeFrom(block, ({ release }) => ({ ...release }));
  expect(from).toContain('release: fields');
  expect(from).toContain('release: ruler');
  const world = tinyWorld('one');
  const things = world.things.map((thing) =>
    thing.id === 'block:one/moon' ? { ...thing, material: 'rock' } : thing,
  );
  expect(changedPieces(piecesOf(world), piecesOf({ ...world, things }))).toEqual([
    'thing block:one/moon: fields',
    'thing block:one/moon: material',
  ]);
});

test('the layers of a map and their keys are told apart', () => {
  const { from } = madeFrom(block, (block) => block.maps('block:one/home')[0]?.layers[1]?.keys[0]?.shapes);
  expect(from).toEqual([
    'which maps block:one/home has',
    'part "map" of block:one/home: layers',
    'part "map" of block:one/home, layer "ice": keys',
    'part "map" of block:one/home, layer "ice", from day -44559402 and 0 ns: shapes',
  ]);
});

test('an outside rests on the outlines of every key, because its circles go round all of them', () => {
  const { from } = madeFrom(block, (block) => outsideOf(block, 'block:one/home'));
  const layers = block.maps('block:one/home').flatMap(({ layers }) => layers);
  for (const { name } of layers) {
    expect(from).toContain(`part "map" of block:one/home, layer "${name}": carriers`);
    expect(from).toContain(`part "map" of block:one/home, layer "${name}": keys`);
  }
  const keys = layers.flatMap(({ keys }) => keys);
  expect(from.filter((piece) => piece.endsWith(': shapes'))).toHaveLength(keys.length);
});

test('every field that a recipe has can be told apart from the others', () => {
  const world = tinyWorld('one');
  const pieces = piecesOf(world);
  for (const thing of world.things) {
    for (const field of Object.keys(thing) as (keyof Thing)[]) {
      const { from } = madeFrom(block, (block) => ({ [field]: block.thing(thing.id)[field] }));
      expect(from).toEqual([`thing ${thing.id}: ${field}`]);
      expect(pieces[from[0] ?? '']).toBe(hashOf(thing[field]));
    }
  }
});

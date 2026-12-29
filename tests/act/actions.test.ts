import { expect, test } from 'vitest';
import { read } from '../../contract/reading.ts';
import { type Action, action } from '../../engine/act/actions.ts';
import { tinyWorld } from '../worlds/worlds.ts';

/* What comes from outside as an action: sound ones as they are, and all others refused in words. */

const VIEW = tinyWorld('one').release.firstView;
const PLACE = { on: 'block:one/home', at: [-72.5, 13], width: 4000 } as const;

const SOUND: readonly Action[] = [
  { open: VIEW },
  { layers: [] },
  { layers: ['borders', 'paths'] },
  { zoom: 0.5 },
  { zoom: 0.5, at: [0.1, -0.25] },
  { turn: [0.1, -0.25] },
  { choose: 'block:one/home' },
  { date: { day: -1_000_000, nanoseconds: 5 } },
  { date: { day: -1_000_000, nanoseconds: 5 }, doubt: { days: 300, nanoseconds: 7 } },
  { pace: { days: 0, nanoseconds: 1_000_000_000 } },
  { pace: { days: -365, nanoseconds: 0 } },
  { pace: 'flow' },
  { glide: { zoom: 2 } },
  { glide: { zoom: 2, at: [0.1, -0.25] } },
  { glide: { turn: [0, 0.5] } },
  { glide: { pace: 'flow back' } },
  { pick: 'block:one/home' },
  { pick: 'nothing' },
  { fly: { to: 'block:one/home' } },
  { fly: { width: 1e9 } },
  { find: 'Énée' },
  { find: '' },
  { fly: { spot: { at: [0.1, -0.25], width: 28 } } },
  { fly: { to: 'block:one/home', width: 1200 } },
  { fly: { place: PLACE } },
  { date: { day: -1_000_000, nanoseconds: 5 }, doubt: { days: 1, nanoseconds: 0 }, over: PLACE },
];

test.for(SOUND.map((sound) => [Object.keys(sound)[0], sound] as const))(
  'an action to %s is read as it is, also out of a file',
  ([, sound]) => {
    expect(read(action, sound)).toEqual({ value: sound });
    expect(read(action, JSON.parse(JSON.stringify(sound)))).toEqual({ value: sound });
  },
);

test('the layers of an action come out in the same order as in a link', () => {
  expect(read(action, { layers: [' paths ', 'borders'] })).toEqual({
    value: { layers: ['borders', 'paths'] },
  });
});

test.for([
  {
    given: 5,
    path: [],
    said: 'What was given is 5. Give a record with "open", "layers", "zoom", "turn", "pace", "choose", "date", "glide", "pick", "fly" or "find".',
  },
  {
    given: { layers: 'borders' },
    path: ['layers'],
    said: '"layers" is "borders". Give a list.',
  },
  {
    given: { layers: ['borders', 'borders'] },
    path: ['layers', 1],
    said: '"borders" is given twice here. Keep one of the two.',
  },
  {
    given: { layers: ['block:one/home'] },
    path: ['layers', 0],
    said: 'Number 1 of "layers" is "block:one/home". Give a name, in letters, digits, spaces, dots and hyphens.',
  },
  {
    given: { find: 7 },
    path: ['find'],
    said: '"find" is 7. Give what was typed, up to 200 letters. It may be empty.',
  },
  {
    given: { fly: 1 },
    path: ['fly'],
    said: '"fly" is 1. Give a record with "to", "width", "spot" or "place".',
  },
  {
    given: { fly: { to: 'home' } },
    path: ['fly', 'to'],
    said: '"to" is "home". Give an id: "block:" and then letters, digits, dots, hyphens and slashes, with no space.',
  },
  {
    given: { fly: { width: 0 } },
    path: ['fly', 'width'],
    said: '"width" is 0. Give metres, more than 0.',
  },
  {
    given: { fly: { spot: { at: [1], width: 28 } } },
    path: ['fly', 'spot', 'at'],
    said: '"at" is [1]. Give two lengths [to the right, upward], in widths of the picture.',
  },
  {
    given: { fly: { place: { ...PLACE, at: [-72.5, 130] } } },
    path: ['fly', 'place', 'at'],
    said: '"at" is [-72.5,130]. Give [longitude, latitude] in degrees, from -180 to 180 and from -90 to 90.',
  },
  {
    given: { zoom: 2, at: 0.5 },
    path: ['at'],
    said: '"at" is 0.5. Give two lengths [to the right, upward], in widths of the picture.',
  },
  {
    given: { glide: { choose: 'block:one/home' } },
    path: ['glide'],
    said: '"glide" is {"choose":"block:one/home"}. Give a record with "zoom", "turn" or "pace".',
  },
  {
    given: { zoom: 2, pace: { days: 1, nanoseconds: 0 } },
    path: ['pace'],
    said: 'There is no "pace" here. The fields are "zoom" and "at".',
  },
  {
    given: { zoom: 0 },
    path: ['zoom'],
    said: '"zoom" is 0. Give how many times as wide the picture is to be, more than 0.',
  },
  {
    given: { zoom: Number.POSITIVE_INFINITY },
    path: ['zoom'],
    said: '"zoom" is Infinity. Give how many times as wide the picture is to be, more than 0.',
  },
  {
    given: { turn: [1] },
    path: ['turn'],
    said: '"turn" is [1]. Give two lengths [to the right, upward], in widths of the picture.',
  },
  {
    given: { turn: [1, 2, 3] },
    path: ['turn'],
    said: '"turn" is [1,2,3]. Give two lengths [to the right, upward], in widths of the picture.',
  },
  {
    given: { turn: [Number.NaN, 0] },
    path: ['turn'],
    said: '"turn" is [null,0]. Give two lengths [to the right, upward], in widths of the picture.',
  },
  {
    given: { choose: 'home' },
    path: ['choose'],
    said: '"choose" is "home". Give an id: "block:" and then letters, digits, dots, hyphens and slashes, with no space.',
  },
  {
    given: { pace: { days: 0.5, nanoseconds: 0 } },
    path: ['pace', 'days'],
    said: '"days" is 0.5. Give a whole number.',
  },
  {
    given: { open: { ...VIEW, width: 0 } },
    path: ['open', 'width'],
    said: '"width" is 0. Give metres, more than 0.',
  },
])('$given is refused in words', ({ given, path, said }) => {
  expect(read(action, given)).toEqual({ faults: [{ path, said }] });
});

test('a date that cannot be is refused in words', () => {
  const { faults } = read(action, { date: { day: 0.5, nanoseconds: 0 } });
  expect(faults).toMatchObject([{ path: ['date'] }]);
});

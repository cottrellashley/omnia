import { expect, test } from 'vitest';
import { asTyped, type TileEntry, tileEntry, tilesByKey } from '../../contract/directory.ts';
import { read } from '../../contract/reading.ts';

const HASH = '0123456789abcdef'.repeat(2);
const TOP = { face: 4, level: 4, x: 15, y: 2 };

const ENTRY: TileEntry = {
  layer: 'land',
  plate: 'north',
  tile: TOP,
  halved: 0,
  cuts: [
    { from: { day: -900, nanoseconds: 0 }, page: HASH, bytes: 20_480 },
    { from: { day: -20, nanoseconds: 1 }, blends: true, whole: true },
    { from: { day: 3, nanoseconds: 0 }, nothing: true },
  ],
  end: { day: 12, nanoseconds: 5 },
};

test('what the directory says of a tile comes back as it was written', () => {
  expect(read(tileEntry, JSON.parse(JSON.stringify(ENTRY)))).toEqual({ value: ENTRY });
});

test('a level in time that a page leaves out is as the one before it', () => {
  const other = { face: 4, level: 4, x: 14, y: 2 };
  const entries: TileEntry[] = [
    ENTRY,
    { ...ENTRY, halved: 2 },
    { ...ENTRY, tile: other },
    { ...ENTRY, plate: 'south' },
  ];
  const find = tilesByKey(entries);
  const at = (tile: TileEntry['tile'], halved: number, plate = 'north') => {
    return entries.indexOf(find({ layer: 'land', plate, tile, halved }) as TileEntry);
  };
  expect([0, 1, 2, 9].map((halved) => at(TOP, halved))).toEqual([0, 0, 1, 1]);
  expect([0, 9].map((halved) => at(other, halved))).toEqual([2, 2]);
  expect(at(TOP, 5, 'south')).toBe(3);
  // Another plate, another layer and any other tile are in no entry here.
  expect(at(TOP, 0, 'west')).toBe(-1);
  expect(find({ layer: 'ice', tile: TOP, halved: 0 })).toBeUndefined();
  for (const tile of [
    { ...TOP, face: 3 },
    { ...TOP, level: 5 },
    { ...TOP, y: 3 },
  ]) {
    expect(find({ layer: 'land', plate: 'north', tile, halved: 0 })).toBeUndefined();
  }
});

test.for([
  ['Énée', 'enee'],
  ['İstanbul', 'istanbul'],
  ['ΣΆΜΟΣ', 'σαμος'],
  ['Королёв', 'королев'],
  ['ﬁnal №5', 'final no5'],
  // The marks that these are written with are letters to whoever reads them, and stay.
  ['सूखा', 'सूखा'],
  ['ที่', 'ที่'],
  // Letters with a stroke, and two letters written as one. None of them comes apart into a letter and an accent.
  ['Łódź', 'lodz'],
  ['Tromsø', 'tromso'],
  ['Đà Nẵng', 'da nang'],
  ['Ħamrun', 'hamrun'],
  ['Diyarbakır', 'diyarbakir'],
  ['İzmir', 'izmir'],
  ['Straße', 'strasse'],
  ['STRASSE', 'straße'],
  ['Æthelred', 'aethelred'],
  ['Œuvre', 'oeuvre'],
  ['Þingvellir', 'thingvellir'],
  ['Ísafjörður', 'isafjordur'],
  ['Ŋamɛ', 'name'],
  ['Ɗan Ƙasa', 'dan kasa'],
  // The last letter of a word has a form of its own.
  ['Ὀδυσσεύς', 'οδυσσευσ'],
  ['Ὀδυσσεύς', 'ΟΔΥΣΣΕΥΣ'],
  // Points that say how a word sounds are left out in most writing.
  ['שָׁלוֹם', 'שלום'],
  ['أُحُد', 'احد'],
  // A phone writes a curly apostrophe and a long dash where a computer writes the plain ones.
  ["Xi'an", 'xi’an'],
  ['Nukuʻalofa', "nuku'alofa"],
  ['Bosnia–Herzegovina', 'bosnia-herzegovina'],
] as const)('"%s" is found by whoever types "%s"', ([name, typed]) => {
  expect(asTyped(name)).toBe(asTyped(typed));
  expect(asTyped(asTyped(name))).toBe(asTyped(name));
});

test('two names that differ in a letter are typed otherwise', () => {
  const names = [
    'Énée',
    'Enna',
    'सूखा',
    'सख',
    '兄',
    '弟',
    '하나',
    '한',
    'половина',
    'половине',
    'سلام',
    'سلم',
  ];
  expect(new Set(names.map(asTyped)).size).toBe(names.length);
});

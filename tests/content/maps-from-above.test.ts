import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from 'vitest';
import { parseAllDocuments } from 'yaml';
import { GUTTER } from '../../contract/grids.ts';
import { ACROSS_COLOUR, fromFolded } from '../../contract/pictures.ts';
import { type Direction, FACES, TILE_PIXELS } from '../../contract/tiles.ts';
import { tilesInFolded } from '../../cook/map/folded.ts';

/*
 * The maps of the planets and moons lie the right way round. One that is turned, mirrored or stood on its head looks as
 * good as the right one. So each is held against places that anybody can look up on a map: east longitude first, and
 * then latitude, in degrees.
 */

const FOLDER = resolve(import.meta.dirname, '../../content/cosmos');
/** Each sheet of this level is a whole face, two tiles across. */
const [LEVEL, SIDE] = [1, 2] as const;

/** What a recipe says of a sheet, as far as it is needed here. */
interface SheetTold {
  readonly face: number;
  readonly level: number;
  readonly folded: string;
}

/** Red, green, blue and the shore of a map at a place, from 0 to 255: the mean over so many pixels each way round it. */
function mapOf(body: string, wide = 2): (lon: number, lat: number) => readonly number[] {
  const recipe = parseAllDocuments(readFileSync(resolve(FOLDER, `${body}.yaml`), 'utf8'));
  const { sheets = [] } = recipe.map((one) => one.toJS()?.picture).find((one) => one) ?? {};
  const faces = new Map(
    (sheets as readonly SheetTold[])
      .filter(({ level }) => level === LEVEL)
      .map(({ face, folded }) => {
        const { value = [] } = tilesInFolded(
          new Uint8Array(readFileSync(resolve(FOLDER, folded))),
          SIDE ** 2,
        );
        return [face, value.map((tile) => fromFolded(tile).value?.colour ?? new Uint8Array())];
      }),
  );
  return (lon, lat) => {
    const { face, right, down } = placeOn(lon, lat);
    const [column, row] = [right, down].map((share) => Math.min(SIDE - 1, Math.floor(share * SIDE))) as [
      number,
      number,
    ];
    const tile = faces.get(face)?.[row * SIDE + column] ?? new Uint8Array();
    const pixel = (share: number, at: number) => GUTTER + Math.floor((share * SIDE - at) * TILE_PIXELS);
    const sum = [0, 0, 0, 0];
    for (let y = -wide; y <= wide; y += 1) {
      for (let x = -wide; x <= wide; x += 1) {
        const at = (pixel(down, row) + y) * ACROSS_COLOUR + pixel(right, column) + x;
        for (const part of [0, 1, 2, 3]) sum[part] = (sum[part] as number) + (tile[4 * at + part] as number);
      }
    }
    return sum.map((part) => part / (2 * wide + 1) ** 2);
  };
}

/** The face that a place lies on, and how far it is from its left edge and from its top, as shares of it. */
function placeOn(lon: number, lat: number) {
  const [east, north] = [(lon * Math.PI) / 180, (lat * Math.PI) / 180];
  const way = [Math.cos(north) * Math.cos(east), Math.cos(north) * Math.sin(east), Math.sin(north)] as const;
  const along = (axis: Direction) => axis[0] * way[0] + axis[1] * way[1] + axis[2] * way[2];
  const nearest = FACES.reduce((best, face) => (along(face.middle) > along(best.middle) ? face : best));
  const share = (axis: Direction) => 0.5 + Math.atan(along(axis) / along(nearest.middle)) / (Math.PI / 2);
  return { face: FACES.indexOf(nearest), right: share(nearest.right), down: 1 - share(nearest.up) };
}

const light = ([red = 0, green = 0, blue = 0]: readonly number[]) => (red + green + blue) / 3;

test('the seas of the Moon are dark, and the rays of its young craters bright', () => {
  const at = mapOf('moon');
  const seas = {
    'Mare Crisium': [59, 17],
    'Mare Tranquillitatis': [31, 9],
    'Oceanus Procellarum': [-57, 18],
  };
  const bright = { Tycho: [-11, -43], 'the far side': [-150, 10], 'the southern high ground': [15, -30] };
  for (const [sea, [lon = 0, lat = 0]] of Object.entries(seas)) {
    for (const [high, [east = 0, north = 0]] of Object.entries(bright)) {
      expect(light(at(lon, lat)), `${sea} beside ${high}`).toBeLessThan(light(at(east, north)) - 20);
    }
  }
});

test('Mars has its dark plain, its pale basin and its white north', () => {
  const at = mapOf('mars');
  const [syrtis, arabia, hellas] = [at(69, 9), at(25, 22), at(70, -43)];
  expect(light(syrtis)).toBeLessThan(light(arabia) - 25);
  expect(light(syrtis)).toBeLessThan(light(hellas) - 25);
  expect(light(at(0, 87))).toBeGreaterThan(light(arabia) + 50);
  const [red = 0, , blue = 0] = arabia;
  expect(red).toBeGreaterThan(blue + 50);
});

test('Mercury has the rays of Kuiper and of Hokusai', () => {
  const at = mapOf('mercury');
  const plain = light(at(-31, 25));
  expect(light(at(-31, -11))).toBeGreaterThan(plain + 25);
  expect(light(at(17, 58))).toBeGreaterThan(plain + 10);
});

test('Jupiter has its spot south of the equator, and a dark belt on each side of it', () => {
  const at = mapOf('jupiter');
  const redness = ([red = 0, , blue = 0]: readonly number[]) => red - blue;
  const middle = Array.from({ length: 36 }, (_, step) => light(at(10 * step - 180, 0)));
  const mean = (lat: number) => {
    return (
      Array.from({ length: 36 }, (_, step) => light(at(10 * step - 180, lat))).reduce((a, b) => a + b) / 36
    );
  };
  const zone = middle.reduce((a, b) => a + b) / 36;
  expect(mean(14)).toBeLessThan(zone - 15);
  expect(mean(-12)).toBeLessThan(zone - 15);
  // The spot is the reddest place at its latitude.
  const round = Array.from({ length: 72 }, (_, step) => redness(at(5 * step - 180, -21)));
  expect(redness(at(-48, -21))).toBeGreaterThan(Math.max(...round) - 12);
});

test('the Earth has its deserts, its forests and its ice where they are', () => {
  const at = mapOf('earth');
  const places = {
    Sahara: at(5, 24),
    Amazon: at(-63, -4),
    Congo: at(22, 0),
    Australia: at(130, -24),
    Greenland: at(-41, 73),
    'the South Pole': at(0, -89),
    Antarctica: at(100, -75),
  };
  for (const forest of ['Amazon', 'Congo'] as const) {
    const [red = 0, green = 0] = places[forest];
    expect(green, forest).toBeGreaterThan(red);
    for (const bright of ['Sahara', 'Australia'] as const) {
      expect(light(places[forest]), `${forest} beside ${bright}`).toBeLessThan(light(places[bright]) - 30);
    }
  }
  for (const [ice, colour] of Object.entries(places).slice(4)) {
    expect(light(colour), ice).toBeGreaterThan(light(places.Sahara) + 30);
  }
  const [red = 0, , blue = 0] = places.Australia;
  expect(red).toBeGreaterThan(blue + 40);
});

test('the Earth has its land and its sea where they are', () => {
  const at = mapOf('earth', 0);
  // Inside a shore the number is above the middle of what a byte can tell, and outside it is below.
  const isLand = (lon: number, lat: number) => (at(lon, lat)[3] as number) > 127.5;
  const land = { Paris: [2.3, 48.9], Lhasa: [91.1, 29.7], Nairobi: [36.8, -1.3], Denver: [-105, 39.7] };
  const more = {
    Madagascar: [47, -19],
    Tasmania: [146.6, -42.2],
    Kansai: [135.8, 34.8],
    Cuba: [-78.5, 21.8],
  };
  const sea = {
    Atlantic: [-40, 30],
    'Black Sea': [34, 43.3],
    'Lake Victoria': [33, -1.2],
    Tasman: [160, -40],
  };
  const also = { 'Red Sea': [38, 20], 'Hudson Bay': [-85, 60], 'Bay of Bengal': [88, 15], Caspian: [51, 42] };
  for (const [name, [lon = 0, lat = 0]] of Object.entries({ ...land, ...more })) {
    expect(isLand(lon, lat), name).toBe(true);
  }
  for (const [name, [lon = 0, lat = 0]] of Object.entries({ ...sea, ...also })) {
    expect(isLand(lon, lat), name).toBe(false);
  }
});

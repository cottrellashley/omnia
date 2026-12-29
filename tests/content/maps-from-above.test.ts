import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { depthOf, floorOf, mudOf, snowOf } from '../../contract/ground-by-date.ts';
import { changesOf, light, lookedUp, sheetsOf } from './sheets.ts';

/*
 * The maps of the planets and moons lie the right way round. One that is turned, mirrored or stood on its head looks as
 * good as the right one. So each is held against places that anybody can look up on a map: east longitude first, and
 * then latitude, in degrees.
 */

/** Each sheet of this level is a whole face. */
const LEVEL = 1;

/** Red, green, blue and the shore of a map at a place, from 0 to 255: the mean over so many pixels each way round it. */
function mapOf(body: string, wide = 2): (lon: number, lat: number) => readonly number[] {
  const sheets = sheetsOf(body, LEVEL);
  return (lon, lat) => lookedUp(sheets, lon, lat, wide);
}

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

describe('the sea of the Earth', () => {
  const sheets = changesOf('earth', 4);
  const depth = (lon: number, lat: number) => depthOf(Math.round(lookedUp(sheets, lon, lat, 2)[2] as number));

  test('is as deep over its shelves as the charts say, however muddy it is', () => {
    const charted = {
      'East China Sea': [124, 30, 61],
      'Yellow Sea': [123.5, 34, 71],
      'the north of the Yellow Sea': [122.5, 38, 48],
      'Irish Sea': [-5, 54, 60],
      'English Channel': [-1.5, 50.2, 57],
      'Dogger Bank': [2.5, 54.7, 21],
      'Bering Strait': [-170, 65, 48],
      'the shelf of the Sunda islands': [107, 2, 64],
      'the shelf before New York': [-73, 40, 49],
      'the edge of that shelf': [-72.5, 39.5, 111],
    };
    for (const [name, [lon = 0, lat = 0, metres = 0]] of Object.entries(charted)) {
      expect(Math.abs(depth(lon, lat) - metres), name).toBeLessThan(5 + 0.1 * metres);
    }
  });

  test('leaves no lake and no basin below its own pass dry when it falls', () => {
    const own = {
      'Lake Victoria': [33, -1.2],
      'Lake Superior': [-87.5, 47.6],
      Baikal: [107.5, 53],
      'the north of the Caspian': [50.5, 45.5],
      'Black Sea': [34, 43.3],
      'the middle of the Baltic': [19.8, 57.5],
    };
    for (const [name, [lon = 0, lat = 0]] of Object.entries(own)) {
      expect(depth(lon, lat), name).toBeGreaterThan(150);
    }
  });

  test('shows its floor over the banks of the Bahamas, and is brown where great rivers bring mud', () => {
    const number = (lon: number, lat: number) => lookedUp(sheets, lon, lat, 2)[1] as number;
    const [banks, rivers] = [
      { 'the Great Bank': [-78.2, 24.2], 'the Little Bank': [-78.3, 27.1] },
      { Yangtze: [122.3, 31.3], Amazon: [-49.5, 1.5], Ganges: [90, 21.6], 'La Plata': [-57, -35] },
    ];
    for (const [name, [lon = 0, lat = 0]] of Object.entries(banks)) {
      expect(floorOf(number(lon, lat)), name).toBeGreaterThan(0.1);
      expect(mudOf(number(lon, lat)), name).toBeLessThan(0.01);
    }
    for (const [name, [lon = 0, lat = 0]] of Object.entries(rivers)) {
      expect(mudOf(number(lon, lat)), name).toBeGreaterThan(0.2);
      expect(floorOf(number(lon, lat)), name).toBeLessThan(0.01);
    }
    // The open sea is as dark as deep water is.
    for (const [lon, lat] of [
      [-60, 25],
      [124, 34],
      [150, 10],
    ] as const) {
      expect(Math.abs(number(lon, lat) - 128)).toBeLessThan(12);
    }
  });
});

describe('the ice on the sea of the Earth', () => {
  const sheets = changesOf('earth', 4);
  /** By how much the sea freezes more easily with the most ice on the world. The shader says it. */
  const shader = readFileSync(new URL('../../kit/shaders/by-date.wgsl', import.meta.url), 'utf8');
  const colder = Number(/const ICE_COLDER = ([\d.]+);/.exec(shader)?.[1]);
  const high = Math.sin((23.44 * Math.PI) / 180);
  /** How much of the most ice lay on the world when it was coldest. */
  const COLDEST = 0.705;

  /** On how many days of a year ice lies on the sea at a place, with so much of the most ice on the world. */
  function daysOfIce(lon: number, lat: number, ice: number): number {
    const [number = 0, , , old = 0] = lookedUp(sheets, lon, lat, 1);
    if (old / 255 + ice > 1.005) return 365;
    const under = Math.min(1, Math.max(-1, (snowOf(number) + colder * ice) / high));
    return (365 * Math.acos(-under)) / Math.PI;
  }

  test('lies today where it is known to lie, and nowhere else', () => {
    for (const [lon, lat] of [
      [-45, 50],
      [-20, 58],
      [0, 62],
      [5, 68],
      [0, -50],
      [-150, -55],
      [-140, 50],
    ] as const) {
      expect(daysOfIce(lon, lat, 0), `${lon}, ${lat}`).toBe(0);
    }
    // Before the Shantar Islands, where it lies longest in the Sea of Okhotsk, at the head of the Baltic, and in Hudson Bay.
    expect(daysOfIce(139, 55, 0)).toBeGreaterThan(100);
    expect(daysOfIce(22, 65, 0)).toBeGreaterThan(40);
    expect(daysOfIce(-86, 60, 0)).toBeGreaterThan(150);
    expect(daysOfIce(0, 88, 0)).toBe(365);
  });

  test('reached as far in the coldest winters as the floor of the sea tells, and no further', () => {
    for (const [sea, lon, lat] of [
      ['off Newfoundland', -48, 47],
      ['south of Iceland', -20, 60],
      ['the Norwegian Sea', 0, 66],
      ['the Sea of Okhotsk', 150, 52],
      ['off the Kurils', 160, 47],
      ['the south of the Atlantic', 0, -51],
      ['the south of the Indian Ocean', 60, -50],
      ['the south of the Pacific', -170, -58],
    ] as const) {
      expect(daysOfIce(lon, lat, COLDEST), sea).toBeGreaterThan(30);
    }
    for (const [sea, lon, lat] of [
      ['the Bay of Biscay', -8, 45],
      ['the middle of the Atlantic', -35, 42],
      ['the north of the Pacific', -170, 46],
      ['the Gulf of Alaska', -145, 52],
      ['off the Cape', 15, -42],
      ['off Chile', -90, -52],
    ] as const) {
      expect(daysOfIce(lon, lat, COLDEST), sea).toBe(0);
    }
  });

  test('stayed all summer round Antarctica and before the great ice of the north, when it was coldest', () => {
    for (const [sea, lon, lat] of [
      ['the south of the Atlantic', 0, -56],
      ['the south of the Pacific', -170, -66],
      ['Baffin Bay', -66, 72],
      ['off Norway', 6, 66],
      ['off Labrador', -54, 57],
      ['north of Svalbard', 15, 82],
    ] as const) {
      expect(daysOfIce(lon, lat, COLDEST), sea).toBe(365);
      expect(daysOfIce(lon, lat, 0), `${sea} today`).toBeLessThan(sea.startsWith('north') ? 366 : 330);
    }
    // The open water between Norway and Greenland was free of ice in summer.
    expect(daysOfIce(-5, 66, COLDEST)).toBeLessThan(330);
  });
});

test('Io has the red ring of Pele round a paler middle, and the dark lake of Loki', () => {
  const at = mapOf('io');
  const redness = ([red = 0, green = 0]: readonly number[]) => red / Math.max(1, green);
  // Pele lies at 19 degrees south and 105 east. Its ring is some 20 degrees wide.
  const ring = [at(94, -19), at(105, -29), at(105, -8)].map(redness);
  const far = [at(60, -19), at(150, -19), at(0, 0)].map(redness);
  expect(Math.min(...ring)).toBeGreaterThan(Math.max(...far) + 0.05);
  // Loki is a dark horseshoe, open to the north, round 13 degrees north and 52 east.
  expect(light(at(51, 10))).toBeLessThan(light(at(42, 10)) - 18);
  expect(light(at(51, 10))).toBeLessThan(light(at(51, 5)) - 18);
});

test('the bright marks of the three moons of ice round Jupiter lie where they are known to be', () => {
  // The rays of Pwyll on Europa, Osiris on Ganymede, and the middle of Valhalla on Callisto, beside ground near them.
  for (const [body, [lon, lat], [east, north]] of [
    ['europa', [89, -25], [89, 5]],
    ['ganymede', [-166, -38], [-138, 36]],
    ['callisto', [-56, 15], [-90, 15]],
  ] as const) {
    const at = mapOf(body, 5);
    expect(light(at(lon, lat)), body).toBeGreaterThan(light(at(east, north)) + 12);
  }
});

test('Pluto has its pale heart, and its dark belt beside it', () => {
  const at = mapOf('pluto', 4);
  expect(light(at(178, 22))).toBeGreaterThan(light(at(120, -8)) + 100);
  // The belt is dark red, and the heart nearly white.
  const [red = 0, , blue = 0] = at(120, -8);
  expect(red).toBeGreaterThan(1.6 * blue);
});

test('Triton stands on its head, with its pale south on top', () => {
  const at = mapOf('triton', 8);
  const cap = [-150, -90, -30, 30, 90, 150].map((lon) => light(at(lon, 45)));
  const rest = [-150, -90, -30, 30, 90, 150].map((lon) => light(at(lon, -45)));
  expect(Math.min(...cap)).toBeGreaterThan(Math.max(...rest) + 10);
});

test('the moons of Saturn are lit from the west on their maps, and have their great craters where they are', () => {
  // The wall on the far side of a crater takes the light, and the one on the near side lies in shade.
  for (const [body, name, near, far, lat] of [
    ['mimas', 'Herschel', -130, -96, 1],
    ['tethys', 'Odysseus', -150, -108, 33],
  ] as const) {
    const at = mapOf(body, 8);
    expect(light(at(far, lat)), name).toBeGreaterThan(light(at(near, lat)) + 15);
  }
});

test('one side of Dione, Rhea and Iapetus is the darker one', () => {
  // The side that goes ahead has its middle at 90 degrees west, and the other one at 90 degrees east.
  const [dione, rhea, iapetus] = [mapOf('dione', 8), mapOf('rhea', 8), mapOf('iapetus', 8)];
  expect(light(dione(90, 0))).toBeLessThan(light(dione(-90, 0)) - 35);
  expect(light(rhea(80, -25))).toBeLessThan(light(rhea(-80, -25)) - 20);
  for (const lon of [-120, -90, -60]) {
    expect(light(iapetus(lon, 0)), `${lon}`).toBeLessThan(light(iapetus(80, -25)) - 60);
  }
});

test('Enceladus is the whitest of the moons of Saturn', () => {
  const mean = (body: string) => {
    const at = mapOf(body, 8);
    const places = [-150, -90, -30, 30, 90, 150].flatMap((lon) =>
      [-50, 0, 50].map((lat) => light(at(lon, lat))),
    );
    return places.reduce((a, b) => a + b) / places.length;
  };
  const others = ['mimas', 'tethys', 'dione', 'rhea', 'iapetus'].map(mean);
  expect(mean('enceladus')).toBeGreaterThan(Math.max(...others) + 10);
});

test('Charon has its dark red north, and Phobos its one large crater', () => {
  const [charon, phobos] = [mapOf('charon', 8), mapOf('phobos', 8)];
  const [red = 0, , blue = 0] = charon(0, 85);
  expect(light(charon(0, 85))).toBeLessThan(light(charon(0, 0)) - 60);
  expect(red).toBeGreaterThan(1.25 * blue);
  // Stickney lies at 49 degrees west.
  expect(light(phobos(-38, 1))).toBeGreaterThan(light(phobos(-60, 1)) + 25);
});

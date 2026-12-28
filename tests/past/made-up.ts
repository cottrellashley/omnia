import type { Area, Building, Point, Region, Ring, Square, Way } from '../../tools/past/facts.ts';
import type { Habits, House } from '../../tools/past/habits.ts';

/*
 * A small made-up region: a town on a flat shore, with a river in the west.
 *
 * Its streets run every 90 metres from west to east and every 200 from south to north, and houses of today stand along
 * them. In its middle a block is as large as six, there is a park, and one street runs askew.
 */

const box = (west: number, south: number, east: number, north: number): Ring => [
  [west, south],
  [east, south],
  [east, north],
  [west, north],
];

const LARGE_BLOCK = { west: 400, south: 90, east: 800, north: 360 };
export const PARK: Area = { ring: box(-190, 370, 190, 530) };

function streets(): Way[] {
  const ways: Way[] = [];
  const isInside = (x: number, y: number) =>
    x > LARGE_BLOCK.west && x < LARGE_BLOCK.east && y > LARGE_BLOCK.south && y < LARGE_BLOCK.north;
  for (let y = -900; y <= 900; y += 90) {
    for (let x = -600; x < 1000; x += 200) {
      if (isInside(x + 100, y) || (y === 450 && x >= -200 && x < 200)) continue;
      const line: Point[] = [
        [x, y],
        [x + 200, y],
      ];
      ways.push({ id: `east/${x}/${y}`, sort: y === 0 ? 'main road' : 'street', line });
    }
  }
  for (let x = -600; x <= 1000; x += 200) {
    for (let y = -900; y < 900; y += 90) {
      if (isInside(x, y + 45) || (x === 0 && y >= 360 && y < 540)) continue;
      const line: Point[] = [
        [x, y],
        [x, y + 90],
      ];
      ways.push({ id: `north/${x}/${y}`, sort: 'street', line });
    }
  }
  const askew: Point[] = [
    [-600, 900],
    [-420, 1130],
  ];
  ways.push({ id: 'askew', sort: 'street', line: askew });
  return ways;
}

function buildings(): Building[] {
  const all: Building[] = [];
  for (const { id, line } of streets()) {
    const [[x, y], [u]] = line as [Point, Point];
    // Every third street is empty today, and those from south to north have no houses of their own.
    if (!id.startsWith('east') || Math.abs(y / 90) % 3 === 2 || y > 890) continue;
    for (let at = x + 12; at + 12 < u; at += 24) {
      const ring = box(at, y + 8, at + 12, y + 24);
      all.push({ id: `house/${at}/${y}`, ring, height: all.length % 17 === 0 ? 60 : 12 });
    }
  }
  all.push({ id: 'block', ring: box(500, 180, 700, 280), height: 30 });
  all.push({ id: 'known', ring: box(-150, -160, -138, -140), height: 9, built: [1801, 1802] });
  return all;
}

export const region: Region = {
  name: 'made up',
  box: [-1000, -1000, 1000, 1200],
  square: 1100,
  today: 2020,
  lands: [
    {
      name: 'shore',
      areas: [{ ring: box(-700, -1000, 1000, 1200) }],
      people: [
        [1650, 100],
        [1700, 1000],
        [1800, 9000],
        [1900, 60000],
        [1950, 70000],
      ],
      hectaresBuiltUp: [
        [1700, 8],
        [1800, 50],
        [1900, 170],
      ],
      hectaresFarmed: [
        [1660, 40],
        [1750, 370],
      ],
    },
  ],
  towns: [
    { name: 'first', land: 'shore', at: [-500, 0], from: 1640, pull: 1 },
    { name: 'second', land: 'shore', at: [800, 800], from: 1760, pull: 0.2 },
  ],
  water: [{ ring: box(-1000, -1000, -700, 1200) }],
  open: [PARK],
  made: [{ ring: box(-700, -400, -620, 400), made: [1780, 1820] }],
  shores: [
    {
      line: [
        [-700, -390],
        [-700, 390],
      ],
      from: 1820,
    },
  ],
  lost: [{ name: 'hall', ring: box(-430, 6, -380, 40), from: 1720, to: 1850 }],
  fires: [{ ring: box(-600, -270, -300, -10), at: 1776.7, share: 0.8, again: [1, 6] }],
  clearings: [{ ring: box(-100, -400, 300, -200), at: 1955, takes: 2, until: 1975, streets: 1980 }],
};

export const ways: readonly Way[] = streets();
export const square: Square = { buildings: buildings() };

const house = (name: string, from: number, to: number, more: Partial<House> = {}): House => ({
  name,
  from,
  to,
  centre: 1,
  edge: 1,
  side: 'free',
  together: [1, 1],
  width: [6, 7.6],
  depth: [9, 14],
  floors: [2, 3],
  floor: 3,
  roof: 'gabled',
  gable: 'along the street',
  half: 50,
  ...more,
});

export const habits: Habits = {
  name: 'made up',
  room: 5,
  plot: { width: 7.6, depth: 24, deepest: 40 },
  houses: [
    house('cottage', 0, 1800, { gable: 'to the street', floors: [1, 2] }),
    house('row house', 1790, 3000, {
      side: 'wall to wall',
      together: [2, 6],
      roof: 'flat',
      floors: [3, 5],
      half: 80,
    }),
    house('farmhouse', 0, 0),
    house('barn', 0, 0),
  ],
  stands: [
    {
      upTo: 24,
      built: [
        [1750, 0],
        [1850, 30],
        [1900, 80],
        [2010, 100],
      ],
    },
    {
      upTo: 1000,
      built: [
        [1910, 0],
        [2000, 100],
      ],
    },
  ],
  wait: [
    [0, 10],
    [1800, 5],
  ],
  edgeWaits: 2,
  renewed: 0.005,
  centreLasts: 0.6,
  fields: 0.4,
  farms: { apart: 300, house: 'farmhouse', barn: 'barn' },
  motorways: 1935,
  last: 1950,
  oldest: 1700,
  superblocks: [1935, 1965],
  piers: [
    [1700, 120, 40, 8, 0],
    [1830, 72, 90, 16, 0.5],
  ],
  centre: 600,
};

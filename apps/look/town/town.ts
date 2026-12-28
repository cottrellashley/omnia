import { Faces, type Life } from '../draw/faces.ts';
import { chances } from '../draw/packing.ts';
import { times } from '../draw/places.ts';
import type { Scene } from '../draw/solids.ts';
import { Strokes } from '../draw/strokes.ts';
import { write } from '../letters/names.ts';
import { BEGUN, buildChurch } from './church.ts';
import { buildCountry } from './country.ts';
import { layGround } from './ground.ts';
import { buildHall, HALL } from './hall.ts';
import { ALONG, INLAND, inkLand, layLand, onLand, riverAt, WATER } from './land.ts';
import { peopleTown } from './life.ts';
import { buildLots, inTown, onQuay, ROWS } from './lots.ts';
import { BRIDGE, buildBoat, buildBridge } from './river.ts';
import { BRIDGED } from './roads.ts';
import { LEAVES, plant } from './trees.ts';

const ALWAYS: Life = [-1e6, 1e6];
/**
 * Makes the whole scene of the moving town. It is made by hand, and stands for no real place. A small one has only a
 * few houses and no country round it, and shows no more than that the way to the end is clear.
 */
export function buildTown({ isSmall = false } = {}): Scene {
  const scene: Scene = { faces: new Faces(), strokes: new Strokes() };
  layLand(scene.faces);
  inkLand(scene.strokes);
  buildLots(scene, 1000, isSmall ? ROWS.slice(0, 1).map((row) => ({ ...row, long: 30 })) : ROWS);
  buildChurch(scene, inTown(2, 98), ALONG, 50);
  buildHall(scene, inTown(8, 69), ALONG, 60);
  buildBridge(scene, times(INLAND, -BRIDGE / 2), INLAND, BRIDGE, [BRIDGED, 1e6], 70);
  moorBoats(scene);
  layGround(scene);
  if (!isSmall) {
    peopleTown(scene);
    buildCountry(scene);
  }
  plantTown(scene);
  nameTown(scene);
  return scene;
}

/** What things are called. The town is made up, and so are its names. */
function nameTown({ strokes }: Scene): void {
  const life: Life = [1150, 1e6];
  const [x, y, z] = inTown(6.5, 101);
  const spire = [x, y, z + 55] as const;
  write(strokes, { text: 'LINDENFORD', at: spire, above: 26, high: 30, from: 0, until: 3.1, life });
  // The name of the church stands over its tower, and later over its spire.
  const church = { text: 'ST MARY', high: 17, from: 3.6, until: 5.9 } as const;
  write(strokes, { ...church, at: [x, y, z + 29], above: 40, life: [BEGUN.nave, BEGUN.spire] });
  write(strokes, { ...church, at: spire, above: 16, life: [BEGUN.spire, 1e6] });
  const over = (u: number, v: number, up: number) => {
    const [a, b, c] = inTown(u, v);
    return [a, b, c + up] as const;
  };
  const street = { from: 4, until: 6.6, high: 13 } as const;
  write(strokes, {
    ...{ text: 'CLOTH HALL', ...street, at: over(25, 56, 0), above: -8, turn: -22 },
    ...{ life: HALL.life, ink: 'rust' },
  });
  write(strokes, {
    text: 'MARKET',
    ...street,
    at: over(-1.6, 73, 0),
    above: -8,
    turn: -22,
    life: [1330, 1e6],
    ink: 'rust',
  });
  write(strokes, {
    text: 'STONE BRIDGE',
    ...street,
    at: over(-3.3, -21.5, 4.6),
    above: 12,
    turn: 60,
    life: [BRIDGED, 1e6],
    cleared: false,
  });
  const water = { ink: 'blue', leans: true, cleared: false, life } as const;
  write(strokes, {
    ...water,
    text: 'RIVER LINDE',
    at: over(-62, -18, -2),
    above: -8,
    high: 17,
    turn: -22,
    from: 3.2,
    until: 6.4,
  });
  const [p, q] = [-640, riverAt(-640)];
  write(strokes, {
    ...water,
    text: 'RIVER LINDE',
    at: [p, q, 0],
    above: -7,
    high: 17,
    turn: -11,
    from: 0,
    until: 2.4,
  });
  const far = { high: 17, from: 0, until: 2.8, life } as const;
  write(strokes, { ...far, text: 'OVERLEY', at: onLand(-930, 505), above: 34 });
  write(strokes, { ...far, text: 'NETHERBY', at: onLand(900, -240), above: 34 });
  write(strokes, { ...far, text: 'MILL HILL', at: onLand(-430, 345), above: 34, life: [1572, 1e6] });
}

function moorBoats(scene: Scene): void {
  const on = (u: number, out: number) => {
    const [x, y] = onQuay(u, -0.35 - out);
    return [x, y, WATER] as const;
  };
  const boats = [
    { u: -78, out: 2.6, long: 15, rig: 'none', life: [1240, 1e6] },
    { u: -56, out: 2.8, long: 17, rig: 'furled', life: [1330, 1e6] },
    { u: -34, out: 2.4, long: 12, rig: 'none', life: [1410, 1e6] },
    { u: 30, out: 2.6, long: 16, rig: 'furled', life: [1290, 1e6] },
    { u: 52, out: 2.7, long: 14, rig: 'none', life: [1380, 1e6] },
    { u: 84, out: 2.6, long: 18, rig: 'furled', life: [1500, 1e6] },
    { u: 66, out: 15, long: 15, rig: 'sail', life: [1220, 1e6] },
    { u: -92, out: 16, long: 13, rig: 'sail', life: [1360, 1e6] },
  ] as const;
  for (const [nth, { u, out, long, rig, life }] of boats.entries()) {
    const along = rig === 'sail' && nth % 2 === 0 ? times(ALONG, -1) : ALONG;
    buildBoat(scene, { middle: on(u, out), along, long, rig, life, thing: 80 + nth });
  }
}

function plantTown(scene: Scene): void {
  const next = chances(17);
  const leaves = [LEAVES.sage, LEAVES.lime, LEAVES.deep, LEAVES.sage];
  let thing = 5000;
  const tree = (u: number, v: number, round: number, born: number) => {
    plant(scene, {
      ...{
        foot: inTown(u, v),
        round,
        tall: round * (1 + 0.2 * next()),
        high: round * 1.75,
        life: [born, ALWAYS[1]],
      },
      ...{ leaves: leaves[Math.floor(next() * leaves.length)] ?? LEAVES.sage, thing, depth: 3 },
    });
    thing += 1;
  };
  // Gardens behind the houses.
  for (let nth = 0; nth < 26; nth += 1) {
    const u = -106 + 212 * ((nth + next()) / 26);
    if (Math.abs(u) > 9) tree(u, 24 + 7 * next(), 1.7 + 1.9 * next(), 1250 + 300 * next());
  }
  for (let nth = 0; nth < 9; nth += 1)
    tree(-96 + 68 * ((nth + next()) / 9), 66 + 9 * next(), 1.8 + 1.8 * next(), 1350 + 200 * next());
  // The square has two old trees, and the churchyard a few more.
  tree(36, 90.5, 4, 1390);
  tree(-7, 89, 3.4, 1500);
  for (let nth = 0; nth < 8; nth += 1)
    tree(-4 + 58 * ((nth + next()) / 8), 118 + 9 * next(), 2.4 + 2 * next(), 1300 + 200 * next());
}

import { circumference } from './region.ts';
import type { Feature } from './source.ts';

/**
 * Illustrative Londinium, with a developed city around AD 200 as the reference.
 * A schematic composite, not an excavation plan or a claim that all these
 * buildings stood together for the entire period. Anchors are in metres east
 * and SOUTH of 0.090° W, 51.513° N. Alleys, lots, elevations, quay outlines,
 * the former shoreline, the Walbrook and intervening streets are conjectural.
 *
 * - Tower Hill to the west end of the City, via Aldgate and the NW fort.
 *   Approx. 135 ha to the quay. Landward wall 2.5 m thick, over 6 m high.
 *   https://www.english-heritage.org.uk/visit/places/london-wall/history
 * - Guildhall Yard arena, external axes 105 x 85 m. Eastern entrance.
 *   https://historicengland.org.uk/listing/the-list/list-entry/1013411
 * - Gracechurch Street / Leadenhall forum. Enlarged court and raised basilica.
 *   https://www.mola.org.uk/discoveries/news/uncovering-heart-roman-london
 * - Fort near Noble Street. Shown as an enclosure, not dated barracks.
 *   https://www.cityoflondon.gov.uk/things-to-do/architecture/historic-architecture/roman-fort-of-londinium
 * - Timber crossing towards Southwark and trading quays.
 *   https://www.londonmuseum.org.uk/collections/london-stories/timeline-roman-london-londinium/
 *   https://www.southwark.gov.uk/planning-environment-and-building-control/planning/design-and-conservation/archaeology-and/roman
 */
// Art direction for the Roman palette. 1 = tile, 6 = wall, 7 = civic,
// 8 = pale stone, 9 = timber, 10 = canvas. Boats and stalls illustrate
// the port economy, with no claimed evidence for individual positions.
type Point = [number, number];
type Parcel = Feature & { id: number; west: number; north: number; east: number; south: number };
const wall: Point[] = [
  [-779, 160],
  [-843, -72],
  [-805, -344],
  [-522, -436],
  [-456, -580],
  [-241, -577],
  [-220, -426],
  [42, -429],
  [371, -479],
  [604, -423],
  [987, -90],
  [990, 103],
  [934, 330],
  [989, 557],
];
const north: Point[] = [
  [-1760, 278],
  [-1490, 210],
  [-1210, 220],
  [-779, 160],
  [-408, 209],
  [-110, 331],
  [216, 356],
  [400, 410],
  [820, 500],
  [989, 557],
  [1200, 671],
  [1510, 899],
  [1730, 1094],
];
const south: Point[] = [
  [-1760, 651],
  [-1440, 571],
  [-1000, 556],
  [-560, 580],
  [-200, 683],
  [155, 741],
  [418, 796],
  [790, 923],
  [1050, 1030],
  [1360, 1195],
  [1730, 1455],
];
const city = wall.concat(north.slice(4, 9).reverse());
function inside([x, y]: Point) {
  let inCity = false;
  for (let i = 0, j = city.length - 1; i < city.length; j = i++) {
    const [a, b] = city[i] as Point,
      [c, d] = city[j] as Point;
    if (b > y !== d > y && x < a + ((y - b) * (c - a)) / (d - b)) inCity = !inCity;
  }
  return inCity;
}
// Linear interpolation along either an eastward or a southward polyline.
function crossing(line: Point[], at: number, axis: 0 | 1) {
  const other = axis === 0 ? 1 : 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1] as Point,
      b = line[i] as Point;
    if (at <= b[axis]) return a[other] + ((b[other] - a[other]) * (at - a[axis])) / (b[axis] - a[axis]);
  }
  return (line.at(-1) as Point)[other];
}
function frame(x: number, y: number, angle = 0) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  return (u: number, v: number): Point => [x + c * u - s * v, y + s * u + c * v];
}
function rectangle(p: ReturnType<typeof frame>, x: number, y: number, w: number, h: number) {
  return [p(x - w / 2, y - h / 2), p(x + w / 2, y - h / 2), p(x + w / 2, y + h / 2), p(x - w / 2, y + h / 2)];
}
function draw() {
  const plan: Parcel[] = [];
  let n = 286;
  const random = () => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0;
    return n / 4294967296;
  };
  function place(kind: Feature['kind'], size: number, style: number, path: Point[], hole?: Point[]) {
    const rings = [path.flat()];
    if (hole) rings.push(hole.toReversed().flat());
    let west = Infinity,
      north = Infinity,
      east = -Infinity,
      south = -Infinity;
    for (const [x, y] of path) {
      west = Math.min(west, x);
      north = Math.min(north, y);
      east = Math.max(east, x);
      south = Math.max(south, y);
    }
    plan.push({ kind, size, style, rings, id: plan.length + 1, west, north, east, south });
  }
  const road = (width: number, points: Point[], bridge = false) =>
    place('road', width, bridge ? 4 : 0, points);
  const roof = (p: Point[], h: number, style = 1) => place('building', h, style, p);
  const box = (
    p: ReturnType<typeof frame>,
    x: number,
    y: number,
    w: number,
    d: number,
    h: number,
    style = 7,
  ) => roof(rectangle(p, x, y, w, d), h, style);
  place('land', 0, 0, city);
  place('water', 0, 0, [...north, ...south.toReversed()]);
  // The valley between the two hills. Bands of trees thin out near the port.
  const brook: Point[] = [
    [102, -1130],
    [40, -735],
    [85, -602],
    [47, -433],
    [67, -289],
    [36, -173],
    [12, -10],
    [-76, 199],
    [-106, 335],
  ];
  const ribbon = (a: number, b: number) => [
    ...brook.map(([x, y]): Point => [x + a, y]),
    ...brook.toReversed().map(([x, y]): Point => [x + b, y]),
  ];
  place('park', 0, 0, ribbon(-17, -7));
  place('park', 0, 0, ribbon(7, 17));
  place('water', 0, 0, ribbon(-5, 5));
  // Two independently oriented street systems. Clip individual lots on the
  // boundary so riverfront blocks taper instead of ending in square steps.
  const east = frame(364, 29, 0.17),
    west = frame(-121, -253, -0.115);
  function grid(p: ReturnType<typeof frame>, xs: number[], ys: number[], isEast: boolean) {
    function free([x, y]: Point) {
      if (!inside([x, y]) || y > crossing(north, x, 0) - 35) return false;
      if (x < -219 && x > -469 && y < -371) return false;
      const stream = crossing(brook, y, 1);
      return isEast ? x > stream + 19 : x < stream - 19;
    }
    function street(a: Point, b: Point, size: number) {
      // Keep the connected portion of an edge near the ragged shoreline.
      let start: Point | undefined, last: Point | undefined;
      for (let i = 0; i <= 14; i++) {
        const v: Point = [a[0] + ((b[0] - a[0]) * i) / 14, a[1] + ((b[1] - a[1]) * i) / 14];
        if (free(v)) {
          start ??= v;
          last = v;
        } else if (start) break;
      }
      if (start && last && start !== last) road(size, [start, last]);
    }
    for (let i = 1; i < xs.length; i++)
      for (let j = 1; j < ys.length; j++) {
        const x = xs[i - 1] as number,
          y = ys[j - 1] as number;
        const w = (xs[i] as number) - x,
          h = (ys[j] as number) - y;
        const reserve = isEast
          ? Math.abs(x + w / 2) < 96 && Math.abs(y + h / 2) < 84
          : x === -62.5 && y === -52;
        if (!reserve || x !== 0) street(p(x, y), p(x, y + h), x === -96 ? 9 : i % 3 === 0 ? 5 : 3.2);
        if (!reserve || y !== 0) street(p(x, y), p(x + w, y), y === 84 ? 8 : j % 3 === 0 ? 5.5 : 3.1);
        if (reserve) continue;
        // Subdivide each block independently, alternating street frontage.
        // Changes to one parcel don't change all downstream random choices.
        n = 1231 * i + 48281 * j + (isEast ? 678975 : 0);
        const turn = random() < 0.42;
        const g = (u: number, v: number) => (turn ? p(x + v, y + h - u) : p(x + u, y + v));
        const across = turn ? h : w,
          depth = (turn ? w : h) - 12;
        const split = across > 75 && (across > 108 || random() < 0.64);
        const gap = across * (0.35 + 0.3 * random());
        if (split) street(g(gap, 0), g(gap, depth + 12), 1.9);
        const lots = split
          ? [
              [6, gap - 2],
              [gap + 2, across - 6],
            ]
          : [[6, across - 6]];
        for (const [a, b] of lots as [number, number][]) {
          const cx = (a + b) / 2,
            cy = depth / 2 + 6,
            sw = b - a;
          const yard = random(),
            complete = rectangle(g, cx, cy, sw, depth).every(free);
          // A peristyle house has a real open court, wings and garden.
          if (complete && sw > 27 && depth > 42 && yard < 0.29) {
            const d = Math.min(21, depth * 0.25);
            box(g, cx, 6 + d / 2, sw, d, 6 + random() * 3, 1);
            for (const k of [-1, 1]) {
              box(g, cx + (k * (sw - 8)) / 2, cy, 8, depth - 2 * d, 4 + random() * 2, 1);
              box(g, cx + (k * (sw - 18)) / 2, cy, 2, depth - 2 * d, 3, 8);
            }
            box(g, cx, depth + 6 - d / 2, sw, d, 5, 1);
            place('park', 0, 0, rectangle(g, cx, cy, sw - 23, depth - 2 * d - 5));
            continue;
          }
          // Long warehouses, divided stores and open service yards near quays.
          if (complete && sw > 25 && depth > 38 && yard < 0.46) {
            const length = 0.52 * depth;
            for (let u = a + 6; u < b - 5; u += 13)
              box(g, u, 6 + length / 2, 11, length, 4 + random() * 5, 1);
            box(g, cx, depth - 2, sw - 3, 15, 5, 1);
            for (let t = a + 4; t < b - 4; t += 6) if (random() < 0.7) box(g, t, depth - 14, 3, 2, 2, 9);
            continue;
          }
          // Strip shops of mixed width, inset courts and rear sheds.
          for (const side of [-1, 1]) {
            const frontage = 5 + random() * 6;
            for (let u = a; u + 4 < b; ) {
              let width = frontage * (0.58 + 1.01 * random());
              if (b - u - width < 5) width = b - u;
              const d = Math.min(32, (0.23 + 0.15 * random()) * depth),
                setback = 0.03 * depth * random();
              const lot = rectangle(
                g,
                u + width / 2,
                cy + side * ((depth - d) / 2 - setback),
                width - 0.77,
                d,
              );
              if (lot.every(free) && random() > 0.11) {
                roof(lot, 3 + random() * 5.2);
                if (random() < 0.41)
                  box(
                    g,
                    u + width / 2,
                    cy + side * (depth / 2 - setback - d * 0.75),
                    width * 0.66,
                    d * 0.29,
                    4.1,
                    1,
                  );
              }
              u += width;
            }
          }
          const garden = rectangle(g, cx, cy, sw - 5, depth * 0.17);
          if (yard > 0.75 && garden.every(free)) place('park', 1, 1, garden);
          else
            for (let u = a + 5; u < b - 4; u += 12) {
              const lot = rectangle(g, u, cy, 8, depth * 0.16);
              if (lot.every(free) && random() > 0.32) roof(lot, 2.2 + random() * 1.9);
            }
        }
      }
  }
  grid(
    east,
    [-525, -417, -363, -270, -198, -96, 0, 96, 176, 296, 355, 437, 587, 716],
    [-676, -505, -384, -304, -193, -145, -84, 0, 84, 184, 252, 343, 442, 547],
    true,
  );
  grid(
    west,
    [-843, -704, -584, -485, -427, -329, -238, -146, -62.5, 62.5, 153, 242, 334],
    [-459, -344, -225, -137, -52, 52, 137, 204, 314, 391, 502, 616, 701],
    false,
  );
  // Link the streets which actually reach each bank, including a dogleg
  // at the central crossing where the two street systems do not line up.
  road(
    4,
    [
      [38, -324],
      [84, -328],
    ],
    true,
  );
  road(
    5,
    [
      [24, -217],
      [72, -217],
    ],
    true,
  );
  road(
    5.5,
    [
      [-3, -61],
      [10, -58],
      [23, -29],
      [39, -27],
    ],
    true,
  );
  road(
    8,
    [
      [-41, 54],
      [5, 53],
    ],
    true,
  );
  road(
    5,
    [
      [-76, 135],
      [-32, 148],
    ],
    true,
  );
  n = 8192;
  // Open forum, central raised nave, flanking aisles and stepped porticoes.
  road(121, [east(-63, 16), east(63, 16)]);
  box(east, 0, -55, 171, 35, 12);
  box(east, 0, -55, 152, 18, 19);
  for (const side of [-1, 1]) {
    box(east, side * 78, 12, 18, 96, 8);
    box(east, side * 49, 66, 76, 15, 8);
    for (let t = -30; t <= 55; t += 5) box(east, side * 65, t, 1.6, 1.6, 6, 8);
    for (let t = -29; t <= 49; t += 13) box(east, side * 80, t, 12, 9, 8.8);
  }
  for (let x = -63; x <= 63; x += 4.5) box(east, x, -34, 1.55, 1.55, 8, 8);
  for (let i = 0; i < 6; i++) box(east, 0, -31 + i * 1.2, 110, 1.2, 1.5 - i * 0.22, 8);
  box(east, 0, 15, 8, 8, 1, 8);
  box(east, 0, 15, 2.8, 2.8, 8, 8);
  // Two open market aisles. Awnings, counters and occasional crates.
  for (const side of [-1, 1]) {
    for (let j = -18; j <= 48; j += 9) {
      if (random() > 0.2) {
        box(east, 48 * side, j, 5, 6, 3.85, 10);
        box(east, 44.7 * side, j, 1.25, 5.5, 1.1, 9);
      }
      if (random() < 0.48) box(east, 39 * side, j, 1.45, 1.95, 1.4, 9);
    }
    for (let i = 13; i <= 39; i += 7) box(east, i * side, 47, 5, 4, 3.4, 10);
    box(east, side * 63, 13, 3.4, 94, 7, 8);
    box(east, side * 75, -55, 13, 22, 15);
  }
  // Tiered elliptical arena, sand floor and a pair of access chambers.
  const point = (i: number, t: number) => west((52.5 - i * 4) * Math.cos(t), (42.5 - i * 4) * Math.sin(t));
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 24; j++) {
      const a = (j * Math.PI) / 12 + (j % 12 === 0 ? 0.095 : 0.009),
        b = ((j + 1) * Math.PI) / 12 - (j % 12 === 11 ? 0.095 : 0.009);
      const mid = (a + b) / 2;
      roof(
        [point(i, a), point(i, mid), point(i, b), point(i + 1, b), point(i + 1, mid), point(i + 1, a)],
        9 - i * 1.58,
        8,
      );
      if (!i && j % 12) {
        const [x, y] = point(0, (j * Math.PI) / 12);
        box(frame(x, y, (j * Math.PI) / 12 - 0.115), 0.7, 0, 2.6, 2.3, 9.7, 8);
      }
    }
  road(48, [west(-33, 0), west(33, 0)]);
  for (const d of [-1, 1]) box(west, 52, d * 7, 10, 8, 6);
  road(6, [west(31, 0), west(65, 0)]);

  // NW compound occupying the angle of the wall.
  const fort = frame(-350, -475, -0.01);
  box(fort, 0, 97, 205, 3, 5, 6);
  for (const sign of [-1, 1]) {
    road(6, [fort(0, 0), fort(114 * sign, 0)]);
    box(fort, sign * 102, 49, 3, 94, 5, 6);
    for (const direction of [-1, 1])
      for (let k = 0; k < 4; k++) box(fort, sign * 53, direction * (21 + 19 * k), 74, 10, 5.4);
  }
  road(7, [fort(0, -112), fort(0, 107)]);

  // Short approach roads. A culvert at the Walbrook stays clear of masonry.
  road(8, [
    [-1420, -126],
    [-1160, -100],
    [-843, -72],
    [-824, -67],
  ]);
  road(8, [
    [-1510, -615],
    [-1115, -416],
    [-805, -344],
    [-780, -335],
  ]);
  road(6, [
    [-264, -784],
    [-241, -577],
    [-250, -563],
  ]);
  road(9, [
    [819, -1008],
    [701, -655],
    [604, -423],
    [590, -396],
  ]);
  road(8, [
    [1500, -164],
    [1213, -133],
    [987, -90],
    [972, -84],
  ]);
  const opening = (k: number) =>
    k === 7 ? 14 : k === 0 || k === wall.length - 1 ? 4 : [1, 2, 5, 9, 10].includes(k) ? 8 : 0;
  // Towers, openings at the principal gates and the landward curtain.
  for (let i = 1; i < wall.length; i++) {
    const [x, y] = wall[i - 1] as Point,
      [u, v] = wall[i] as Point;
    const d = Math.hypot(u - x, v - y);
    const p = frame(x, y, Math.atan2(v - y, u - x));
    const a = opening(i - 1),
      b = d - opening(i);
    box(p, (a + b) / 2, 0, b - a, 2.5, 6.4, 6);
    for (let j = a + 30; j < b - 6; j += 70 + random() * 75) box(p, j, 2, 6, 6, 9, 6);
    if (a === 8) box(p, a + 2, 0, 6, 8, 10, 6);
    if (opening(i) === 8) box(p, b - 2, 0, 6, 8, 10, 6);
  }
  // Quays, sheds and landing stages along the working north bank.
  for (let i = 4; i <= 9; i++) {
    const [x, y] = north[i - 1] as Point,
      [u, v] = north[i] as Point;
    const p = frame(x, y, Math.atan2(v - y, u - x)),
      d = Math.hypot(u - x, v - y);
    road(5, [p(0, -10), p(d, -10)]);
    for (let t = 16; t < d - 14; t += 27) {
      const [cx] = p(t, 0);
      if (Math.abs(cx + 108) < 23 || Math.abs(cx - 216) < 27) continue;
      box(p, t, -3, 26, 5, 1.2, 8);
      if (random() < 0.45) {
        const pier = 11 + random() * 16;
        box(p, t, pier / 2 - 1, 4, pier, 1.1, 9);
        const r = frame(t, pier + 2, 0.24 * (random() - 0.5)),
          scale = 0.61 + random() * 0.53;
        const boat = (u: number, v: number) => p(...r(scale * u, scale * v));
        roof([boat(-11, 0), boat(-6, -2.5), boat(6, -2.5), boat(11, 0), boat(6, 2.5), boat(-6, 2.5)], 1.7, 9);
        box(boat, 2, 0, 8, 3, 2.65, 10);
        box(boat, -5, 0, 2, 3, 2.2, 8);
        box(p, t - 1.3, pier * 0.6, 1, 1, 2, 8);
        for (let j = 0; j < 3; j++) box(p, t - 6 + j * 2.2, -3, 1.85, 1.8, 2 + random(), 9);
        box(boat, -3, 0, 0.6, 0.6, 8, 9);
      }
      if (random() > 0.25) box(p, t, -22, 18 + random() * 5, 10 + random() * 7, 4 + random() * 3, 1);
      else for (let j = -1; j <= 1; j++) box(p, t + 6 * j, -17, 5, 4, 3, 10);
    }
  }
  const bridge = frame(216, 356, 0.146);
  for (let d = 9; d <= 388; d += 18) {
    box(bridge, 0, d, 14, 2, 1.2, 9);
    for (const edge of [-1, 1]) box(bridge, edge * 5, d, 1.35, 1.35, 3.1, 9);
  }
  road(11, [east(-96, 252), [216, 356], [159, 743], [124, 961]], true);
  road(8, [
    [125, 955],
    [187, 1059],
    [418, 1266],
  ]);
  road(8, [
    [125, 955],
    [-25, 1310],
  ]);
  const landing = frame(154, 764, 0.157);
  for (const d of [-1, 1])
    for (let i = 0; i < 11; i++) {
      box(landing, d * 22, 17 * i, 14 + random() * 11, 10 + random() * 5, 3.6 + random() * 2.8, 1);
      if (i > 0 && i % 3 !== 0) box(landing, d * 45, 17 * i, 13, 12, 3 + random() * 2, 1);
    }
  // Irregular groves beyond the gates, with openings along approach roads.
  // Avoid implying a surveyed modern city park at any of these locations.
  for (const [x, y, w, d] of [
    [-1160, 80, 170, 67],
    [-1010, -239, 120, 72],
    [-790, -585, 127, 90],
    [-534, -755, 166, 85],
    [-137, -595, 71, 120],
    [146, -678, 55, 107],
    [237, -622, 86, 64],
    [481, -748, 140, 96],
    [907, -350, 83, 102],
    [1119, 188, 84, 194],
    [1034, 909, 68, 57],
    [-514, 745, 162, 90],
    [-52, 901, 66, 90],
    [557, 949, 118, 78],
  ] as const) {
    const path: Point[] = [];
    for (let i = 0; i < 40; i++) {
      const a = (Math.PI * i) / 20,
        r = 0.58 + random() * 0.38 + 0.13 * Math.cos(3 * a);
      path.push([x + w * r * Math.cos(a), y + d * r * Math.sin(a)]);
    }
    place('park', 0, 1, path);
  }
  return plan;
}

let layout: Parcel[] | undefined;
export function roman(z: number, x: number, y: number): Feature[] {
  if (z < 11) return [];
  const latitude = (51.513 * Math.PI) / 180;
  const n = 2 ** z;
  const width = (circumference * Math.cos(latitude)) / n;
  const west = (x - (n * (180 - 0.09)) / 360) * width;
  const north = (y - (n * (1 - Math.asinh(Math.tan(latitude)) / Math.PI)) / 2) * width;
  if (west > 1800 || west + width < -1800 || north > 1500 || north + width < -1200) return [];
  layout ??= draw();
  const result: Feature[] = [];
  for (const row of layout) {
    const pad = row.kind === 'road' ? row.size : 0;
    if (
      row.west > west + width + pad ||
      row.east < west - pad ||
      row.north > north + width + pad ||
      row.south < north - pad
    )
      continue;
    result.push({
      kind: row.kind,
      size: row.size,
      style: row.style,
      id: row.id,
      rings: row.rings.map((r) => r.map((v, i) => ((v - (i % 2 ? north : west)) * 4096) / width)),
    });
  }
  return result;
}

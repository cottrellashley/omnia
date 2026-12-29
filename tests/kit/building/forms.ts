import { type Building, ROOFS, type Style } from '../../../contract/buildings.ts';
import { middleOfArea } from '../../../contract/footprints.ts';
import type { Offset } from '../../../contract/plane.ts';
import { LOOKS_OF_WALLS, type Sight, UNSEEN } from '../../../kit/templates/building/packed.ts';
import { isOn, linesOf, type Plan, planOf } from '../../../kit/templates/building/polygon.ts';
import type { Face, Solid } from '../../../kit/templates/building/solid.ts';
import { randomWholes } from '../../random.ts';

/* Random buildings to try things on: boxes, corners, stars and yards, under every sort of roof. */

type Wholes = ReturnType<typeof randomWholes>;

function turned([x, y]: Offset, degrees: number): Offset {
  const angle = (degrees * Math.PI) / 180;
  return [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)];
}

function randomPlan(from: Wholes): Plan {
  const [long, wide] = [from(3, 60), from(3, 40)];
  const [half, side] = [long / 2, wide / 2];
  const forms: (() => Offset[])[] = [
    () => box(half, side),
    () => box(half, side),
    // The corner of two streets.
    () => [
      [-half, -side],
      [half, -side],
      [half, -side / 3],
      [-half / 4, -side / 3],
      [-half / 4, side],
      [-half, side],
    ],
    // As a star with some corners drawn in.
    () => {
      const corners = from(3, 14);
      return Array.from({ length: corners }, (_, at) => {
        const far = from(40, 130) / 100;
        return turned([far * half, 0], (360 / corners) * at);
      });
    },
  ];
  const way = from(0, 360);
  const outline = (forms[from(0, forms.length)] as () => Offset[])().map((corner) => turned(corner, way));
  const plain = planOf(outline) as Plan;
  if (from(0, 3) > 0) return plain;
  // One yard to three in a row, each of which has to lie clear of every wall.
  const yards = [0, -0.5, 0.5].slice(0, from(1, 4)).map((along) => {
    const placed = (far: number) => {
      return box(half / far, side / (far / 2)).map(([x, y]) => turned([x + along * half, y], way));
    };
    return { yard: placed(8), room: placed(6) };
  });
  const clear = yards.filter(({ room }) => {
    const round: Plan = { outline: room, yards: [] };
    return (
      room.every((corner) => isOn(plain, corner)) && !plain.outline.some((corner) => isOn(round, corner))
    );
  });
  return planOf(
    outline,
    clear.map(({ yard }) => yard),
  ) as Plan;
}

function box(half: number, side: number): Offset[] {
  return [
    [-half, -side],
    [half, -side],
    [half, side],
    [-half, side],
  ];
}

/** As far some way as the level top of a cut roof can lie from the middle and still be over the walls, in steps of 1/32 m. */
function leaning({ outline }: Plan, top: number, way: number): Offset {
  const [x, y] = middleOfArea(outline);
  const room = outline.map(([aX, aY], at) => {
    const [bX, bY] = outline[(at + 1) % outline.length] as Offset;
    return ((bX - aX) * (y - aY) - (x - aX) * (bY - aY)) / Math.hypot(bX - aX, bY - aY);
  });
  const far = (1 - top) * Math.max(0, Math.min(...room));
  const [east, north] = turned([far, 0], way);
  return [Math.trunc(east * 32) / 32 + 0, Math.trunc(north * 32) / 32 + 0];
}

export function randomSolids(seed: bigint, count: number): Solid[] {
  const from = randomWholes(seed);
  return Array.from({ length: count }, (): Solid => {
    const shape = ROOFS[from(0, ROOFS.length)] as Solid['roof']['shape'];
    const isFlat = shape === 'flat';
    const height = from(64, 3200) / 32;
    const likely = () => (isFlat ? from(0, 101) / 100 : 0);
    const isCut = shape === 'cut';
    const plan = randomPlan(from);
    const top = from(1, 255) / 255;
    return {
      plan,
      from: from(0, 8) === 0 ? 1 : 0,
      foot: from(0, 12) / 4,
      height,
      roof: {
        shape,
        height: isFlat ? 0 : from(16, 400) / 32,
        along: from(0, 360),
        top: isCut ? top : 0,
        leans: isCut ? leaning(plan, top, from(0, 360)) : [0, 0],
        rim: isFlat && from(0, 3) > 0 ? from(8, 50) / 32 : 0,
        lifts: likely(),
        plant: likely(),
        tanks: likely(),
      },
      floor: 3,
      bay: 2.5,
      chance: from(0, 256),
    };
  });
}

/** Random houses that stand round a yard, under a roof that goes round with them. Their corners are a little crooked. */
export function randomRounds(seed: bigint, count: number): Solid[] {
  const from = randomWholes(seed);
  return randomSolids(seed + 1n, count).map((solid) => {
    const [half, side, turns] = [from(3, 20), from(3, 20), from(0, 360)];
    const crooked = ([x, y]: Offset): Offset => [x * (1 + from(0, 9) / 100), y * (1 + from(0, 9) / 100)];
    const corners = box(half, side).map(crooked);
    const open = from(20, 70) / 100;
    const yard = corners.map(([x, y]): Offset => [open * x, open * y]);
    const [outline, inside] = [corners, yard].map((ring) => ring.map((corner) => turned(corner, turns)));
    const shape = from(0, 2) === 0 ? 'gabled' : 'hipped';
    const none = { top: 0, leans: [0, 0], rim: 0, lifts: 0, plant: 0, tanks: 0 } as const;
    return {
      ...solid,
      from: 0,
      plan: planOf(outline as Offset[], [inside as Offset[]]) as Plan,
      // A page tells the way of a ridge in 65,536 steps.
      roof: {
        ...{ shape, height: from(16, 200) / 32, along: (from(0, 65_536) * 360) / 65_536 },
        ...{ ...none, goesRound: true },
      },
    };
  });
}

/** Random recipes of buildings, each with a style of its own. */
export function randomBuildings(seed: bigint, count: number): { building: Building; style: Style }[] {
  const from = randomWholes(seed);
  const likely = () => from(0, 101) / 100;
  return randomSolids(seed + 1n, count).map(({ plan, roof, height, from: begins }) => {
    const [east, north] = [from(-9000, 9000) / 10, from(-9000, 9000) / 10];
    const placed = (ring: readonly Offset[]) => ring.map(([x, y]): Offset => [east + x, north + y]);
    const isFlat = roof.shape === 'flat';
    const style: Style = {
      name: 'any',
      walls: 'punched',
      roof: {
        shape: roof.shape,
        look: 'tiles',
        // A rim is a shape of its own, or low enough to be painted on the roof.
        ...(isFlat && { rim: roof.rim > 0.7 ? 0.8 : 0.6, lifts: likely(), plant: likely(), tanks: likely() }),
      },
      ...(from(0, 4) > 0 && { floor: from(25, 50) / 10, bay: from(15, 40) / 10 }),
    };
    const building: Building = {
      style: 'any',
      outline: placed(plan.outline),
      yards: plan.yards.map(placed),
      height,
      ...(begins > 0 && { from: begins }),
      ...(from(0, 2) > 0 && { along: from(0, 3600) / 10 }),
      ...(roof.shape === 'cut' && { roofTop: roof.top, leans: roof.leans }),
    };
    return { building, style };
  });
}

export function randomSight(seed: bigint, { plan }: Solid): Sight {
  const from = randomWholes(seed);
  const edges = linesOf(plan).flat().length;
  const walls = Array.from({ length: edges }, () => {
    const look = LOOKS_OF_WALLS[from(0, 3)] as (typeof LOOKS_OF_WALLS)[number];
    return look === 'unseen' ? UNSEEN : { look, rise: from(0, 256), gap: from(0, 256) };
  });
  return from(0, 4) === 0 ? { walls } : { walls, roof: from(0, 256) };
}

/** Every edge of some faces that no other face meets the other way round. */
export function openEdges(
  faces: readonly Face[],
): (readonly [Face['corners'][number], Face['corners'][number]])[] {
  const name = (corner: readonly number[]) => corner.map((far) => Math.round(far * 2000)).join(' ');
  const ways = new Map<string, number>();
  const each = faces.flatMap(({ corners }) => {
    return corners.map((a, at) => [a, corners[(at + 1) % corners.length] as typeof a] as const);
  });
  for (const [a, b] of each) {
    const way = `${name(a)} to ${name(b)}`;
    ways.set(way, (ways.get(way) ?? 0) + 1);
  }
  return each.filter(
    ([a, b]) => ways.get(`${name(b)} to ${name(a)}`) !== ways.get(`${name(a)} to ${name(b)}`),
  );
}

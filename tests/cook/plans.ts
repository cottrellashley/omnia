import type { Pair } from '../../contract/places.ts';
import type { Offset } from '../../contract/plane.ts';
import type { Stretch } from '../../contract/time/dates.ts';
import type { Builds, BuiltUp, Plan } from '../../cook/years/plans.ts';
import type { Random } from './shapes.ts';

/* Made-up plans of houses on a ball, for the shape that all of them make. */

/** A house whose long side runs some way, with a wing at one of its corners. Half of them have none. */
export function houseAt(random: Random, [east, north]: Offset, size: number): readonly Offset[] {
  const angle = (random(0, 360) * Math.PI) / 180;
  const [cosine, sine] = [Math.cos(angle), Math.sin(angle)];
  const [long, wide] = [size, (size * random(40, 100)) / 100];
  const wing = random(0, 2) === 0 ? 0 : (size * random(20, 60)) / 100;
  const corners: Offset[] = [
    [0, 0],
    [long, 0],
    [long, wide],
    ...(wing > 0
      ? ([
          [wing, wide],
          [wing, wide + wing],
          [0, wide + wing],
        ] as const)
      : ([[0, wide]] as const)),
  ];
  return corners.map(([along, aside]) => {
    const [x, y] = [along - long / 2, aside - wide / 2];
    return [east + x * cosine - y * sine, north + x * sine + y * cosine];
  });
}

/** So many houses, scattered so that they lie closest in the middle, each there for the dates that `lasting` gives it. */
export function houses(
  random: Random,
  {
    many,
    across,
    size,
  }: { readonly many: number; readonly across: number; readonly size: readonly [number, number] },
  lasting: (at: number) => Stretch,
): Plan[] {
  return Array.from({ length: many }, (_, at): Plan => {
    const [angle, far] = [(random(0, 3600) * Math.PI) / 1800, ((across / 2) * random(0, 1001)) / 1000];
    const outline = houseAt(random, [far * Math.cos(angle), far * Math.sin(angle)], random(...size));
    return { outline, ...lasting(at) };
  });
}

/** Everything that a test has built on one ball. */
export function buildsOn(
  on: string,
  shapes: readonly Partial<BuiltUp>[],
  ball: Pick<BuiltUp, 'radius' | 'gaps'>,
): Builds {
  return (_, of) => {
    if (of !== on) return [];
    return shapes.map((shape) => ({
      value: { look: 'town', plate: 'none', sheets: [], ...ball, ...shape },
      from: ['the town of a test'],
    }));
  };
}

/** The middle of a face, the edge between two of them, two corners of the cube, and a pole. */
export const PLACES = {
  'the middle of a face': [0.01, 0.02],
  'the edge between two faces': [45, 3],
  'a corner of three faces': [-135, -35.264389682754654],
  'another corner': [45, 35.264389682754654],
  'a pole': [17, 90],
} as const satisfies Readonly<Record<string, Pair>>;

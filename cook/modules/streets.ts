import { CROWDS } from '../../kit/looks/crowds.ts';
import type { Road } from './district.ts';

export interface Period {
  start: number;
  end?: number;
}
export interface Surface {
  from: number;
  kind: 'track' | 'paving' | 'asphalt';
  sure?: 'example';
}

/** One path supplies each depiction. Asphalt includes a wider strip of paving beside the road. */
export function streetLayers(roads: readonly Road[], changes: readonly Surface[], until?: number) {
  const tracks: object[] = [],
    walks: object[] = [],
    lanes: object[] = [];
  for (const [i, { from, kind, sure }] of changes.entries()) {
    const end = changes[i + 1]?.from ?? until;
    const life = { start: from, ...(end !== undefined && { end }) };
    for (const { along, width } of roads) {
      if (kind === 'track') tracks.push({ along, width, life, ...(sure && { sure }) });
      else {
        walks.push({ along, width: width + 6, life });
        if (kind === 'asphalt') lanes.push({ along, width, life });
      }
    }
  }
  return [
    { name: 'track', look: 'soil', material: 'earth', shapes: tracks },
    { name: 'pavements', look: 'paving', material: 'stone', shapes: walks },
    { name: 'carriageways', look: 'asphalt', material: 'asphalt', shapes: lanes },
  ].filter((layer) => layer.shapes.length);
}

interface Activity {
  traffic?: Period;
  side?: 'left' | 'right';
  fullTraffic?: number;
  walkers?: Period | true;
  lamps?: Period;
}

/** A route may have walkers without cars or lamps. No activity owns the simulation clock. */
export function streetActivity(
  roads: readonly Road[],
  { traffic, side, fullTraffic, walkers, lamps }: Activity,
) {
  const walking = roads.filter(({ width }) => width >= 6);
  const groups: object[] = [];
  // Do not put two overlapping streams on a path just because the district has a motor era.
  const vehicle = CROWDS.find((c) => c.name === 'car or cab');
  if (!vehicle) throw new Error('The traffic asset is missing.');
  const motor = traffic
    ? roads.filter(({ width, both }) => width >= vehicle.measures[1] * (both ? 2 : 1))
    : [];
  if (traffic && motor.length)
    groups.push({
      name: 'traffic',
      look: vehicle.name,
      material: 'steel',
      life: traffic,
      ...(fullTraffic !== undefined && { there: [{ share: 0 }, { date: fullTraffic, share: 1 }] }),
      groups: motor.flatMap(({ along, width, both }) => {
        const file = {
          along,
          aside: [both ? (side === 'left' ? -width : width) / 4 : 0],
          apart: 55,
          speed: 7,
        };
        return both ? [file, { ...file, along: along.toReversed() }] : [file];
      }),
    });
  if (walkers && walking.length)
    groups.push({
      name: 'walkers',
      look: 'person',
      ...(walkers !== true && { life: walkers }),
      groups: walking.map(({ along, width }) => {
        const side = width / 2 + 1.7;
        return { along, aside: [-side, side], apart: 22, speed: 1.35 };
      }),
    });
  if (lamps && walking.length)
    groups.push({
      name: 'lamps',
      look: 'lamp',
      material: 'steel',
      life: lamps,
      groups: walking.map(({ along, width }) => {
        const side = width / 2 + 0.6;
        return { along, aside: [-side, side], apart: 37 };
      }),
    });
  return groups;
}

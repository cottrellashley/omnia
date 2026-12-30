/** Exercise the visitor's own tile planner at both entry points.
 *
 * node tools/atlas/metro-coverage.ts visits.json [installed XYZ directory]
 * The first argument receives requests for the batch importer. If a directory
 * is supplied the command also checks every expected file at that location.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import directory from '../../apps/omnia/atlas/directory.json' with { type: 'json' };
import type { Stop } from '../../apps/omnia/atlas/records.ts';
import framing from '../../apps/omnia/metro/framing.json' with { type: 'json' };
import { area, local, plan } from '../../apps/omnia/metro/region.ts';
import anchors from '../../apps/omnia/metro/regions.json' with { type: 'json' };
import type { Pair } from '../../contract/places.ts';

const [output, installed] = process.argv.slice(2);
if (!output)
  throw Error('Give a destination JSON file, followed optionally by a directory of installed XYZ files.');
const frames = framing as unknown as Record<string, { ground: Pair; width: number }>;
const additional = anchors as unknown as Record<string, { coverage?: Pair[] }>;
const aspect = 16 / 10;
const broad = 44_000;
const city = 13_500;
const earliest = 6;
const drawnAt = (point: Pair, span: number) => plan(point, span, aspect);

function widestAtEveryLevel(point: Pair) {
  const level = (span: number) => Math.max(...drawnAt(point, span).map((row) => row.z));
  // Within one zoom and tilt, the widest view includes the narrower ones.
  // Find the actual level transitions without copying the planner's formula.
  // The extra sample below 3 km catches the near-view vertical margin.
  const widths = new Set([earliest, 2999.999, 3000, city]);
  const min = level(city),
    max = level(earliest);
  for (let target = min + 1; target <= max; target++) {
    let left = earliest,
      right = city;
    while (right - left > 0.000001) {
      const mid = (left + right) / 2;
      if (level(mid) >= target) left = mid;
      else right = mid;
    }
    widths.add(left);
  }
  return [...widths];
}

const totals = new Map<string, Set<string>>();
const all = new Set<string>();
const regions: Record<string, { region: Pair; centre: Pair; distance: number; tiles: string[] }> = {};
const missing: string[] = [];
for (const row of directory as unknown as Stop[]) {
  const visit = area(row);
  if (!visit) continue;
  const wanted = new Set<string>();
  function take(name: string, point: Pair, width: number, onlyNine = false, ratio = aspect) {
    const files = totals.get(name) ?? new Set<string>();
    totals.set(name, files);
    for (const tile of plan(point, width, ratio)) {
      if (onlyNine && tile.z !== 9) continue;
      const key = tile.key;
      if (installed && !all.has(key) && !existsSync(join(installed, `${key}.mvt`)))
        missing.push(`${name} · ${row.id} · ${key}`);
      files.add(key);
      wanted.add(key);
      all.add(key);
    }
  }
  take('atlas arrival', row.ground, row.width);
  take('regional arrival', visit.ground, visit.width);
  for (const point of [row.ground, visit.ground, ...(additional[row.id]?.coverage ?? [])]) {
    for (const width of widestAtEveryLevel(point)) take('central zoom', point, width);
    take('44 km view', point, broad);
    take('outer zoom 9', point, 61999.999, true);
  }
  const frame = frames[row.id];
  if (frame) take('framed arrival', frame.ground, frame.width);
  const file = join(import.meta.dirname, '../../apps/omnia/metro/stops', `${row.id}.json`);
  const stops = existsSync(file)
    ? (JSON.parse(readFileSync(file, 'utf8')) as { ground: Pair; width: number }[])
    : [];
  for (const ratio of [aspect, 0.6]) {
    for (const stop of stops)
      for (const width of [stop.width, 1400, 500]) take('dated arrival', stop.ground, width, false, ratio);
    take('timeline', visit.ground, 19500, false, ratio);
  }
  regions[row.id] = {
    region: visit.ground,
    centre: row.ground,
    distance: Math.round(Math.hypot(...local(row.ground, visit.ground))),
    tiles: [...wanted].sort(),
  };
}
writeFileSync(output, JSON.stringify({ aspect, regions }));
console.log(Object.keys(regions).length, 'districts,', all.size, 'distinct requests.');
for (const [name, files] of totals) console.log(name, files.size);
if (missing.length)
  throw Error(`${missing.length} files missing. First requests\n${missing.slice(0, 12).join('\n')}`);

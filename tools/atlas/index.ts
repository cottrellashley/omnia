import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { type District, type Episode, kinds, type Stop, time } from '../../apps/omnia/atlas/records.ts';
import { gregorian } from '../../contract/time/gregorian.ts';

const base = resolve(import.meta.dirname, '../..');
const file = 'apps/omnia/atlas/directory.json';
const calendar = gregorian('2000-01-01').value;
function check(ok: unknown, why: string): asserts ok {
  if (!ok) throw Error(why);
}
function point(p: readonly number[]) {
  return p.length === 2 && Math.abs(p[0] ?? Infinity) <= 180 && Math.abs(p[1] ?? Infinity) <= 90;
}
export function episode(e: Episode): Stop {
  check(e.cover === undefined || e.cover === 'sediment', 'Unknown surface');
  check(e.motion === undefined || e.motion === 'converging', 'Unknown plate motion');
  check(calendar, 'Calendar unavailable');
  const { id, name, ground, width, start, end, location, kind, period } = e;
  check(
    kinds.includes(kind) &&
      name &&
      location &&
      period &&
      e.note &&
      ['illustration', 'observations'].includes(e.basis),
    `${id} needs an event kind, title, location, period, basis and explanation.`,
  );
  check(
    e.sources.length > 0 &&
      e.sources.every((s) => s.title && s.credit && s.licence && /^https?:\/\//.test(s.link)),
    `${id} needs attributed, linked sources.`,
  );
  const from = time(calendar, start),
    to = time(calendar, end);
  check(
    point(ground) && width > 0 && from < to && e.doubt >= 0 && e.frames.length >= 2,
    `${id} needs a location, camera and time window.`,
  );
  let previous = -Infinity;
  for (const [at, x, y, length, breadth, angle, strength] of e.frames) {
    const n = time(calendar, at);
    check(
      n > previous &&
        n >= from &&
        n <= to &&
        point([x, y]) &&
        length >= 0 &&
        breadth >= 0 &&
        Number.isFinite(angle) &&
        strength >= 0 &&
        strength <= 1,
      `${id} has an invalid frame at ${at}`,
    );
    previous = n;
  }
  for (const line of [e.path, e.outline])
    if (line) check(line.length >= 2 && line.every(point), `${id} has invalid geometry.`);
  const focus = e.focus ?? e.frames.reduce((best, f) => (f[6] > best[6] ? f : best))[0];
  check(time(calendar, focus) >= from && time(calendar, focus) <= to, `${id} has focus outside its dates.`);
  const rad = Math.PI / 180;
  const reach = Math.max(
    ...e.frames.map(([, x, y, length, breadth]) => {
      const a =
        Math.sin(((y - ground[1]) * rad) / 2) ** 2 +
        Math.cos(y * rad) * Math.cos(ground[1] * rad) * Math.sin(((x - ground[0]) * rad) / 2) ** 2;
      return 2 * Math.asin(Math.min(1, Math.sqrt(a))) + (length + breadth) / 6371000;
    }),
  );
  return {
    id,
    name,
    kind,
    location,
    period,
    ground,
    width,
    start,
    end,
    focus,
    reach: Math.ceil(reach * 1e5) / 1e5,
  };
}
export function catalogue() {
  const rows: (District | Stop)[] = [];
  const nature = join(base, 'apps/omnia/atlas/nature');
  const cities = join(base, 'content/cosmos/places/cities');
  const names = (folder: string) => (existsSync(folder) ? readdirSync(folder).sort() : []);
  for (const name of names(nature).filter((s) => s.endsWith('.json'))) {
    const e = episode(JSON.parse(readFileSync(join(nature, name), 'utf8')));
    check(basename(name, '.json') === e.id, `Check the file name of ${name}`);
    rows.push(e);
  }
  const sites = new Map<string, { at: readonly [number, number]; link: string }>();
  for (const line of readFileSync(join(base, 'tools/gather/atlas_cities.tsv'), 'utf8')
    .trim()
    .split('\n')
    .slice(1)) {
    const [id, , , , , , , , x, y, link] = line.split('\t');
    if (!id || !link) continue;
    const at = [Number(x), Number(y)] as const;
    check(point(at) && link.startsWith('https://'), `Invalid site for ${id}`);
    sites.set(id, { at, link });
  }
  for (const id of names(cities)) {
    const path = join(cities, id, 'centre.module.json');
    if (!existsSync(path)) continue;
    const m = JSON.parse(readFileSync(path, 'utf8'));
    const r = m.parts.find((p: { use: string }) => p.use === 'district/3')?.data;
    check(
      r && point(r.centre) && r.arrival > 0 && r.plots.length && r.streets.length,
      `${id} needs district/3 geometry and an arrival width.`,
    );
    const [name, ...rest] = r.name.split(' · ');
    rows.push({
      id,
      name,
      kind: 'district',
      location: rest.join(' · ') || 'Local district',
      ground: r.centre,
      width: r.arrival,
      across: r.across,
      ...(sites.has(id) && { site: sites.get(id) as { at: readonly [number, number]; link: string } }),
      start: r.start,
      end: r.survey,
      focus: r.survey,
      period: `${r.start}–${r.survey}`,
      buildings: r.plots.length,
      streets: r.streets.length,
    });
  }
  const ids = new Set<string>();
  for (const r of rows) {
    check(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(r.id) && !ids.has(r.id), `Duplicate or invalid Atlas id ${r.id}`);
    ids.add(r.id);
  }
  return rows;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const rows = catalogue();
  writeFileSync(join(base, file), JSON.stringify(rows));
  execFileSync(join(base, 'node_modules/.bin/biome'), ['format', '--write', file], { cwd: base });
  console.log('Wrote', rows.length, 'Earth visits.');
}

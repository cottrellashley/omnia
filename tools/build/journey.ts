import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { cook } from '../../cook/command/cook.ts';
import { worldAsked } from '../../cook/command/recipes.ts';

/** Prepare one private release, separate from the two small worlds shipped by npm run build. */
const [recipes, imagery, assets] = process.argv.slice(2);
if (!recipes || !imagery || !assets)
  throw new Error('Give the folders for the recipes, the survey and the material assets.');
const read = worldAsked('cook', [recipes]);
if ('fault' in read) throw new Error(read.fault);
const { world } = read;
const { name, calendar, present } = world.release;
if (!/^[a-z0-9_-]+$/i.test(name)) throw new Error('Choose a simple release name.');
const matter = resolve(assets);
const ground = world.parts.find((p) => p.kind === 'ground');
const town = world.things.find((t) => t.id === ground?.of);
const body = world.parts.find((p) => p.kind === 'body' && p.of === town?.parent);
if (!ground || !town?.place || !('ground' in town.place) || !body || body.kind !== 'body' || !body.phases[0])
  throw new Error('Give a town with ground on a body.');
const site = resolve('cooked');
const out = join(site, name);
const center = town.place.ground;
const survey = JSON.parse(readFileSync(join(imagery, 'manifest.json'), 'utf8')) as {
  projection: string;
  center: [number, number];
  levels: {
    file: string;
    span: number;
    west: number;
    east: number;
    north: number;
    south: number;
    credit: string;
  }[];
};
if (
  survey.projection !== 'EPSG:4326' ||
  !survey.levels.length ||
  survey.center.length !== 2 ||
  survey.center.some((n, i) => !Number.isFinite(n) || Math.abs(n - (center[i] ?? 0)) > 0.00001)
)
  throw new Error('Centre a longitude and latitude survey on the town.');
let previous = Infinity;
for (const { file, span, west, east, north, south, credit } of survey.levels) {
  if (
    ![west, east, north, south, span].every(Number.isFinite) ||
    !(west < center[0] && east > center[0] && south < center[1] && north > center[1]) ||
    !credit?.trim()
  )
    throw new Error('Give bounds around the site and a credit for each survey image.');
  if (previous === Infinity && (west !== -180 || east !== 180 || north !== 90 || south !== -90))
    throw new Error('The first image must cover the globe.');
  if (
    basename(file) !== file ||
    !file.match(/^[a-z\d_-]+\.(?:png|webp|jpg|jpeg)$/i) ||
    !existsSync(join(imagery, file))
  )
    throw new Error('Supply local files for survey levels.');
  if (!(span > 0 && span < previous)) throw new Error('Give the survey levels in order of decreasing width.');
  previous = span;
}
const surfaces: Record<string, string> = {};
function register(key: string, material: string) {
  if (surfaces[key] && surfaces[key] !== material)
    throw new Error(`Two materials share the look ${key}. Give them different looks.`);
  if (!/^[a-z0-9_-]+$/i.test(material) || !existsSync(join(matter, `${material}.json`)))
    throw new Error(`Supply the close view of ${material} for ${key}.`);
  surfaces[key] = material;
}
for (const style of ground.styles) {
  register(`roof/${style.roof.look}`, style.roof.material ?? '');
  register(`wall/${style.walls}`, style.material ?? '');
}
if (!(await cook([recipes], site, console.log))) throw new Error('The release could not be cooked.');
mkdirSync(join(out, 'images'), { recursive: true });
mkdirSync(join(out, 'matter'), { recursive: true });
for (const { file } of survey.levels) {
  copyFileSync(join(imagery, file), join(out, 'images', file));
}
for (const material of new Set(Object.values(surfaces)))
  copyFileSync(join(assets, `${material}.json`), join(out, 'matter', `${material}.json`));
const earliest = ground.buildings
  .map((b) => b.life?.start.date ?? town.life.start.date)
  .sort((a, b) => a.day - b.day || a.nanoseconds - b.nanoseconds)[0];
const globe = join(imagery, 'planet.json');
const planet = existsSync(globe) ? JSON.parse(readFileSync(globe, 'utf8')) : undefined;
if (planet) {
  if (
    planet.local !== 5 ||
    !Number.isInteger(planet.finest) ||
    planet.finest < 5 ||
    planet.finest > 15 ||
    !planet.credit ||
    !planet.tiles.startsWith('https://')
  )
    throw new Error('Invalid geographic tile description.');
  for (let row = 0; row < 32; row++) {
    const dest = join(out, 'images', 'globe', String(row));
    mkdirSync(dest, { recursive: true });
    for (let col = 0; col < 64; col++) {
      copyFileSync(join(imagery, 'globe', String(row), `${col}.jpg`), join(dest, `${col}.jpg`));
    }
  }
}
const roads = join(imagery, 'streets.json');
const streets = existsSync(roads) ? JSON.parse(readFileSync(roads, 'utf8')) : undefined;
if (streets) {
  if (!Number.isFinite(streets.span) || streets.span <= 0 || !streets.credit)
    throw new Error('Give a street width and source.');
  copyFileSync(join(imagery, 'streets.png'), join(out, 'images', 'streets.png'));
}
const cloudRecord = join(imagery, 'clouds.json');
const clouds = existsSync(cloudRecord) ? JSON.parse(readFileSync(cloudRecord, 'utf8')) : undefined;
if (clouds) copyFileSync(join(imagery, 'clouds.jpg'), join(out, 'images', 'clouds.jpg'));
const coasts = join(imagery, 'land.json');
const land = existsSync(coasts) ? JSON.parse(readFileSync(coasts, 'utf8')) : undefined;
if (land) {
  if (!Number.isFinite(land.span) || land.span <= 0 || !land.credit)
    throw new Error('Give the local coast span and the sources of both masks.');
  for (const file of ['land.png', 'harbour.png'])
    copyFileSync(join(imagery, file), join(out, 'images', file));
}
const avenuesFile = join(imagery, 'avenues.json');
const avenues = existsSync(avenuesFile) ? JSON.parse(readFileSync(avenuesFile, 'utf8')) : undefined;
if (avenues) {
  if (!Number.isFinite(avenues.span) || avenues.span <= 0 || !avenues.credit)
    throw new Error('Give the regional street span and its source.');
  copyFileSync(join(imagery, 'avenues.png'), join(out, 'images', 'avenues.png'));
}

function point(value: unknown): value is [number, number] {
  return Array.isArray(value) && value.length === 2 && value.every(Number.isFinite);
}

function harbourData(value: unknown) {
  if (
    !value ||
    typeof value !== 'object' ||
    !('credit' in value) ||
    typeof value.credit !== 'string' ||
    !value.credit.trim() ||
    !('routes' in value) ||
    !Array.isArray(value.routes) ||
    !('ports' in value) ||
    !Array.isArray(value.ports)
  )
    throw new Error('Give harbour.json a credit, a list of routes and a list of ports.');
  const { routes, ports, credit } = value;
  for (const [index, route] of routes.entries()) {
    const line: unknown = route?.line;
    if (
      !Array.isArray(line) ||
      line.length < 2 ||
      !line.every(point) ||
      !line.some(([x, y]) => x !== line[0]?.[0] || y !== line[0]?.[1]) ||
      !Number.isSafeInteger(route.since) ||
      !Number.isSafeInteger(route.density) ||
      route.density < 1
    )
      throw new Error(
        `Harbour route ${index + 1} needs a line through distinct points, a start year and a positive whole density.`,
      );
  }
  for (const [index, port] of ports.entries()) {
    if (
      !point(port?.from) ||
      !point(port.to) ||
      !point(port.out) ||
      Math.hypot(...port.out) === 0 ||
      !Number.isSafeInteger(port.since) ||
      !Number.isSafeInteger(port.until) ||
      port.until <= port.since ||
      !Number.isFinite(port.length) ||
      port.length <= 0 ||
      !Number.isSafeInteger(port.count) ||
      port.count < 1
    )
      throw new Error(
        `Harbour port ${index + 1} needs two points, a direction out, years in order, a positive pier length and a positive whole count.`,
      );
  }
  return { routes, ports, credit };
}

/** The survey records four bounds. The shader uses the half-sizes of the centred rectangle. */
function roofCut(bounds: unknown, span: number): [number, number] | undefined {
  if (bounds === undefined) return;
  if (!Array.isArray(bounds) || bounds.length !== 4 || !bounds.every(Number.isFinite))
    throw new Error('Give the roof cut as west, south, east and north in metres.');
  const [west, south, east, north] = bounds;
  if (
    east <= 0 ||
    north <= 0 ||
    west >= 0 ||
    south >= 0 ||
    Math.max(east, north) > span / 2 ||
    Math.abs(west + east) > 1e-6 ||
    Math.abs(south + north) > 1e-6
  )
    throw new Error('Centre the roof cut on the town and keep it inside the roof map.');
  return [east, north];
}

function datedSurvey(imagery: string) {
  const load = (name: string) => JSON.parse(readFileSync(join(imagery, `${name}.json`), 'utf8'));
  const growth = load('growth'),
    roofs = load('roofs'),
    spans = load('spans');
  if (
    ![growth, roofs, spans].every((m) => Number.isFinite(m.span) && m.span > 0 && m.credit) ||
    growth.span !== spans.span ||
    growth.span !== avenues?.span ||
    !Number.isInteger(spans.offset)
  )
    throw new Error(
      'Give the dated survey a common road, regional and crossing extent and a valid year offset.',
    );
  for (const layer of [growth, roofs, spans]) {
    const point = layer.center ?? layer.meta?.center;
    if (!Array.isArray(point) || point[0] !== center[0] || point[1] !== center[1])
      throw new Error('Centre the dated survey on the town.');
  }
  const record = JSON.parse(readFileSync(join(out, 'record.json'), 'utf8')) as {
    makings: { sort: string; pages: string[] }[];
  };
  const pages = [...new Set(record.makings.filter((m) => m.sort === 'stays').flatMap((m) => m.pages))].sort();
  if (!pages.length) throw new Error('Give the dated survey at least one page of stays.');
  const cut = roofCut(roofs.cut, roofs.span);
  const harbour = existsSync(join(imagery, 'harbour.json')) ? harbourData(load('harbour')) : undefined;
  for (const file of ['growth.png', 'roofs.png', 'spans.png'])
    copyFileSync(join(imagery, file), join(out, 'images', file));
  if (!Number.isInteger(growth.first) || !Number.isInteger(growth.last) || growth.last <= growth.first)
    throw new Error('Give the first and last years of the growth map.');
  const rivers = existsSync(join(imagery, 'rivers.json')) ? load('rivers') : undefined;
  if (rivers) {
    if (
      !rivers.credit ||
      !Number.isFinite(rivers.span) ||
      rivers.span <= 0 ||
      rivers.center?.[0] !== center[0] ||
      rivers.center?.[1] !== center[1]
    )
      throw new Error('Align dated shorelines to the survey.');
    copyFileSync(join(imagery, 'rivers.png'), join(out, 'images', 'rivers.png'));
  }
  return {
    pages,
    cut,
    harbour,
    riverSpan: rivers?.span,
    span: growth.span,
    roofSpan: roofs.span,
    first: growth.first,
    last: growth.last,
    offset: spans.offset,
    credit: [growth.credit, roofs.credit, spans.credit, rivers?.credit, harbour?.credit]
      .filter(Boolean)
      .join(' · '),
  };
}
const route = {
  aerial: existsSync(join(imagery, 'growth.json')) ? datedSurvey(imagery) : undefined,
  avenues,
  land,
  clouds,
  streets,
  planet,
  body: body.of,
  name: town.names[0]?.name,
  center: town.place.ground,
  radius: body.phases[0].radius,
  earliest,
  calendar,
  present,
  first: town.life.start.date,
  heading: ground.heading,
  across: ground.across,
  surfaces,
  levels: survey.levels.map((l) => ({ ...l, file: `images/${l.file}` })),
  sources: world.sources,
};
writeFileSync(join(out, 'journey.json'), JSON.stringify(route));
console.log(`Run npm run visit -- ${name} to open this local release.`);

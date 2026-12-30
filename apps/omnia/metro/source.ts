import { PMTiles } from 'pmtiles';
import { type Feature, geometry } from './source-geometry.ts';

export type { Feature };
export type Layer = 'base' | 'transportation' | 'buildings';

const env = (
  import.meta as ImportMeta & {
    readonly env?: { readonly VITE_OMNIA_METRO_URL?: string; readonly DEV?: boolean };
  }
).env;
const configured = env?.VITE_OMNIA_METRO_URL?.trim();
const endpoint = configured ? configured.replace(/\/+$/, '') : undefined;
const local =
  typeof location !== 'undefined' && ['localhost', '127.0.0.1', '::1', '[::1]'].includes(location.hostname);

/** A public build does not contact the inspection service. */
export const metroEnabled = endpoint !== undefined || local;

async function hosted(path: string, signal: AbortSignal, optionalLocal = false) {
  const response = await fetch(path, { signal });
  if (response.status === 204 || response.status === 404) return;
  if (!response.ok) throw new Error(`Map tile unavailable (${response.status}).`);
  if (response.headers.get('content-type')?.includes('text/html')) {
    // Development servers may answer a missing optional tile with their index page.
    if (optionalLocal) return;
    throw new Error('Expected a vector tile but received an HTML page.');
  }
  const data = await response.arrayBuffer();
  if (!data.byteLength) return;
  const header = new Uint8Array(data, 0, Math.min(2, data.byteLength));
  // Usually the CDN sets Content-Encoding and the browser decompresses.
  // A static file server may return the same compressed bytes directly.
  if (header[0] === 31 && header[1] === 139) {
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
    return await new Response(stream).arrayBuffer();
  }
  return data;
}

// The inspection archives roll over. Keep a single release for every layer
// throughout a session. Consumers can use the prepared map without this feed.
const catalog = 'https://stac.overturemaps.org/catalog.json';
const bucket = 'https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles';
const pinned = '2026-12-16.0';
const sources = new Map<Layer, PMTiles>();
let version: Promise<string> | undefined;

async function current() {
  try {
    const response = await fetch(catalog, { signal: AbortSignal.timeout(2500) });
    if (response.ok) {
      const { latest } = await response.json();
      if (typeof latest === 'string' && /^\d{4}-\d{2}-\d{2}\.\d+$/.test(latest)) return latest;
    }
  } catch {
    // The archive may still be available during a catalogue outage.
  }
  return pinned;
}

/** Slippy-map coordinates. Base reaches z13, buildings and streets reach z14. */
export async function loadTile(
  z: number,
  x: number,
  y: number,
  layer: Layer,
  signal: AbortSignal,
): Promise<Feature[]> {
  signal.throwIfAborted();
  if (!metroEnabled) return [];
  if (endpoint !== undefined) {
    const data = await hosted(`${endpoint}/${layer}/${z}/${x}/${y}.mvt`, signal);
    signal.throwIfAborted();
    return data ? geometry(data, z, x, y, layer) : [];
  }
  // A local atlas installation is read before any request to the inspection archive.
  if (local) {
    const localData = await hosted(`/metro/modern/${layer}/${z}/${x}/${y}.mvt`, signal, true);
    signal.throwIfAborted();
    if (localData) return geometry(localData, z, x, y, layer);
  }
  // A built local installation must remain entirely local outside its coverage.
  if (!local || !env?.DEV) return [];
  version ??= current();
  const release = await version;
  signal.throwIfAborted();
  let archive = sources.get(layer);
  if (!archive) {
    archive = new PMTiles(`${bucket}/${release}/${layer}.pmtiles`);
    sources.set(layer, archive);
  }
  try {
    const tile = await archive.getZxy(z, x, y, signal);
    signal.throwIfAborted();
    return tile ? geometry(tile.data, z, x, y, layer) : [];
  } catch (error) {
    // A failed shared header or directory request must not poison later visits.
    if (!signal.aborted && sources.get(layer) === archive) sources.delete(layer);
    throw error;
  }
}

/** An independently hosted building observation in the same XYZ format. */
export async function loadSurvey(
  urlRoot: string,
  z: number,
  x: number,
  y: number,
  signal: AbortSignal,
): Promise<Feature[]> {
  signal.throwIfAborted();
  const base = urlRoot.replace(/\/+$/, '');
  const data = await hosted(
    /\.mvt(?:[?#]|$)/i.test(base) ? base : `${base}/buildings/${z}/${x}/${y}.mvt`,
    signal,
  );
  signal.throwIfAborted();
  return data ? geometry(data, z, x, y, 'buildings') : [];
}

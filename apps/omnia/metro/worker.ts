/// <reference types="vite/client" />
import { mesh } from './geometry.ts';
import { packed } from './packing.ts';
import type { Request } from './region.ts';
import { loadSurvey, loadTile } from './source.ts';

const surveys = import.meta.glob<string>('./past/*/buildings/*/*/*.mvt', {
  query: '?url&no-inline',
  import: 'default',
  eager: true,
});
const historic = import.meta.glob<{
  roman: (z: number, x: number, y: number) => import('./source.ts').Feature[];
}>('./londinium.ts');
const queue = new Map<string, AbortController>();
const send = self as unknown as { postMessage: (message: unknown, transfer: Transferable[]) => void };
self.onmessage = async ({ data }: MessageEvent<Request & { cancel?: boolean }>) => {
  const { key, z, x, y, layer } = data;
  if (data.cancel) {
    queue.get(key)?.abort();
    return;
  }
  const token = new AbortController();
  queue.set(key, token);
  try {
    const uri = data.era ? surveys[`./past/${data.era}/buildings/${z}/${x}/${y}.mvt`] : undefined;
    const roman = historic['./londinium.ts'];
    const features =
      data.era === 'roman' && roman
        ? (await roman()).roman(z, x, y)
        : uri
          ? await loadSurvey(uri, z, x, y, token.signal)
          : data.era
            ? []
            : await loadTile(z, x, y, layer, token.signal);
    if (token.signal.aborted) return;
    const geometry = mesh(features, z, x, y);
    const flat = packed(geometry.flat),
      houses = packed(geometry.houses);
    if (!token.signal.aborted)
      send.postMessage({ key, flat, houses, count: features.length }, [flat.data.buffer, houses.data.buffer]);
  } catch (e) {
    if (!token.signal.aborted) send.postMessage({ key, error: String(e) }, []);
  } finally {
    if (queue.get(key) === token) queue.delete(key);
  }
};

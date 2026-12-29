import { type BorderIndex, type BorderPeriod, type Period, parseIndex, readPeriod } from './records.ts';

// Vite gives each immutable data file a content address. A file name from the index
// cannot send the browser elsewhere. Only the selected period is requested.
const files: Readonly<Record<string, URL>> = {
  'borders-01.json': new URL('./data/borders-01.atlas', import.meta.url),
  'borders-02.json': new URL('./data/borders-02.atlas', import.meta.url),
  'borders-03.json': new URL('./data/borders-03.atlas', import.meta.url),
  'borders-04.json': new URL('./data/borders-04.atlas', import.meta.url),
  'borders-05.json': new URL('./data/borders-05.atlas', import.meta.url),
  'borders-06.json': new URL('./data/borders-06.atlas', import.meta.url),
  'borders-07.json': new URL('./data/borders-07.atlas', import.meta.url),
  'borders-08.json': new URL('./data/borders-08.atlas', import.meta.url),
  'borders-09.json': new URL('./data/borders-09.atlas', import.meta.url),
  'borders-10.json': new URL('./data/borders-10.atlas', import.meta.url),
  'borders-11.json': new URL('./data/borders-11.atlas', import.meta.url),
  'borders-12.json': new URL('./data/borders-12.atlas', import.meta.url),
  'borders-13.json': new URL('./data/borders-13.atlas', import.meta.url),
  'borders-14.json': new URL('./data/borders-14.atlas', import.meta.url),
  'borders-15.json': new URL('./data/borders-15.atlas', import.meta.url),
};
async function request(url: URL) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Could not load these borders.');
  return response.json();
}
let loaded: Promise<BorderIndex> | undefined;
export function catalogue() {
  loaded ??= request(new URL('./data/borders.atlas', import.meta.url))
    .then(parseIndex)
    .catch((error) => {
      loaded = undefined;
      throw error;
    });
  return loaded;
}

async function fetchPeriod(index: BorderIndex, period: Period) {
  const file = files[period.file];
  if (!file) throw new Error('Unknown atlas period.');
  return readPeriod(await request(file), period, index);
}

/** Rewinds usually revisit the previous file. Keep two decoded, sharing in-flight requests. */
export function periodCache(index: BorderIndex, fetch = fetchPeriod) {
  const ready = new Map<string, BorderPeriod>();
  const pending = new Map<string, Promise<BorderPeriod>>();
  function take(period: Period) {
    const hit = ready.get(period.file);
    if (hit) {
      ready.delete(period.file);
      ready.set(period.file, hit);
    }
    return hit;
  }
  function load(period: Period) {
    const cached = take(period);
    if (cached) return Promise.resolve(cached);
    const waiting = pending.get(period.file);
    if (waiting) return waiting;
    const work = fetch(index, period)
      .then((data) => {
        ready.set(period.file, data);
        if (ready.size > 2) {
          const oldest = ready.keys().next().value;
          if (oldest) ready.delete(oldest);
        }
        return data;
      })
      .finally(() => pending.delete(period.file));
    pending.set(period.file, work);
    return work;
  }
  return { take, load };
}

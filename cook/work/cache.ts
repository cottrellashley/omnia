import { createReadStream, createWriteStream, renameSync, rmSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { pipeline } from 'node:stream/promises';
import type { CookRecord, Making } from './record.ts';

/** Valid JSON, with each making or cached computation on a separate line. A global cook can
 * exceed the maximum size of a JavaScript string even while all its individual pages are tiny. */
function* lines(record: CookRecord) {
  yield `{"cook":${JSON.stringify(record.cook)},\n"pieces":{\n`;
  function* entries(values: Readonly<Record<string, unknown>>) {
    let prefix = '';
    for (const [key, value] of Object.entries(values)) {
      if (value === undefined) continue;
      yield `${prefix + JSON.stringify(key)}:${JSON.stringify(value)}`;
      prefix = ',\n';
    }
  }
  yield* entries(record.pieces);
  yield '\n},\n"makings":[\n';
  for (const [i, row] of record.makings.entries()) yield (i ? ',\n' : '') + JSON.stringify(row);
  yield '\n],\n"steps":{\n';
  yield* entries(record.steps);
  yield '\n}}\n';
}
function* chunks(record: CookRecord) {
  let batch = '';
  for (const line of lines(record)) {
    batch += line;
    if (batch.length >= 256 * 1024) {
      yield batch;
      batch = '';
    }
  }
  if (batch) yield batch;
}
export async function writeRecord(path: string, record: CookRecord) {
  const temporary = `${path}.unfinished`;
  try {
    await pipeline(chunks(record), createWriteStream(temporary));
    renameSync(temporary, path);
  } finally {
    rmSync(temporary, { force: true });
  }
}
export async function readRecord(path: string): Promise<CookRecord> {
  const feed = createReadStream(path);
  const input = createInterface({ input: feed, crlfDelay: Infinity });
  const pieces: Record<string, string> = Object.create(null);
  const steps: Record<string, unknown> = Object.create(null);
  const makings: Making[] = [];
  let cook: string | undefined,
    section = 'start';
  try {
    for await (const line of input) {
      if (section === 'start') {
        if (line.endsWith('}')) return JSON.parse(line) as CookRecord;
        cook = JSON.parse(`${line.slice(0, -1)}}`).cook;
        section = 'header';
      } else if (line === '"pieces":{' && section === 'header') section = 'pieces';
      else if (line === '},' && section === 'pieces') section = 'after pieces';
      else if (line === '"makings":[' && section === 'after pieces') section = 'makings';
      else if (line === '],' && section === 'makings') section = 'after makings';
      else if (line === '"steps":{' && section === 'after makings') section = 'steps';
      else if (line === '}}' && section === 'steps') section = 'done';
      else if (line !== '') {
        const text = line.endsWith(',') ? line.slice(0, -1) : line;
        if (section === 'makings') makings.push(JSON.parse(text));
        else if (section === 'steps' || section === 'pieces')
          Object.assign(section === 'steps' ? steps : pieces, JSON.parse(`{${text}}`));
        else throw Error(`Unexpected build record in ${path}`);
      }
    }
  } finally {
    input.close();
    feed.destroy();
  }
  if (cook === undefined || section !== 'done') throw Error(`Incomplete build record in ${path}`);
  return { cook, pieces, makings, steps };
}

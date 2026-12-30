import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import type { RecipeFile } from '../../contract/world.ts';
import { fileOf, recipesOf } from '../pack/recipes.ts';
import { shoreSupport } from './shore.ts';

/** Little-endian pairs are bound to the exact source survey, including row order.
 * A zero leaves a row alone. Use explicit life records for dates beyond this compact range. */
function column(bytes: string, count: number) {
  const decoded = inflateSync(Buffer.from(bytes, 'base64'), { maxOutputLength: Math.max(1, 2 * count) });
  if (decoded.length !== count * 2) throw new Error('The length of a date column differs from the survey.');
  return (index: number) => decoded.readInt16LE(index * 2);
}
interface Survey {
  buildings: Record<string, unknown>[];
  layers: { name: string; look?: string; shapes: Record<string, unknown>[] }[];
  crowds: Record<string, unknown>[];
  evidence: Record<string, unknown>[];
}
interface Dates {
  starts?: Record<string, number | string>;
  cover?: Survey['layers'];
  shores?: Survey['layers'];
  source: string;
  sha256: string;
  years: string;
  earlier: string;
  heights: string;
  style: string;
  layers: Record<string, string>;
  crowds: Record<string, number>;
}

/** Expand once in the cook. The usual readers validate all the resulting lives and shapes.
 * A replacement pack supplies its own chronology. Nothing new is read by the browser. */
export function withChronologies(files: readonly RecipeFile[], top: string): readonly RecipeFile[] {
  const starts = new Map<string, number | string>();
  const expanded = files.map((file) => {
    const path = resolve(top, `${file.path}.dates`);
    if (!file.path.endsWith('.json') || !existsSync(path)) return file;
    const dates = JSON.parse(readFileSync(path, 'utf8')) as Dates;
    for (const [key, year] of Object.entries(dates.starts ?? {})) {
      if (starts.has(key)) throw new Error(`Two surveys give a start for ${key}.`);
      starts.set(key, year);
    }
    return dateSurvey(file, dates);
  });
  if (!starts.size) return expanded;
  const applied = expanded.map((file) => {
    if (!file.text.includes('thing') || ![...starts.keys()].some((id) => file.text.includes(id))) return file;
    let changed = false;
    const updated = recipesOf(file).map((record) => {
      const id = record.thing;
      if (typeof id !== 'string' || !starts.has(id)) return record;
      changed = true;
      const start = starts.get(id);
      starts.delete(id);
      return { ...record, life: { ...(record.life as object), start } };
    });
    return changed ? fileOf(file.path, updated) : file;
  });
  if (starts.size) throw new Error(`Survey names unknown things: ${[...starts.keys()].join(', ')}`);
  return applied;
}
export function dateSurvey(file: RecipeFile, dates: Dates): RecipeFile {
  const { text, path } = file;
  if (createHash('sha256').update(text).digest('hex') !== dates.sha256)
    throw new Error(`Date columns belong to a different revision of ${path}. Rebuild them from this survey.`);
  const items = JSON.parse(text) as Survey[];
  const [survey] = items;
  if (!survey || items.length !== 1) throw new Error('Date one ground survey at a time.');
  const count = survey.buildings.length;
  const year = column(dates.years, count),
    earlier = column(dates.earlier, count),
    height = column(dates.heights, count);
  const inferred: Record<string, unknown>[] = [];
  for (const [name, values] of Object.entries(dates.layers)) {
    const layer = survey.layers.find((l) => l.name === name);
    if (!layer) throw new Error(`No layer called ${name}`);
    const from = column(values, layer.shapes.length);
    for (const [i, shape] of layer.shapes.entries())
      if (from(i) && !shape.life) {
        shape.life = { start: from(i) };
        if (
          dates.shores?.length &&
          layer.look !== 'bridge' &&
          layer.look !== 'pier' &&
          layer.look !== 'water'
        )
          inferred.push(shape);
      }
  }
  if (dates.cover) survey.layers.splice(1, 0, ...dates.cover);
  if (dates.shores?.length) {
    const water = survey.layers.findIndex((layer) => layer.name === 'water');
    if (water < 0) throw new Error('The survey has no water layer.');
    survey.layers.splice(water + 1, 0, ...dates.shores);
  }
  const shore = dates.shores?.length ? shoreSupport(dates.shores, survey.layers) : undefined;
  if (shore) {
    for (const shape of inferred) {
      const life = shape.life as { start: number };
      life.start = Math.max(life.start, shore.on(shape));
    }
  }
  const former: Record<string, unknown>[] = [];
  for (const [i, b] of survey.buildings.entries()) {
    if (b.life || !year(i)) continue;
    const supported = shore?.on(b) ?? -Infinity;
    const start = Math.max(Math.abs(year(i)), supported);
    b.life = { start };
    b.construction = 'rise';
    b.sure = year(i) > 0 ? 'worked out' : 'made up';
    if (!earlier(i)) continue;
    if (b.from || !b.outline || earlier(i) >= Math.abs(year(i)) || height(i) <= 0)
      throw new Error('An earlier house must occupy the ground before its replacement.');
    if (supported >= start) continue;
    former.push({
      outline: b.outline,
      ...(b.yards ? { yards: b.yards } : {}),
      style: dates.style,
      height: height(i),
      life: { start: Math.max(earlier(i), supported), end: start },
      sure: 'made up',
    });
  }
  for (const house of former) survey.buildings.push(house);
  for (const [name, start] of Object.entries(dates.crowds)) {
    const crowd = survey.crowds.find((c) => c.name === name);
    if (!crowd) throw new Error(`No crowd called ${name}`);
    crowd.life ??= { start };
  }
  shore?.crowds(survey.crowds);
  survey.evidence.push({ source: dates.source, sure: 'worked out', facts: ['buildings'] });
  return { path, text: JSON.stringify(items) };
}

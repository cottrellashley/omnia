import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, Worker, workerData } from 'node:worker_threads';
import { type Reader, read } from '../../contract/reading.ts';
import { areaOf } from './cells.ts';
import { type Box, type Building, type Region, region, square, ways } from './facts.ts';
import { habits } from './habits.ts';
import { meets, Past, ROOM, RULES } from './past.ts';

/*
 * Works out the past of a region:
 *
 *   node tools/past/work-out.ts <folder of facts> <habits.json> <folder for the answer>
 *
 * CONTRIBUTING.md says what the facts are, and what the answer holds.
 */

interface Work {
  readonly facts: string;
  readonly habits: string;
  readonly out: string;
  readonly part: number;
  readonly parts: number;
}

/** Reads a file, or says what is wrong with it, and where. */
function told<Value>(reader: Reader<Value>, path: string): Value {
  const { value, faults = [] } = read(reader, JSON.parse(readFileSync(path, 'utf8')));
  if (value !== undefined) return value;
  const lines = faults.slice(0, 20).map((fault) => `  ${fault.path.join(', ')}: ${fault.said}`);
  throw new Error(`${path} cannot be used.\n${lines.join('\n')}`);
}

/** The squares of a region, by column and row. */
function squaresOf({
  box: [west, south, east, north],
  square,
}: Region): readonly (readonly [number, number])[] {
  const [wide, high] = [Math.ceil((east - west) / square), Math.ceil((north - south) / square)];
  return Array.from({ length: wide * high }, (_, at) => [at % wide, Math.floor(at / wide)] as const);
}

function workOut({ facts, habits: file, out, part, parts }: Work): void {
  const place = told(region, `${facts}/region.json`);
  const squares = squaresOf(place);
  const [west, south] = place.box;
  const held = new Map<string, readonly Building[]>();
  const buildingsIn = (column: number, row: number): readonly Building[] => {
    const name = `${column}_${row}`;
    const path = `${facts}/squares/${name}.json`;
    const buildings = held.get(name) ?? (existsSync(path) ? told(square, path).buildings : []);
    held.set(name, buildings);
    return buildings;
  };
  const past = new Past(place, told(habits, file), told(ways, `${facts}/ways.json`), (cells) => {
    const isTown = new Uint8Array(cells.count);
    for (const [column, row] of squares) {
      for (const { ring } of buildingsIn(column, row)) {
        const [x, y] = ring[0] as readonly [number, number];
        for (const right of [-1, 0, 1]) {
          for (const up of [-1, 0, 1]) {
            const cell = cells.at(x + right * cells.step, y + up * cells.step);
            if (cell >= 0) isTown[cell] = 1;
          }
        }
      }
      held.clear();
    }
    return isTown;
  });
  const { rules, streets, roads, piers } = past;
  if (part === 0) {
    const { dates, blocks } = rules;
    const { cells, land, settled, cleared } = dates.reach;
    const sheet = ({ west, south, step, wide, high }: typeof cells) => ({ west, south, step, wide, high });
    const save = (name: string, numbers: NodeJS.ArrayBufferView) => writeFileSync(`${out}/${name}`, numbers);
    save('land.u8', land);
    save('settled.f32', settled);
    save('cleared.f32', cleared);
    save('made.f32', dates.made);
    save('wet.u8', dates.wet);
    save(
      'blocks.f32',
      Float32Array.from(blocks.block, (block) => blocks.made[block - 1] ?? 0),
    );
    const lines = {
      name: place.name,
      box: place.box,
      square: place.square,
      rules: RULES,
      today: place.today,
      coarse: sheet(cells),
      fine: sheet(dates.cells),
      streets: streets.map(({ to, ...street }) => ({ ...street, ...(to < place.today && { to }) })),
      roads,
      piers,
    };
    writeFileSync(`${out}/region.json`, JSON.stringify(lines));
  }
  const rounded = (number: number) => Math.round(number * 100) / 100;
  for (const [at, [column, row]] of squares.entries()) {
    if (at % parts !== part) continue;
    const left = west + column * place.square;
    const low = south + row * place.square;
    const box: Box = [left, low, left + place.square, low + place.square];
    const own = buildingsIn(column, row);
    const around = [-1, 0, 1].flatMap((right) =>
      [-1, 0, 1].flatMap((up) => buildingsIn(column + right, row + up)),
    );
    const buildings = around.filter(({ ring }) => meets(ring, box, ROOM) && areaOf(ring) > 4);
    for (const name of held.keys()) if (Math.abs(Number(name.split('_')[1]) - row) > 1) held.delete(name);
    const { years, gone } = past.in(box, { buildings });
    const yearOf = new Map(buildings.map(({ id }, number) => [id, years[number] as number]));
    if (own.length + gone.length === 0) continue;
    const lines = {
      buildings: own.flatMap(({ id }) => (yearOf.has(id) ? [[id, rounded(yearOf.get(id) as number)]] : [])),
      gone: gone.map(({ id, sort, at: [x, y], way, width, depth, height, rise, chance, from, to }) =>
        [id, sort, x, y, ...way, width, depth, height, rise, chance, from, to].map((one) =>
          typeof one === 'number' ? Math.round(one * 1000) / 1000 : one,
        ),
      ),
    };
    writeFileSync(`${out}/squares/${column}_${row}.json`, JSON.stringify(lines));
  }
}

if (isMainThread) {
  const [facts, habits, out] = process.argv.slice(2);
  if (!facts || !habits || !out) {
    console.error('Say which facts, which habits, and where to: work-out.ts <facts> <habits.json> <folder>');
    process.exit(1);
  }
  mkdirSync(`${out}/squares`, { recursive: true });
  const parts = Math.max(1, availableParallelism() - 1);
  for (let part = 0; part < parts; part += 1) {
    const work: Work = { facts, habits, out, part, parts };
    new Worker(new URL(import.meta.url), {
      workerData: work,
      resourceLimits: { maxOldGenerationSizeMb: 4096 },
    });
  }
} else workOut(workerData as Work);

import { existsSync, readFileSync } from 'node:fs';
import {
  type CellsAcross,
  type KnownGround,
  type MapsInFile,
  type MapsOfKnown,
  mapsLaidOut,
  mapsOf,
  type TownsInFiles,
  type WordsOnPage,
  type WorldMap,
} from '../../contract/known-ground.ts';
import { hashOf, VERSION } from '../../contract/pages.ts';
import { partAt, townsLaidOut } from '../../contract/settled.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { CannotCook } from '../cannot.ts';
import { rasterIn } from '../map/png.ts';
import { contentPage, type PageFile } from '../page.ts';
import { inKiB } from '../words.ts';
import { type TownCalled, townsIn } from './towns.ts';

const MOST_KIB = limits.line.knownGround.atMostKiB;

/** The maps of the kinds that name a mix, counted from 0. */
const NAMING_MIXES = [0, 1, 3];

/** The page that says which kinds of ground lay where on a globe: what its recipe says, with all of its maps and towns. */
export async function pageOfKnown(known: KnownGround): Promise<PageFile> {
  const { of, start, mixes, underIce, ice, before, used } = known;
  const many = mapsOf(used);
  const [first, second, third] = [
    await mapsIn(known, known.kinds, many.kinds),
    await mapsIn(known, used, many.used),
    await mapsIn(known, known.climate, many.climate),
  ];
  const maps: MapsOfKnown = { kinds: first.maps, used: second.maps, climate: third.maps };
  onlyMixes(known, maps.kinds);
  const towns = known.towns && (await townsFor(known, known.towns));
  const words: WordsOnPage = {
    start,
    mixes,
    underIce,
    ice,
    before,
    used: { kinds: used.kinds, notOn: used.notOn, dates: used.dates },
    ...(known.commons && { commons: known.commons }),
    ...(towns && { towns: towns.words }),
  };
  const across: CellsAcross = { kinds: first.across, used: second.across, climate: third.across };
  const head = { contract: VERSION, holds: 'known ground', of, across } as const;
  const page = await contentPage(head, [words], [...mapsLaidOut(used, maps), ...(towns?.bytes ?? [])]);
  if (page.file.length <= MOST_KIB * 1024) return page;
  throw new CannotCook(
    `The known ground of "${of}" takes ${inKiB(page.file.length)}, and it may take no more than ${MOST_KIB} KiB. Give it maps with fewer cells, fewer dates or fewer towns.`,
  );
}

/** The towns out of their table, as a page holds them. */
async function townsFor(known: KnownGround, towns: TownsInFiles) {
  const { given, partOf } = await tableOf(known, towns);
  const { years, parts } = towns;
  return townsLaidOut({ years, parts }, given, partOf);
}

/** A town by its name, with the part of the world in which it lay. */
export interface TownInPart extends TownCalled {
  readonly part: string;
}

/** The towns of a globe by their names, as far as a table tells of any. */
export async function townsCalledOn(known: KnownGround): Promise<readonly TownInPart[]> {
  const { towns } = known;
  if (!towns) return [];
  const { given, partOf } = await tableOf(known, towns);
  const map = { parts: towns.parts, partOf, across: Math.sqrt(2 * partOf.length) };
  return given.map((town) => ({ ...town, part: partAt(map, town.at) }));
}

/** The table of towns, with the map that says which part of the world a place belongs to. */
async function tableOf({ of }: Pick<KnownGround, 'of'>, towns: TownsInFiles) {
  const { table, tableHash, parts, png } = towns;
  const file = await fileFor(of, table, tableHash);
  const { value: given, fault } = townsIn(new TextDecoder().decode(file), towns);
  if (!given) throw cannotFor(of, `The file "${table}" is no table of towns. ${fault}`);
  const [partOf] = (await mapsIn({ of }, towns, 1)).maps as [WorldMap];
  const most = partOf.reduce((most, number) => Math.max(most, number), 0);
  if (most > parts.length) {
    throw cannotFor(
      of,
      `The file "${png}" has the number ${most}, and there are only ${parts.length} parts.`,
    );
  }
  return { given, partOf };
}

function cannotFor(of: string, said: string): CannotCook {
  return new CannotCook(`${said} The known ground of "${of}" needs it.`);
}

/** Reads a file that a recipe names, and holds it to the hash that stands there. */
async function fileFor(of: string, name: string, hash: string): Promise<Uint8Array<ArrayBuffer>> {
  const file = existsSync(name) ? new Uint8Array(readFileSync(name)) : undefined;
  if (!file) throw cannotFor(of, `There is no file "${name}".`);
  const own = await hashOf(file);
  if (own === hash) return file;
  const said = `The file "${name}" has the hash ${own}, and its recipe says ${hash}.`;
  throw cannotFor(of, `${said} Put the right one there.`);
}

/** Opens a file with so many maps of a globe below each other. */
async function mapsIn({ of }: Pick<KnownGround, 'of'>, { png, pngHash }: MapsInFile, many: number) {
  const cannot = (said: string) => cannotFor(of, said);
  const file = await fileFor(of, png, pngHash);
  const { value: raster, fault } = rasterIn(file, 1);
  if (!raster) throw cannot(`The file "${png}" cannot be read as a picture. ${fault}`);
  const { across, down, numbers } = raster;
  if (across % 2 !== 0 || 2 * down !== across * many) {
    const needs = `For ${many} maps below each other, each half as high as it is wide, it has to be ${(across * many) / 2} high.`;
    throw cannot(`The file "${png}" is ${across} pixels wide and ${down} high. ${needs}`);
  }
  const each = numbers.length / many;
  return { across, maps: Array.from({ length: many }, (_, at) => numbers.slice(at * each, (at + 1) * each)) };
}

/** Refuses a map that names a mix which the recipe does not have. */
function onlyMixes({ of, mixes, kinds: { png } }: KnownGround, maps: readonly WorldMap[]): void {
  for (const at of NAMING_MIXES) {
    const most = (maps[at] as WorldMap).reduce((most, number) => Math.max(most, number), 0);
    if (most <= mixes.length) continue;
    throw new CannotCook(
      `Map ${at + 1} of the file "${png}" has the number ${most}, and the known ground of "${of}" has only ${mixes.length} mixes. Count them from 1.`,
    );
  }
}

import { type Climate, climate } from './climates.ts';
import { type Descent, descent } from './descent.ts';
import { type Source, source } from './evidence.ts';
import { misfits } from './fit/fit.ts';
import { againstStars } from './fit/frames.ts';
import { standingOnGround } from './fit/pieces.ts';
import {
  type FaultInFile,
  type Faults,
  type Held,
  layersToAsk,
  type Records,
  startOf,
} from './fit/records.ts';
import { navigationIn } from './fit/views.ts';
import type { Ground } from './ground.ts';
import { type Happening, happening } from './happenings.ts';
import { type Journey, journey } from './journeys.ts';
import { readRecords } from './json.ts';
import { type KnownGround, knownGround, type MapsInFile } from './known-ground.ts';
import { type Material, material } from './materials.ts';
import { moreGround, withMore } from './more-ground.ts';
import type { Id } from './names.ts';
import { perhaps } from './nearest.ts';
import { type Part, part } from './parts.ts';
import { inList, type Reader, read } from './reading.ts';
import { type Recipe, readRecipes } from './recipes.ts';
import { type Release, release, sharedFolders, terms } from './release.ts';
import { type Specimen, specimen } from './specimens.ts';
import { type Thing, thing } from './things.ts';
import { typicalTowns } from './towns.ts';
import { type TypicalGround, typicalGround } from './typical.ts';

/** Everything that the recipes of one release describe. */
export interface World {
  readonly release: Release;
  readonly sources: readonly Source[];
  readonly things: readonly Thing[];
  readonly happenings: readonly Happening[];
  readonly parts: readonly Part[];
  readonly materials: readonly Material[];
  readonly specimens: readonly Specimen[];
  readonly descents: readonly Descent[];
  readonly journeys: readonly Journey[];
  readonly typicalGrounds: readonly TypicalGround[];
  readonly climates: readonly Climate[];
  readonly knownGrounds: readonly KnownGround[];
}

/** A file of recipes: where it lies, and what it holds. One that ends in ".json" is JSON, and any other is YAML. */
export interface RecipeFile {
  readonly path: string;
  readonly text: string;
}

/** What a recipe can describe. Its first field says which of these it is. */
const SORTS = [
  'release',
  'source',
  'thing',
  'happening',
  'part',
  'more ground',
  'material',
  'specimen',
  'descent',
  'journey',
  'typical ground',
  'typical towns',
  'climate',
  'known ground',
] as const;

/** A folder of recipes that a world shares with others, as the recipe of its release names it. */
export interface SharedFolder {
  /** The way to it from the top of the repository. */
  readonly folder: string;
  /** Says what is wrong with it, where it is named. */
  wrong(said: string): FaultInFile;
}

/**
 * The folders of recipes that a world shares with others. Whoever reads the files of a world has to read those in these
 * folders beside them. What is wrong with the words themselves is told when the world is read.
 */
export function foldersSharedBy(files: readonly RecipeFile[]): SharedFolder[] {
  // Only the recipe of a release names any, and to read a file for nothing takes time.
  const named = files.filter(({ text }) => /^release\b/m.test(text));
  return named.flatMap(({ path, text }) => {
    const releases = readRecipes(text).recipes.filter(({ given }) => sortOf(given) === 'release');
    return releases.flatMap(({ given, lineOf }) => {
      const { value = [] } = read(sharedFolders, (given as { readonly with?: unknown }).with);
      return value.map((folder) => ({
        folder,
        wrong: (said: string) => ({ path, line: lineOf(['with', folder]), said }),
      }));
    });
  });
}

export type WorldReading =
  | { readonly world: World; readonly faults?: undefined }
  | { readonly world?: undefined; readonly faults: readonly FaultInFile[] };

/** One more check of records that fit together, for a reader that knows more than the contract does. */
export type OwnCheck = (records: Records) => Faults;

/**
 * Reads the recipes of a world, and answers with the world, or with what is wrong, file by file and line by line. Whoever
 * reads it may bring a check of its own, whose faults are told in the same way.
 */
export function readWorld(files: readonly RecipeFile[], ownCheck: OwnCheck = () => []): WorldReading {
  const { world, faults } = worldIn(files, ownCheck);
  if (world) return { world };
  const paths = files.map(({ path }) => path);
  return {
    faults: faults.toSorted((a, b) => paths.indexOf(a.path) - paths.indexOf(b.path) || a.line - b.line),
  };
}

function worldIn(files: readonly RecipeFile[], ownCheck: OwnCheck): WorldReading {
  const faults: FaultInFile[] = [];
  const recipes = files.flatMap(({ path, text }) => {
    const found = path.endsWith('.json') ? readRecords(text) : readRecipes(text);
    faults.push(...found.faults.map((fault) => ({ path, ...fault })));
    return found.recipes.map((recipe) => heldIn(path, recipe));
  });
  const bySort = new Map<string, Held<undefined>[]>(SORTS.map((sort) => [sort, []]));
  for (const recipe of recipes) {
    const ofSort = bySort.get(sortOf(recipe.given));
    if (ofSort) ofSort.push(recipe);
    else {
      const first = Object.keys(recipe.given ?? {})[0];
      const said = `A recipe begins with what it describes: ${inList(SORTS, 'or')}.${perhaps(first, SORTS)}`;
      faults.push(recipe.wrong([], said));
    }
  }

  /** Reads every recipe of one sort, and keeps what is wrong. */
  function all<Value>(sort: (typeof SORTS)[number], reader: Reader<Value>): Held<Value>[] {
    return (bySort.get(sort) ?? []).flatMap((recipe) => {
      const { value, faults: found } = read(reader, recipe.given);
      if (found === undefined) return [{ ...recipe, value }];
      for (const { path, said } of found) faults.push(recipe.wrong(path, said));
      return [];
    });
  }

  const [first, second] = bySort.get('release') ?? [];
  if (!first) {
    const said = 'No recipe here describes the release. One begins with "release", and gives its name.';
    return { faults: [...faults, { path: files[0]?.path ?? '', line: 1, said }] };
  }
  if (second) {
    const { path, line } = first.wrong([], '');
    const said = `There is a release already, in ${path}:${line}. All the recipes of a world are for one release.`;
    return { faults: [...faults, second.wrong([], said)] };
  }
  // Nothing else can be read before the calendar and the present of the release are known.
  const [settled] = all('release', terms);
  if (!settled) return { faults };
  const [released] = all('release', release(settled.value));
  const parts = all('part', part(settled.value));
  const grounds = new Map(
    parts.flatMap(({ value }): [Id, Ground][] => (value.kind === 'ground' ? [[value.of, value]] : [])),
  );
  // A ground with something wrong in it has been told of already, and nothing can be held against it.
  const isSound = faults.length === 0;
  const more = isSound
    ? all(
        'more ground',
        moreGround(settled.value, (thing) => grounds.get(thing)),
      )
    : [];
  const records = {
    sources: all('source', source),
    things: all('thing', thing(settled.value)),
    happenings: all('happening', happening(settled.value)),
    parts: withMore(parts, more).map(withItsFiles),
    materials: all('material', material(settled.value)),
    specimens: all('specimen', specimen(settled.value)),
    descents: all('descent', descent(settled.value)),
    journeys: all('journey', journey(settled.value)),
    typicalGrounds: all('typical ground', typicalGround(settled.value)),
    typicalTowns: all('typical towns', typicalTowns(settled.value)),
    climates: all('climate', climate(settled.value)),
    knownGrounds: all('known ground', knownGround(settled.value)).map(withItsMaps),
  };
  if (!released || faults.length > 0) return { faults };
  const whole = { release: released, ...records };
  const misfit = misfits(whole, settled.value);
  const wrong = misfit.length > 0 ? misfit : [...ownCheck(whole)];
  return wrong.length > 0 ? { faults: wrong } : { world: worldOf(whole) };
}

/** The first field of a recipe, which says what it describes. */
function sortOf(given: unknown): string {
  return Object.keys(given ?? {})[0] ?? '';
}

/** A recipe names a file from its own folder. From here on it is named from where the recipes are read. */
function withItsFiles(held: Held<Part>): Held<Part> {
  const { value } = held;
  if (value.kind !== 'map on a globe' || !value.picture) return held;
  const folder = folderOf(held);
  const sheets = value.picture.sheets.map((sheet) => {
    const times = sheet.times === undefined ? {} : { times: folder + sheet.times };
    if ('folded' in sheet) return { ...sheet, ...times, folded: folder + sheet.folded };
    return { ...sheet, ...times, colour: folder + sheet.colour, ground: folder + sheet.ground };
  });
  return { ...held, value: { ...value, picture: { ...value.picture, sheets } } };
}

function withItsMaps(held: Held<KnownGround>): Held<KnownGround> {
  const { kinds, used, climate, towns } = held.value;
  const folder = folderOf(held);
  const from = <Maps extends MapsInFile>(maps: Maps): Maps => ({ ...maps, png: folder + maps.png });
  const settled = towns && { towns: { ...from(towns), table: folder + towns.table } };
  return {
    ...held,
    value: { ...held.value, kinds: from(kinds), used: from(used), climate: from(climate), ...settled },
  };
}

function folderOf(held: Held<unknown>): string {
  const { path } = held.wrong([], '');
  return path.slice(0, path.lastIndexOf('/') + 1);
}

function heldIn(path: string, { given, lineOf, tellOf = (_, said) => said }: Recipe): Held<undefined> {
  return {
    value: undefined,
    given,
    wrong: (way, said) => ({ path, line: lineOf(way), said: tellOf(way, said) }),
  };
}

/** Typical ground carries the towns that stand on it, so whoever has the one has the other. */
function withTheirTowns({ typicalGrounds, typicalTowns }: Records): TypicalGround[] {
  return typicalGrounds.map(({ value }) => {
    const towns = typicalTowns.find((held) => held.value.of === value.of)?.value;
    return towns ? { ...value, towns } : value;
  });
}

function worldOf(records: Records): World {
  const values = <Value>(held: readonly Held<Value>[]) => held.map(({ value }) => value);
  const happenings = values(records.happenings);
  const clocks = happenings.flatMap(({ clock }) => clock ?? []);
  // Where its recipes lie is nothing that a release says.
  const { with: _, navigation: __, ...release } = records.release.value;
  const navigation = navigationIn(records);
  return {
    release: {
      ...release,
      start: startOf(records),
      layers: layersToAsk(records),
      clocks,
      ...(navigation && { navigation }),
    },
    sources: values(records.sources),
    things: againstStars(records).map(standingOnGround(records)),
    happenings,
    parts: values(records.parts),
    materials: values(records.materials),
    specimens: values(records.specimens),
    descents: values(records.descents),
    journeys: values(records.journeys),
    typicalGrounds: withTheirTowns(records),
    climates: values(records.climates),
    knownGrounds: values(records.knownGrounds),
  };
}

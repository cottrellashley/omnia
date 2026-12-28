import { expect } from 'vitest';
import { directionOf } from '../../contract/directions.ts';
import { GUTTER } from '../../contract/grids.ts';
import type { MapOnGlobe } from '../../contract/parts.ts';
import type { Pair } from '../../contract/places.ts';
import { TILE_PIXELS } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { MOST_STRAY } from '../../cook/globe/growth.ts';
import { between, layersOver } from '../oracles/layers.ts';
import { carried } from '../oracles/plates.ts';
import { inDegrees, type Side, side } from '../oracles/sides.ts';
import { dateIn, inOne } from '../oracles/time.ts';
import { type Cooked, entriesAt } from './cooked.ts';
import { distanceAt, entryOf, gridsOf, placeIn, shownAt } from './loader.ts';
import { placeFrom, type Random, randomPlace, spotUnder } from './shapes.ts';
import { angleFrom, cornersOn, type Sheet, shapesOn, sheetsIn } from './truth.ts';

/*
 * What the pages of a cooked world show at places on the ground, held against the oracle of layers.
 *
 * The pages are read as the engine will read them. What carries something in a layer comes from the outside of the body.
 * The place is turned back by the plate, and the rest is the contract. Only what a plate does comes from an oracle.
 */

/** How far a pixel may lie from the place that it is read for, and the outline in it from the true one, in pixels. */
const TOO_NEAR = Math.SQRT1_2 + MOST_STRAY + 1 / 16;

/** Reads the pages of a world at random places and dates, and says how many of them were hard. */
export async function holdPlaces(whole: Cooked, random: Random, rounds: number) {
  const { world } = whole;
  const sheets = sheetsIn(world);
  const count = { besideAnOutline: 0, betweenTwoKeys: 0 };
  for (let round = 0; round < rounds; round += 1) {
    const sheet = sheets[random(0, sheets.length)] as Sheet;
    const { map } = sheet;
    const { of, name, finest } = await outsideOf(whole, map);
    const [date, level] = [randomDate(random, sheet), random(0, finest + 1)];
    const place = randomSide(random, world, sheet, date, level);
    const there = layersOver(world, of, place, date).map(({ layer }) => layer);
    const told = await layersAt(whole, map, place, date, level);
    let [isRead, isBeside] = [false, false];
    for (const layer of map.layers) {
      const far = sheets
        .filter((sheet) => sheet.layer === layer)
        .map((sheet) => Math.abs(pixelsFrom(world, sheet, place, date, level)));
      if (Math.min(...far) < TOO_NEAR) continue;
      const where = `layer "${layer.name}" of "${name}" at ${inDegrees(place)} on day ${date.day}, level ${level}`;
      expect(told.has(layer.name), where).toBe(there.includes(layer));
      isRead = true;
      if (Math.min(...far) < 16) isBeside = true;
    }
    if (isBeside) count.besideAnOutline += 1;
    if (isRead && isOnTheWay(sheet, date)) count.betweenTwoKeys += 1;
  }
  return count;
}

async function outsideOf({ directory }: Cooked, { of, name }: MapOnGlobe) {
  const [entry] = await entriesAt(directory, { holds: 'thing', of });
  const map = entry?.way.at(-1)?.maps.find((map) => map.name === name);
  if (!map) throw new Error(`The page of "${of}" does not say that it has a map "${name}".`);
  return { of, ...map };
}

/** The layers that the pages of a map show at a place on a date, on the tiles of a level. */
async function layersAt(
  whole: Cooked,
  map: MapOnGlobe,
  place: Side,
  date: ExactDate,
  level: number,
): Promise<ReadonlySet<string>> {
  const { directory, shelf, world } = whole;
  const shown = new Set<string>();
  const outside = await outsideOf(whole, map);
  for (const { name: layer, carriers } of outside.layers) {
    for (const { plate } of carriers) {
      const { tile, across, up } = spotUnder(onPlate(world, map, place, plate, date), level);
      const { cuts } = await entryOf(directory, outside, { layer, plate, tile, halved: 0 }, date);
      const asShown = shownAt(cuts, date);
      const read = distanceAt(asShown, await gridsOf(shelf, asShown));
      const [column, row] = [across, 1 - up].map((share) => GUTTER + Math.floor(share * TILE_PIXELS));
      if (read(placeIn(TILE_PIXELS, column ?? 0, row ?? 0)) > 0) shown.add(layer);
    }
  }
  return shown;
}

/** The direction in which a place lies when what carries it has turned by 0. */
function onPlate(world: World, { of }: MapOnGlobe, place: Side, plate: string | undefined, date: ExactDate) {
  return directionOf(inDegrees(carried(world, of, place, plate, date, 'back')));
}

/** How far a place lies from the nearest outline of a sheet, in pixels of the tiles of a level. */
function pixelsFrom(world: World, sheet: Sheet, place: Side, date: ExactDate, level: number): number {
  const angle = angleFrom(cornersOn(sheet, date), onPlate(world, sheet.map, place, sheet.plate, date));
  return (angle * 180) / Math.PI / degreesOfPixel(level);
}

function degreesOfPixel(level: number): number {
  return 90 / TILE_PIXELS / 2 ** level;
}

/**
 * A place anywhere on a globe, or more often one that lies beside an outline of a sheet at that date. It never lies on
 * the line itself, where either side will do.
 */
export function randomSide(random: Random, world: World, sheet: Sheet, date: ExactDate, level: number): Side {
  const shapes = shapesOn(sheet, date);
  const { outline } = shapes[random(0, Math.max(1, shapes.length))] ?? {};
  if (!outline || random(0, 4) === 0) return side(randomPlace(random));
  const corner = random(0, outline.length);
  const [from, to] = [outline[corner], outline[(corner + 1) % outline.length]] as [Pair, Pair];
  const onLine = between(from, to, random(0, 1001) / 1000);
  const beside = placeFrom(onLine, random(0, 360), (degreesOfPixel(level) * random(1, 2001)) / 100);
  return carried(world, sheet.map.of, side(beside), sheet.plate, date);
}

/** A date on which a map is there: at a key of a layer, a nanosecond before one, or anywhere between two. */
export function randomDate(random: Random, { layer, lasts }: Sheet): ExactDate {
  const [start, end] = [inOne(lasts.from), inOne(lasts.to)];
  const keys = layer.keys.flatMap(({ date }) => (date ? [inOne(date.date)] : []));
  const times = [start, ...keys.filter((time) => time > start && time < end), end];
  const at = random(0, times.length - 1);
  const [from, to] = [times[at], times[at + 1]] as [bigint, bigint];
  const between = from + ((to - from) * BigInt(random(0, 1_000_000))) / 1_000_000n;
  return dateIn([between, from, to - 1n][random(0, 3)] as bigint);
}

/** Whether a layer is on its way from one key to the next at a date. */
function isOnTheWay({ layer, lasts }: Sheet, date: ExactDate): boolean {
  const keys = layer.keys.map((key) => inOne(key.date?.date ?? lasts.from));
  const at = keys.findLastIndex((from) => from <= inOne(date));
  return layer.change === 'grows' && keys[at] !== inOne(date) && at >= 0 && at + 1 < keys.length;
}

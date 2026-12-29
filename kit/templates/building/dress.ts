import type { Building, Colour, Style } from '../../../contract/buildings.ts';
import { numberOfRoofing, ROOFINGS } from '../../looks/roofs.ts';
import { numberOfWalls, WALLS } from '../../looks/walls.ts';

/*
 * What a building looks like, apart from its shape, in the five bytes that a page leaves to whoever draws it:
 *
 *   2 bytes   the colour of its walls, the lowest byte first: 5 bits of blue, then 6 of green, then 5 of red
 *   2 bytes   the colour of its roof, in the same way
 *   1 byte    four bits for the sort of its walls, by their place in WALLS, and three for that of its roof, in ROOFINGS.
 *            The top bit says it goes up and comes down within its own dates. It was zero in all earlier pages.
 */

export interface Dress {
  readonly walls: number;
  readonly wallColour: Rgb;
  /** The same colour as the one number that its two bytes make. */
  readonly wallDye: number;
  readonly roofing: number;
  readonly roofColour: Rgb;
  readonly roofDye: number;
}

/** Red, green and blue as a screen shows them, each from 0 to 255. */
export type Rgb = readonly [red: number, green: number, blue: number];

const DATED = 128;

export function hasOwnDates(own: Uint8Array): boolean {
  return ((own[4] ?? 0) & DATED) !== 0;
}

/** The dress of a building. What it says itself comes before what its style says, and that before the usual. */
export function dressOf(
  { wallColour, roofColour }: Pick<Building, 'wallColour' | 'roofColour'>,
  { walls, colour, roof }: Style,
  dated = false,
): Uint8Array {
  const [ofWalls, ofRoof] = [numberOfWalls(walls), numberOfRoofing(roof.look, roof.shape === 'flat')];
  const wall = dyeOf(wallColour ?? colour ?? (WALLS[ofWalls]?.colour as Colour));
  const over = dyeOf(roofColour ?? roof.colour ?? (ROOFINGS[ofRoof]?.colour as Colour));
  return Uint8Array.of(
    wall % 256,
    wall >> 8,
    over % 256,
    over >> 8,
    ofWalls + 16 * ofRoof + (dated ? DATED : 0),
  );
}

/** The dress of something in two colours, painted in the plainest way: that of its walls, and that of its roof. */
export function bytesOfColours(ofWalls: Colour, ofRoof: Colour): Uint8Array {
  const [wall, over] = [dyeOf(ofWalls), dyeOf(ofRoof)];
  return Uint8Array.of(wall % 256, wall >> 8, over % 256, over >> 8, 0);
}

/**
 * The dress of one solid that stands for several buildings: their colours, by how much each of them counts, on walls and a
 * roof of the plainest sort. Light adds up by the square of what a screen is told, near enough.
 */
export function dressOfAll(all: readonly Uint8Array[], counts: readonly number[]): Uint8Array {
  const dresses = all.map(dressIn);
  const whole = counts.reduce((sum, count) => sum + count, 0);
  const mixed = (colourOf: (dress: Dress) => Rgb): number => {
    const light = [0, 1, 2].map((part) => {
      return dresses.reduce((sum, dress, at) => {
        return sum + (colourOf(dress)[part] as number) ** 2 * (counts[at] as number);
      }, 0);
    });
    return inSixteen(light.map((sum) => Math.sqrt(sum / whole)) as unknown as Rgb);
  };
  const wall = mixed(({ wallColour }) => wallColour);
  const over = mixed(({ roofColour }) => roofColour);
  return Uint8Array.of(wall % 256, wall >> 8, over % 256, over >> 8, 0);
}

/**
 * How much slopes of the roofs that one was mixed from, from 0 to 1. Each sort of roof has a colour of its own, and light adds
 * up. So there is a measure on colours that is 0 for the gravel of level roofs and 1 for tiles, shingles and thatch, and in
 * between for whatever is mixed from them. A page keeps a colour in few steps, which may put it off by `UNSURE`.
 */
export function slopingIn({ roofColour }: Pick<Dress, 'roofColour'>): number {
  const measured = along(SLOPE, less(lightOf(roofColour), GRAVEL)) / along(SLOPE, less(SHINGLES, GRAVEL));
  return Math.min(1, Math.max(0, (measured - UNSURE) / (1 - 2 * UNSURE)));
}
const UNSURE = 0.17;

/** Whether more than half of such a roof lies under grass, as on the ramparts of a fort. No other sort makes green. */
export function isMeadow({ roofColour: [red, green, blue] }: Pick<Dress, 'roofColour'>): boolean {
  return green > red && green > blue + 10;
}

type Three = readonly [number, number, number];
/** The light of a colour as `dressOfAll` adds it up. */
const lightOf = (colour: Rgb) => colour.map((part) => (part / 255) ** 2) as unknown as Three;
const less = (one: Three, other: Three) => one.map((part, at) => part - (other[at] ?? 0)) as unknown as Three;
const along = (one: Three, other: Three) => one.reduce((sum, part, at) => sum + part * (other[at] ?? 0), 0);
const [GRAVEL, TILES, SHINGLES, THATCH] = ['gravel', 'tiles', 'shingles', 'thatch'].map((name) => {
  return lightOf(rgbOf(ROOFINGS.find((roofing) => roofing.name === name)?.colour as Colour));
}) as [Three, Three, Three, Three];
/** The way that stands upright on the plane through the colours of the three sloping sorts. */
const SLOPE = upright(less(TILES, SHINGLES), less(THATCH, SHINGLES));

function upright([aX, aY, aZ]: Three, [bX, bY, bZ]: Three): Three {
  return [aY * bZ - aZ * bY, aZ * bX - aX * bZ, aX * bY - aY * bX];
}

/** The dress that five bytes tell. The shader reads it in the same way. */
export function dressIn(bytes: Uint8Array): Dress {
  const [low = 0, high = 0, lowOver = 0, highOver = 0, sorts = 0] = bytes;
  const [wallDye, roofDye] = [low + 256 * high, lowOver + 256 * highOver];
  return {
    walls: sorts % 16,
    wallColour: outOfSixteen(wallDye),
    wallDye,
    roofing: (sorts >> 4) & 7,
    roofColour: outOfSixteen(roofDye),
    roofDye,
  };
}

/** How much of the light a colour throws back, by the rule of a screen. The shader reads a dress in the same way. */
export function thrownBack(colour: Rgb): Rgb {
  return colour.map((part) => {
    const shown = part / 255;
    return shown <= 0.040_45 ? shown / 12.92 : ((shown + 0.055) / 1.055) ** 2.4;
  }) as unknown as Rgb;
}

/** The number that a page has for a colour. Two that are nearly alike share one. */
export function dyeOf(colour: Colour): number {
  return inSixteen(rgbOf(colour));
}

/** Red, green and blue out of a colour in words. */
function rgbOf(colour: Colour): Rgb {
  return [1, 3, 5].map((at) => Number.parseInt(colour.slice(at, at + 2), 16)) as unknown as Rgb;
}

function inSixteen([red, green, blue]: Rgb): number {
  return (
    Math.round((red / 255) * 31) * 2048 + Math.round((green / 255) * 63) * 32 + Math.round((blue / 255) * 31)
  );
}

function outOfSixteen(number: number): Rgb {
  const [red, green, blue] = [number >> 11, (number >> 5) % 64, number % 32];
  return [Math.round((red * 255) / 31), Math.round((green * 255) / 63), Math.round((blue * 255) / 31)];
}

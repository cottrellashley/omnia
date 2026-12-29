import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import {
  ACROSS_COLOUR,
  ACROSS_GROUND,
  BYTES_IN_PICTURE,
  BYTES_IN_SMOOTH_TIMES,
  BYTES_IN_TIMES,
  fromFolded,
  type Picture,
} from '../../contract/pictures.ts';
import { worldAsked } from '../../cook/command/recipes.ts';
import { type FoldedTile, tilesInFolded } from '../../cook/map/folded.ts';

/*
 * The command `npm run unfold -- <world> [<level> ...]`: lays the folded sheets of a world out as pictures again, each
 * beside its file, so that somebody can change them without the maps that they were made of. `npm run fold` is the way
 * back, once the recipe names the pictures. What folding took is gone, so the pictures are a little softer than those
 * that were folded.
 */

const [folder = '', ...levels] = process.argv.slice(2);
const asked = worldAsked('unfold', [folder]);
if ('fault' in asked) {
  console.log(asked.fault);
  process.exit(1);
}

/** How many tiles a sheet has. */
interface Tiles {
  readonly across: number;
  readonly up: number;
}

/** Joins one part of the tiles of a sheet, and writes it as a PNG. Neighbours tell the same where they lie on each other. */
function draw(path: string, { across, up }: Tiles, side: number, parts: readonly (Uint8Array | undefined)[]) {
  const step = (side * 32) / 33;
  const png = new PNG({ width: across * step + side - step, height: up * step + side - step });
  for (const [at, part] of parts.entries()) {
    if (!part) continue;
    const [left, top] = [(at % across) * step, Math.floor(at / across) * step];
    for (let row = 0; row < side; row += 1) {
      png.data.set(part.subarray(4 * row * side, 4 * (row + 1) * side), 4 * ((top + row) * png.width + left));
    }
  }
  writeFileSync(path, PNG.sync.write(png));
}

function tilesOf(path: string, { across, up }: Tiles, bytes: readonly number[], canLack: boolean) {
  const told = tilesInFolded(new Uint8Array(readFileSync(path)), across * up, { bytes, canLack });
  if (told.value) return told.value;
  throw new Error(`${path}: ${told.fault}`);
}

function pictureIn(tile: FoldedTile, times?: FoldedTile): Picture | undefined {
  if (!tile) return undefined;
  const page = new Uint8Array(tile.length + (times?.length ?? 0));
  page.set(tile);
  if (times) page.set(times, tile.length);
  const read = fromFolded(page);
  if (read.value) return read.value;
  throw new Error(read.fault);
}

const sheets = asked.world.parts
  .flatMap((part) => (part.kind === 'map on a globe' ? (part.picture?.sheets ?? []) : []))
  .filter(({ level }) => levels.length === 0 || levels.includes(`${level}`));
const done = new Set<string>();
for (const sheet of sheets) {
  if (!('folded' in sheet)) continue;
  const { folded, times, before } = sheet;
  const ground = tilesOf(folded, sheet, [BYTES_IN_PICTURE], before !== undefined);
  if (!done.has(folded)) {
    const pictures = ground.map((tile) => pictureIn(tile));
    const [colour, slopes] = ['-colour.png', '-ground.png'].map((end) => folded.replace(/\.folded$/, end));
    draw(
      colour as string,
      sheet,
      ACROSS_COLOUR,
      pictures.map((one) => one?.colour),
    );
    draw(
      slopes as string,
      sheet,
      ACROSS_GROUND,
      pictures.map((one) => one?.ground),
    );
    console.log(colour);
  }
  if (times?.endsWith('.folded') && !done.has(times)) {
    const changes = tilesOf(times, sheet, [BYTES_IN_TIMES, BYTES_IN_SMOOTH_TIMES], false);
    const pictures = ground.map((tile, at) => pictureIn(tile, changes[at])?.times);
    draw(times.replace(/\.folded$/, '.png'), sheet, ACROSS_GROUND, pictures);
    console.log(times.replace(/\.folded$/, '.png'));
    done.add(times);
  }
  done.add(folded);
}
console.log(`${done.size} files laid out.`);

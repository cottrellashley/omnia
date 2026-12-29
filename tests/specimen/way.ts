import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import type { Page } from 'playwright-core';
import { PNG } from 'pngjs';
import { directionOf } from '../../contract/directions.ts';
import type { WayDown } from '../../contract/way-down.ts';
import { type Block, blockOf } from '../../cook/block.ts';
import { worldAsked } from '../../cook/command/recipes.ts';
import { waysDownInto } from '../../cook/directory/materials.ts';
import { lightOf } from '../../cook/specimen/colours.ts';
import { pageOfSpecimen } from '../../cook/specimen/page.ts';
import { lampSeen, liesIn, samplesIn } from '../../engine/brain/matter.ts';
import { eachInto, lookingFrom } from '../../engine/brain/vectors.ts';
import type { Spot } from '../../engine/plan/plan.ts';
import { startBrowser } from '../../tools/browser/browser.ts';
import { stepBetween } from '../../tools/film/apart.ts';
import type { Drawn } from '../../tools/film/in-page.ts';
import { unevenIn } from '../../tools/film/jumps.ts';
import { sheetsOf } from '../../tools/film/sheet.ts';
import type { Wall } from './page/page.ts';

/*
 * `npm run way -- rock`: draws the way from a surface down into a material picture by picture, on the software chip, and
 * lays them on sheets. It cooks no world, so a recipe in content/matter can be looked at half a minute after a change. At
 * the end it names the places where something comes or goes at once. For those, ask for six pictures to a halving.
 */

const { values: asked, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    /** The state that the material is in, such as `frozen`. Without it, the first one in its recipe. */
    state: { type: 'string' },
    /** The folder with the recipes of a world that has the material. */
    world: { type: 'string', default: 'tests/worlds/matter' },
    /** The widths between which the way goes, in metres, and how many pictures there are for each halving. */
    from: { type: 'string', default: '3' },
    to: { type: 'string' },
    each: { type: 'string', default: '1' },
    /** Which way the surface faces: so far east, north and up. A wall that faces south is `0,-1,0`. */
    faces: { type: 'string', default: '0,0,1' },
    /** What the surface gives back of red, green and blue light. Without this, as much as the recipe says. */
    colour: { type: 'string' },
    /** Where a visitor has turned to, in degrees round and up. */
    side: { type: 'string', default: '-90,45' },
    /** How many beats have gone by, for what moves. */
    beat: { type: 'string', default: '0' },
    /** How many pixels each picture has. */
    window: { type: 'string', default: '640x360' },
    into: { type: 'string', default: 'film/way' },
  },
});

const world = worldAsked('way', [asked.world]);
if ('fault' in world) leave(world.fault);
const block = blockOf(world.world);
const [material = ''] = positionals;
if (!block.materials.includes(material)) {
  leave(`Name a material, as in\n\n  npm run way -- rock\n\nThese are there: ${block.materials.join(', ')}.`);
}
const { way, files } = await wayInto(block, material, asked.state);
const last = way.steps.at(-1);
if (!last) leave(`Nobody has made a way down into ${material} yet.`);

const [width = 640, height = 360] = numbers(asked.window, 'x');
const [east = 0, north = 0, up = 1] = numbers(asked.faces);
const [round = 0, high = 0] = numbers(asked.side);
const lies = liesIn([east, north, up]);
/** The Sun stands in the southwest, and the sky lights what it does not reach. */
const sun = [-142, 36] as const;
const [x, y, z] = directionOf(sun);
const falls = Math.max(0, x * east + y * north + z * up);
const light: Spot = [falls + 0.1, 0.95 * falls + 0.12, 0.88 * falls + 0.16];

const [red, green, blue] = asked.colour ? numbers(asked.colour) : lightOf(way.outside?.wash ?? '#808080');
const colour: Spot = [red ?? 1, green ?? 1, blue ?? 1];

const [from, to] = [Number(asked.from), asked.to === undefined ? 1.2 * last.reach : Number(asked.to)];
const count = Math.max(1, Math.round(Math.log2(from / to) * Number(asked.each)));
const widths = Array.from({ length: count + 1 }, (_, nth) => from * (to / from) ** (nth / count));

mkdirSync(asked.into, { recursive: true });
const browser = await startBrowser(join(import.meta.dirname, '../..'));
try {
  const { page, faults } = await browser.open('tests/specimen/page/index.html', { width, height });
  await page.waitForFunction(() => 'specimens' in globalThis);
  const film: Drawn[] = [];
  let before: PNG | undefined;
  for (const [nth, wide] of widths.entries()) {
    const { picture, took, shows } = await drawn(page, wide);
    const after = PNG.sync.read(picture);
    if (faults.length > 0) leave(faults.join('\n'));
    const label = `${wide.toExponential(1)} m ${shows.join(' > ')}`;
    writeFileSync(join(asked.into, `${String(nth).padStart(3, '0')}.png`), picture);
    console.log(`${String(nth).padStart(3)}  ${label}  ${took.toFixed(0)} ms`);
    const address = `data:image/png;base64,${picture.toString('base64')}`;
    const isSettled = true;
    film.push({
      label,
      width: wide,
      light: lightIn(after),
      step: before && stepBetween(before, after, (widths[nth - 1] ?? wide) / wide),
      isSettled,
      took,
      picture: address,
    });
    before = after;
  }
  for (const { from, to, step, beside } of unevenIn(film)) {
    const steps = `${step.toFixed(1)} of 255 steps, and by ${beside.toFixed(1)} beside it`;
    console.log(`From ${from} to ${to} the picture changes by ${steps}.`);
  }
  const own = page.context().browser();
  if (!own) throw new Error('The browser is gone.');
  for (const [nth, sheet] of (await sheetsOf(own, film)).entries()) {
    const name = join(asked.into, `sheet-${nth}.jpg`);
    writeFileSync(name, sheet);
    console.log(`Look at ${name}.`);
  }
} finally {
  await browser.close();
}

/** One picture so many metres wide, with what is seen in it. */
async function drawn(page: Page, wide: number) {
  const told = asked.colour ? { colour } : {};
  const outside = { side: [round, high] as const, lamp: lampSeen([round, high], sun), ...told };
  const quality = { across: width, down: height, pictures: 60 };
  const view = { width: wide, side: [round, high] as const, lies, outside };
  const seen = samplesIn(way, view, { across: width, down: height, beat: Number(asked.beat), quality });
  for (const { page: name } of seen?.samples ?? []) {
    const letters = Buffer.from(files.get(name) ?? []).toString('base64');
    await page.evaluate(([name, letters]) => globalThis.specimens.hold(name, letters), [
      name,
      letters,
    ] as const);
  }
  const wall: Wall = {
    axes: eachInto(lies, lookingFrom([round, high])),
    width: wide,
    light,
    inked: 0,
    plain: colour,
  };
  const { took } = await page.evaluate(
    ([seen, beat, wall]) => globalThis.specimens.draw(seen ?? undefined, beat, wall),
    [seen ?? null, Number(asked.beat), wall] as const,
  );
  const shows = (seen?.samples ?? []).map(({ specimen }) => specimen.replace('block:matter/', ''));
  return { picture: await page.screenshot(), took, shows };
}

/** The way down into a material in one of its states, and the pages of all its samples by their names. */
async function wayInto(block: Block, material: string, state: string | undefined) {
  const [files, links] = [new Map<string, Uint8Array>(), new Map<string, { page: string; bytes: number }>()];
  const nowhere = { page: '', bytes: 0 };
  const chosen = (ways: readonly WayDown[]) => ways.find((way) => way.state === (state ?? ways[0]?.state));
  for (const { specimen } of chosen(waysDownInto(block, material, () => nowhere))?.steps ?? []) {
    const { name, file } = await pageOfSpecimen(block.specimen(specimen));
    links.set(specimen, { page: name, bytes: file.length });
    files.set(name, file);
  }
  const ways = waysDownInto(block, material, (id) => links.get(id) ?? nowhere);
  const way = chosen(ways);
  if (!way)
    leave(`${material} has no state "${state}". It has ${ways.map(({ state }) => state).join(', ')}.`);
  return { way, files };
}

/** How light a picture is on the whole, in steps of 255. */
function lightIn({ data }: PNG): number {
  let sum = 0;
  for (let at = 0; at < data.length; at += 4)
    sum += (data[at] ?? 0) + (data[at + 1] ?? 0) + (data[at + 2] ?? 0);
  return sum / (0.75 * data.length);
}

function numbers(written: string, between = ','): number[] {
  return written.split(between).map(Number);
}

function leave(why: string): never {
  console.error(why);
  process.exit(1);
}

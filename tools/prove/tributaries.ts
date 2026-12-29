// Once on the original sheets, after rivers.py --tributaries 0 1 2 3 4 5.
// Read the level four sheets in the first folder. Write the changed ones and
// their recipe into the second, leaving every other plane exactly as it was.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseAllDocuments } from 'yaml';
import { hashOf, type PictureHeader, VERSION } from '../../contract/pages.ts';
import {
  ACROSS_GROUND,
  asFolded,
  BYTES_IN_PICTURE,
  BYTES_IN_SMOOTH_TIMES,
  BYTES_IN_TIMES,
  fromFolded,
  type TilesOfSheet,
} from '../../contract/pictures.ts';
import { foldedFile, tilesInFolded } from '../../cook/map/folded.ts';
import { contentPage } from '../../cook/page.ts';
import limits from '../../limits/limits.json' with { type: 'json' };

const [source, target] = process.argv.slice(2);
if (!source || !target || source === target)
  throw Error('Give two different folders for the original and new sheets.');
mkdirSync(`${target}/earth`, { recursive: true });
let recipe = readFileSync(`${source}/earth.yaml`, 'utf8');
const map = parseAllDocuments(recipe).find((item) => item.get('part') === 'map on a globe');
if (!map) throw Error('Missing map.');
const {
  picture: { sheets },
} = map.toJSON() as { picture: { sheets: TilesOfSheet[] } };
const closer = sheets.filter(({ level }) => level === 5);
const { aboutKB, tilesInView } = limits.content.tile;
const allowance = 0.9 * aboutKB * 1000;
const weights = [];
// The blue channel is the next to last plane, its low bytes followed at the same offset by its high bytes.
const half = BYTES_IN_PICTURE / 2;
const plane = ACROSS_GROUND ** 2;
const offsets = [half - 2 * plane, 2 * half - 2 * plane];
const count = 16,
  pitch = 128,
  width = count * pitch + 4;
for (let face = 0; face < 6; face++) {
  const name = `earth/4-${face}`;
  const file = readFileSync(`${source}/${name}.folded`);
  const { value: tiles } = tilesInFolded(file, count ** 2, { bytes: [BYTES_IN_PICTURE] });
  const times = readFileSync(`${source}/${name}-times.folded`);
  const { value: dated } = tilesInFolded(times, count ** 2, {
    bytes: [BYTES_IN_TIMES, BYTES_IN_SMOOTH_TIMES],
  });
  if (!tiles || !dated) throw Error('Unreadable folded sheets.');
  const more = readFileSync(`${process.env.EARTH_WORK}/maps/made/tributaries-${face}.bin`);
  if (more.length !== width * width) throw Error('Wrong number of river samples.');
  let changed = 0;
  let skipped = 0;
  for (const [at, bytes] of tiles.entries()) {
    const date = dated[at];
    if (!date || !bytes) throw Error('Incomplete global sheet.');
    const x = at % count,
      y = count - 1 - Math.floor(at / count);
    // The closer survey supplies its rivers here, as in sheets.py.
    const surveyed = closer.some(
      (sheet) =>
        sheet.face === face &&
        2 * x + 1 >= sheet.x &&
        2 * x < sheet.x + sheet.across &&
        2 * y + 1 >= sheet.y &&
        2 * y < sheet.y + sheet.up,
    );
    const top = Math.floor(at / count) * pitch * width + x * pitch;
    let stays = true;
    for (let row = 0; row < ACROSS_GROUND && !surveyed; row++) {
      if (more.subarray(top + row * width, top + row * width + ACROSS_GROUND).some((d) => d < 255)) {
        stays = false;
        break;
      }
    }
    const header: PictureHeader = {
      contract: VERSION,
      holds: 'picture',
      of: 'block:cosmos/earth',
      part: 'today',
      tile: { face, level: 4, x, y },
    };
    let bytesOnLine = 0;
    if (!stays) {
      const { value: picture } = fromFolded(bytes);
      if (!picture) throw Error('Unreadable picture.');
      for (let i = 0; i < plane; i++) {
        const channel = 4 * i + 2;
        const river = more[top + Math.floor(i / ACROSS_GROUND) * width + (i % ACROSS_GROUND)];
        picture.ground[channel] = Math.min(picture.ground[channel] as number, river as number);
      }
      // As in cook/map/pictures.ts, leave space for earlier dates on the same map.
      const candidate = bytes.slice();
      for (const least of [1, 2, 4, 9, 20, 45, 100]) {
        const combined = asFolded(picture, least);
        for (const start of offsets) candidate.set(combined.subarray(start, start + plane), start);
        const size = (await contentPage(header, [], [candidate, date])).file.length;
        if (size <= allowance) {
          bytes.set(candidate);
          bytesOnLine = size;
          changed++;
          break;
        }
      }
      if (!bytesOnLine) skipped++;
    }
    weights.push(bytesOnLine || (await contentPage(header, [], [bytes, date])).file.length);
  }
  const next = foldedFile(tiles);
  writeFileSync(`${target}/${name}.folded`, next);
  const hash = await hashOf(file);
  if (!recipe.includes(hash)) throw Error('The old sheet does not match the recipe.');
  recipe = recipe.replace(hash, await hashOf(next));
  console.log(
    name,
    skipped,
    'kept as they were for budget,',
    changed,
    'tiles changed, added bytes',
    next.length - file.length,
  );
}
const heaviest = weights.sort((a, b) => b - a).slice(0, tilesInView);
const total = heaviest.reduce((a, b) => a + b, 0);
console.log('Heaviest', heaviest, 'total', total);
if (total > tilesInView * allowance) throw Error('Over budget.');
writeFileSync(`${target}/earth.yaml`, recipe);

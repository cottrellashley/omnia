import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import type { Offset } from '../../contract/plane.ts';
import type { YearSeen } from '../../engine/plan/plan.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { cooked } from '../cook/cooked.ts';
import { openDrawing } from './drawn.ts';
import { townToDraw, TownFromAbove } from './from-above.ts';
import { startBrowser } from './kept.ts';

const YEARS: Record<string, YearSeen> = {
  summer: { leaves: 1, turned: 0, young: 0, withered: 0 },
  may: { leaves: 0.6, turned: 0, young: 1, withered: 0.1 },
  october: { leaves: 0.95, turned: 0.7, young: 0, withered: 0.2 },
  november: { leaves: 0.45, turned: 1, young: 0, withered: 0.5 },
  winter: { leaves: 0, turned: 1, young: 0, withered: 0.9 },
};
const asked = (process.env.YEARS ?? 'summer,october,november,winter').split(',');
const widths = (process.env.WIDTHS ?? '24,60,200').split(',').map(Number);
const nth = Number(process.env.NTH ?? 0);
let browser: PinnedBrowser;
let town: TownFromAbove;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  const whole = await cooked(townToDraw());
  town = new TownFromAbove(whole, await openDrawing(browser, whole, { width: 1280, height: 720 }));
}, 90_000);
afterAll(() => browser?.close());

test('look', async () => {
  const groups = town.laid.ground.crowds.flatMap(({ groups }) => groups).filter((group) => 'stand' in group);
  const lines = groups.map((group, at) => `${at} ${'stand' in group ? `${group.stand.length} ${JSON.stringify(group.stand[0])} ${JSON.stringify({ ...group, stand: undefined })}` : ''}`);
  writeFileSync('/tmp/year-look/groups.txt', lines.join('\n'));
  const group = groups[nth];
  const [tree] = group && 'stand' in group ? group.stand : [];
  if (!tree) throw new Error('no tree');
  const at: Offset = [tree[0], tree[1]];
  const noon = town.noonOf(group?.life?.start.date.day ?? 9000, at);
  for (const width of widths) {
    const plan = town.planAt(at, noon, width, width < 40 ? tree[2] * 0.6 : 0);
    for (const name of asked) {
      const year = YEARS[name] as YearSeen;
      await town.pictureOf({ ...plan, stays: plan.stays.map((stays) => ({ ...stays, year })) });
      writeFileSync(`/tmp/year-look/${name}-${width}.png`, await (town as any).shot());
    }
  }
  expect(true).toBe(true);
}, 280_000);

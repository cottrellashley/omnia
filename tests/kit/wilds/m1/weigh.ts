import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { FLAGS } from '../../../../tools/browser/browser.ts';
import { pinnedChrome } from '../../../../tools/browser/chrome.ts';

/*
 * Estimates what one pixel of a natural ground costs on an M1, the chip of the slower measure laptop. Chrome turns the look
 * into the code that it hands to a driver. Mesa's open driver for that chip compiles it here, and says how many beats it
 * takes. Nothing is drawn, and what is read from pictures is not counted. So it is an estimate and never a measurement, and
 * it is best at comparing two versions of a look.
 *
 *   sh tests/kit/wilds/m1/set-up.sh
 *   node tests/kit/wilds/m1/weigh.ts "ice,dunes" "4,0.25,0.01"
 *
 * The first list names grounds, and the second says how many metres of ground a pixel shows.
 */
const [looks = 'ice', pixels = '4,1,0.25,0.05,0.01,0.002'] = process.argv.slice(2);
const chip = join(homedir(), '.cache/omnia/m1');
if (!existsSync(join(chip, 'cost'))) throw new Error('Run "sh tests/kit/wilds/m1/set-up.sh" first.');

// 8 cores work on 128 numbers each in every beat, and there are 1.278 thousand million beats in a second.
const NUMBERS_A_SECOND = 8 * 128 * 1.278e9;
const PIXELS_OF_A_PICTURE = 5.8e6;

const folder = mkdtempSync(join(tmpdir(), 'weigh-'));
const server = await createServer({
  root: resolve(import.meta.dirname, '../../../..'),
  configFile: false,
  appType: 'mpa',
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
});
const browser = await chromium.launch({
  executablePath: await pinnedChrome(),
  args: [...FLAGS, '--enable-dawn-features=dump_shaders,disable_symbol_renaming'],
});
try {
  await server.listen();
  const page = await browser.newPage();
  const said: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('SPIRV disassembly')) said.push(message.text());
  });
  await page.goto(new URL('tests/kit/wilds/m1/index.html', server.resolvedUrls?.local[0]).href);
  await page.waitForFunction(() => 'weigh' in globalThis);

  const names: string[] = [];
  const asked: string[] = [];
  for (const look of looks.split(',')) {
    for (const pixel of pixels.split(',').map(Number)) {
      said.length = 0;
      const wrong = await page.evaluate(([look, pixel]) => globalThis.weigh(look, pixel), [
        look,
        pixel,
      ] as const);
      if (wrong) throw new Error(`The look of ${look} does not build:\n${wrong}`);
      while (said.length === 0) await page.waitForTimeout(20);
      const code = (said[0] as string).slice((said[0] as string).indexOf('; SPIR-V'));
      const file = join(folder, `${names.length}`);
      writeFileSync(`${file}.txt`, code);
      const assembler = join(chip, 'usr/bin/spirv-as');
      execFileSync(assembler, ['--target-env', 'vulkan1.3', '-o', `${file}.spv`, `${file}.txt`]);
      const entry = /OpEntryPoint GLCompute %\S+ "([^"]+)"/.exec(code)?.[1] ?? '';
      names.push(`${look}, ${pixel} m a pixel`);
      asked.push(`${file}.spv`, entry, boundIn(code));
    }
  }
  const env = {
    ...process.env,
    VK_DRIVER_FILES: join(chip, 'm1.json'),
    LD_PRELOAD: join(chip, 'm1.so'),
    MESA_SHADER_CACHE_DISABLE: '1',
  };
  const lines = execFileSync(join(chip, 'cost'), asked, { env, encoding: 'utf8' }).trim().split('\n');
  for (const [at, line] of lines.entries()) {
    const beats = Number(/\|ALU=(\d+)/.exec(line)?.[1]);
    const ms = ((beats * PIXELS_OF_A_PICTURE) / NUMBERS_A_SECOND) * 1000;
    console.log(`${names[at]}: ${beats} beats, so about ${ms.toFixed(1)} ms for a whole picture`);
  }
} finally {
  await Promise.all([browser.close(), server.close()]);
  rmSync(folder, { recursive: true, force: true });
}

/** Which sort of thing each binding of a shader is, in the numbers that Vulkan gives them. */
function boundIn(code: string): string {
  const [SAMPLER, READ, WRITTEN, GIVEN, STORED] = [0, 2, 3, 6, 7];
  const sorts = new Map<string, number>();
  for (const [, id = '', sort, rest = ''] of code.matchAll(
    /(%\S+) = OpType(Image|Sampler|Struct)\b ?(.*)/g,
  )) {
    const picture = / 2 \S+$/.test(rest) ? WRITTEN : READ;
    sorts.set(id, sort === 'Sampler' ? SAMPLER : sort === 'Struct' ? GIVEN : picture);
  }
  const pointers = new Map(
    [...code.matchAll(/(%\S+) = OpTypePointer (\S+) (%\S+)/g)].map(([, id, where, to]) => [
      id,
      { where, to },
    ]),
  );
  const bound = [...code.matchAll(/OpDecorate (%\S+) Binding (\d+)/g)].map(([, id = '', binding]) => {
    const type = new RegExp(`${id.replaceAll('$', '\\$')} = OpVariable (%\\S+)`).exec(code)?.[1];
    const pointer = pointers.get(type);
    const sort = pointer?.where === 'StorageBuffer' ? STORED : sorts.get(pointer?.to ?? '');
    return `${binding}:${pointer?.where === 'Uniform' ? GIVEN : sort}`;
  });
  return bound.join(',');
}

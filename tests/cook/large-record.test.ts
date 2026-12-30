import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { readRecord, writeRecord } from '../../cook/work/cache.ts';
import type { CookRecord } from '../../cook/work/record.ts';

test('incremental builds preserve legacy JSON, many rows, Unicode and line breaks without one global string', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'omnia-cache-'));
  try {
    const path = join(folder, 'record.json');
    for (const count of [0, 1, 5100]) {
      const record: CookRecord = {
        cook: 'example',
        pieces: { 名: 'line\nbreak', '"': '\\' },
        makings: Array.from({ length: count }, (_, i) => ({
          sort: 'stays',
          pages: [String(i)],
          from: ['a', 'b'],
        })),
        steps: Object.fromEntries(
          Array.from({ length: count }, (_, i) => [String(i), { ok: true, value: ['古代', i, true, null] }]),
        ),
      };
      writeFileSync(path, JSON.stringify(record));
      expect(await readRecord(path)).toEqual(record);
      await writeRecord(path, record);
      expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual(record);
      expect(await readRecord(path)).toEqual(record);
      writeFileSync(path, readFileSync(path, 'utf8').slice(0, -5));
      await expect(readRecord(path)).rejects.toThrow();
    }
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

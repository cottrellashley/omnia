import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { type Numbers, nameOf, readNumbers, textOf } from '../../apps/rig/numbers.ts';
import { faultsOfKept } from '../../tools/numbers/account.ts';
import { GOOD_RUN } from './made-up-run.ts';

/** The file of the made-up run, or another text, with one piece of it changed. */
function changed(from: string, to: string, text = textOf(GOOD_RUN)): string {
  expect(text.split(from), `"${from}" stands once in the file`).toHaveLength(2);
  return text.replace(from, to);
}

describe('a file of numbers', () => {
  test('holds everything that was read, and is read back as it was', () => {
    expect(readNumbers(textOf(GOOD_RUN))).toEqual({ value: GOOD_RUN });
  });

  test('leaves out what the browser does not tell, and is read back without it', () => {
    const { version: _, system: __, memory: ___, ...browser } = GOOD_RUN.browser;
    const { software: ____, step: _____, ...chip } = GOOD_RUN.chip;
    const { soonest: ______, ...screen } = GOOD_RUN.screen;
    const [first, ...others] = GOOD_RUN.trials;
    if (first === undefined) throw new Error('The made-up run has lost its trials.');
    const { ms: _______, ...unread } = first;
    const told: Numbers = { ...GOOD_RUN, browser, chip, screen, trials: [unread, ...others] };
    expect(readNumbers(textOf(told))).toEqual({ value: told });
  });

  test('keeps a tenth of a microsecond, and no more', () => {
    const { value } = readNumbers(textOf({ ...GOOD_RUN, lasted: 341.123456789 }));
    expect(value?.lasted).toBe(341.1235);
  });

  test('is laid out for a person: what belongs together stands on one line', () => {
    const lines = textOf(GOOD_RUN).split('\n');
    expect(lines).toContain(
      '  "lost": [ { "thread": "worker", "ms": 240 }, { "thread": "page", "ms": 260 } ],',
    );
    // Only a text that is long by itself makes a line long.
    for (const line of lines) expect(line.length < 122 || line.includes('"agent"'), line).toBe(true);
  });

  test('of an older version is refused in plain words', () => {
    expect(readNumbers(changed('"version": 1,', '"version": 0,'))).toEqual({
      faults: [
        {
          line: 3,
          said:
            'This file is of an older version than 1, which is the one that is read now. Open the measuring page ' +
            'again, let it run, and use the file that it makes.',
        },
      ],
    });
  });

  test('of a newer version is refused in plain words', () => {
    expect(readNumbers(changed('"version": 1,', '"version": 2,')).faults).toEqual([
      {
        line: 3,
        said: 'This file is of version 2, and this copy of the repository reads version 1. Bring the copy up to date.',
      },
    ]);
  });

  test.for(['', '{}', '[1, 2]', 'some words', '{ "format": "something else", "version": 1 }'])(
    'is told from another file: %j',
    (text) => {
      expect(readNumbers(text).faults).toEqual([
        { line: 1, said: 'This is no file of numbers from the measuring page.' },
      ]);
    },
  );

  test('that was cut short is refused', () => {
    const text = textOf(GOOD_RUN);
    for (const share of [0.3, 0.6, 0.95]) {
      const { value, faults } = readNumbers(text.slice(0, share * text.length));
      expect(value).toBeUndefined();
      expect(faults?.length).toBeGreaterThan(0);
    }
  });

  test('that was changed by hand is refused on the lines where it is wrong', () => {
    const text = changed('"cores": 8', '"cores": 7.5', changed('"lasted": 341.5', '"lasted": "long"'));
    const lineOf = (words: string) => 1 + text.split('\n').findIndex((line) => line.includes(words));
    expect(readNumbers(text).faults).toEqual([
      { line: lineOf('"long"'), said: '"lasted" is "long". Give a number, 0 or more.' },
      { line: lineOf('7.5'), said: '"cores" is 7.5. Give a whole number, 0 or more.' },
    ]);
  });
});

describe('the name of a file of numbers', () => {
  const agents = {
    'chrome-146': GOOD_RUN.browser.agent,
    'edg-146': `${GOOD_RUN.browser.agent} Edg/146.0.0.0`,
    'firefox-151': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:151.0) Gecko/20100101 Firefox/151.0',
    'safari-26':
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15',
    browser: 'Something new',
  };

  test.for(Object.entries(agents))('tells when, on what and in what it ran: %s', ([browser, agent]) => {
    const run = { ...GOOD_RUN, browser: { ...GOOD_RUN.browser, agent } };
    expect(nameOf(run)).toBe(`2027-01-02-0905-macbook-air-m1-8-gb-${browser}.json`);
  });
});

describe('the files that docs/measurements keeps', () => {
  const folder = resolve(import.meta.dirname, '../../docs/measurements');
  const kept = readdirSync(folder).filter((file) => file !== 'README.md');

  test('each come from a whole run on a real laptop, under the name that the page gave them', () => {
    expect(kept.flatMap((file) => faultsOfKept(file, readFileSync(join(folder, file), 'utf8')))).toEqual([]);
  });

  const name = nameOf(GOOD_RUN);
  test.for<{ what: string; file?: string; text: string; said: string }>([
    {
      what: 'came from a software chip',
      text: changed('"software": false', '"software": true'),
      said: 'This ran on a software chip, so its numbers say nothing of any laptop.',
    },
    {
      what: 'came from a chip that may be a software one',
      text: changed('"software": false,', ''),
      said: 'The browser does not say whether its chip is a software one, so its numbers cannot be trusted.',
    },
    {
      what: 'came from a tiny run',
      text: changed('"size": "full"', '"size": "tiny"'),
      said: 'This was a tiny run, which only shows that the page runs to its end.',
    },
    {
      what: 'came from a page that nobody published',
      text: changed(GOOD_RUN.engine, `${GOOD_RUN.engine}, and changes that are not committed`),
      said: 'The page was not the published one, so nobody can tell which engine ran.',
    },
    {
      what: 'was disturbed',
      text: changed('"disturbed": []', '"disturbed": ["The laptop ran on its battery."]'),
      said: 'The laptop ran on its battery.',
    },
    {
      what: 'was given another name',
      file: 'the good one.json',
      text: textOf(GOOD_RUN),
      said: `Keep this file under the name that the page gave it, ${name}.`,
    },
  ])('may not hold one that $what', ({ file = name, text, said }) => {
    expect(faultsOfKept(file, text)).toEqual([`${file}: ${said}`]);
  });

  test('may hold one that is good, and none that cannot be read', () => {
    expect(faultsOfKept(name, textOf(GOOD_RUN))).toEqual([]);
    expect(faultsOfKept('notes.txt', 'some words')).toEqual([
      'notes.txt:1: This is no file of numbers from the measuring page.',
    ]);
  });
});

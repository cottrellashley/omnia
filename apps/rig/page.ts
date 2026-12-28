import { engineOf } from './frames.ts';
import {
  type Judged,
  journeysIn,
  judgeJourney,
  judgeLoss,
  judgeTrials,
  type Verdict,
  whyNoMeasure,
  wordsOf,
} from './judge.ts';
import { lookAtLaptop, type Sight } from './look.ts';
import { type Numbers, nameOf, textOf } from './numbers.ts';
import { run, type Step, wordsFor } from './run.ts';

/* What a person sees of the rig: a form to start with, the pictures while it runs, and the file at the end. */

const asked = new URLSearchParams(location.search);
const isTiny = asked.get('size') === 'tiny';

byId<HTMLFormElement>('start').addEventListener('submit', async (event) => {
  event.preventDefault();
  const laptop = byId<HTMLInputElement>('laptop').value.trim();
  await fillTheScreen();
  show('during');
  const step = byId('step');
  try {
    const numbers = await run({
      laptop,
      engine: engineOf(document),
      isTiny,
      only: asked.get('only')?.split(',') ?? [],
      stage: byId('stage'),
      tell: (at) => {
        step.textContent = `${nowDoing(at)} Please leave the laptop alone.`;
      },
    });
    showNumbers(numbers);
  } catch (error) {
    byId('outcome').textContent = 'Nothing could be measured here';
    byId('next').textContent = error instanceof Error ? error.message : String(error);
    byId('made').hidden = true;
  }
  if (document.fullscreenElement) await document.exitFullscreen();
  show('after');
});
byId('sights').append(...(await lookAtLaptop()).flatMap(linesOf));

/** Asks for the whole screen, and for the screen to stay on. A browser may refuse either, and the run goes on. */
async function fillTheScreen(): Promise<void> {
  await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
  await navigator.wakeLock?.request('screen').catch(() => {});
  // The window grows for a moment, and the pictures are made at the size that it ends at.
  if (document.fullscreenElement && !isTiny) await new Promise((grown) => setTimeout(grown, 2000));
}

function nowDoing({ at, of, doing, thread }: Step): string {
  return `${at} of ${of}. ${doing}, drawn from ${wordsFor(thread)}.`;
}

function showNumbers(numbers: Numbers): void {
  const text = textOf(numbers);
  const save = byId<HTMLAnchorElement>('save');
  save.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  save.download = nameOf(numbers);

  const reasons = whyNoMeasure(numbers);
  byId('next').textContent =
    reasons.length === 0
      ? 'Save the file, and give it to the agent.'
      : 'These numbers do not count, for the reasons below. If you can mend them, open this page again and press Start.';
  byId('reasons').replaceChildren(...reasons.map((reason) => element('li', reason)));

  byId('trials').replaceChildren(...judgeTrials(numbers).map(rowOf));
  byId('journeys').replaceChildren(
    ...journeysIn(numbers).flatMap((journey) => [
      headOf(`The journey ${journey}`),
      ...judgeJourney(numbers, journey).map(rowOf),
    ]),
    headOf('A lost chip'),
    rowOf(judgeLoss(numbers)),
  );
  byId('troubled').hidden = numbers.troubles.length === 0;
  byId('troubles').replaceChildren(...numbers.troubles.map((trouble) => element('li', trouble)));

  const copied = byId<HTMLTextAreaElement>('numbers');
  copied.value = text;
  byId('copy').addEventListener('click', async ({ currentTarget }) => {
    copied.select();
    await navigator.clipboard.writeText(text);
    (currentTarget as HTMLElement).textContent = 'Copied';
  });
}

function rowOf({ what, limit, unit, from }: Verdict): HTMLElement {
  const cellOf = (judged: Judged) => {
    const cell = element('td', wordsOf(judged, unit));
    if (judged.said === 'missed') cell.classList.add('wrong');
    return cell;
  };
  const row = document.createElement('tr');
  row.append(element('td', what), element('td', limit), cellOf(from.worker), cellOf(from.page));
  return row;
}

/** A row that says what the rows under it are about. */
function headOf(words: string): HTMLElement {
  const head = element('th', words);
  head.setAttribute('colspan', '4');
  head.setAttribute('scope', 'rowgroup');
  const row = document.createElement('tr');
  row.append(head);
  return row;
}

function linesOf({ what, seen, wrong }: Sight): HTMLElement[] {
  const lines = [element('dt', what), element('dd', `${seen}.`)];
  if (wrong === undefined) return lines;
  const mend = element('dd', wrong);
  mend.classList.add('wrong');
  return [...lines, mend];
}

function element(name: string, words: string): HTMLElement {
  const made = document.createElement(name);
  made.textContent = words;
  return made;
}

/** Shows one of the three parts of the page. */
function show(part: 'before' | 'during' | 'after'): void {
  for (const name of ['before', 'during', 'after']) byId(name).hidden = name !== part;
}

function byId<Kind extends HTMLElement>(id: string): Kind {
  const found = document.getElementById(id);
  if (found === null) throw new Error(`The page has lost its "${id}".`);
  return found as Kind;
}

import type { Fault } from '../../contract/reading.ts';
import type { Release } from '../../contract/release.ts';
import { type Calendar, calendarOf } from '../../contract/time/calendar.ts';
import { compareDates, compareSpans, type ExactDate } from '../../contract/time/dates.ts';
import { readGivenDate } from '../../contract/time/given.ts';
import { type Pace, STILL } from '../../contract/time/pace.ts';
import type { Action } from '../../engine/act/actions.ts';
import type { AboutChip, Refused, Shown } from '../../engine/act/notices.ts';
import { pacesOf, stepped } from './paces.ts';
import {
  BROKEN,
  chipInWords,
  dateInWords,
  lengthInWords,
  linkRefused,
  paceInWords,
  refusalInWords,
  settledInWords,
  stateInWords,
} from './words.ts';

/* The one panel of the page. It says what is shown, and has a field for whatever a hand on the picture cannot say. */

export interface Panel {
  /** The release is known, and with it the calendar that its dates are written in. */
  opened(release: Omit<Release, 'clocks'>): void;
  shown(shown: Shown): void;
  /** Gives a program that reads the page aloud what the panel says now. */
  sayAloud(): void;
  chip(about: AboutChip): void;
  /** Something in the engine itself broke, in the words of the engine. */
  broken(words: string): void;
  refused(refused: Refused): void;
  /** A link that no view can be read from. */
  wrongLink(faults: readonly Fault[]): void;
  /** Says something else that went wrong. It stands until a person asks for something. */
  warn(words: string): void;
  /** What went wrong so far is no longer of interest. */
  forget(): void;
}

/** What the panel can ask for. */
export interface Asks {
  act(action: Action): void;
  /** Lets time stand still, or run on as it ran before. */
  stopOrGoOn(): void;
  /** How time runs, or how it ran before it stood still. */
  going(): Pace;
  /** The link of the view that stands now. */
  linkNow(): string;
}

export function makePanel({ act, stopOrGoOn, going, linkNow }: Asks): Panel {
  let world: { readonly release: Omit<Release, 'clocks'>; readonly calendar: Calendar } | undefined;
  let paces: readonly Pace[] = [];
  let last: Shown | undefined;

  const forget = () => byId('wrong').replaceChildren();
  const warn = (...sentences: readonly string[]) => {
    byId('wrong').append(...sentences.map((words) => element('p', words)));
    unfold();
  };
  const ask = (action: Action) => {
    forget();
    act(action);
  };

  const thing = fieldOf('thing', {
    standing: () => last?.view.chosen ?? '',
    take(id) {
      ask({ choose: id });
      return true;
    },
  });
  fieldOf('when', {
    standing: () => (last && world?.calendar.inWords(last.view.date)) ?? '',
    take(words) {
      if (!world) return false;
      const { value, fault } = readGivenDate(words, world.calendar);
      if (fault === undefined) ask({ date: value.date });
      else {
        forget();
        warn('That date could not be read.', fault);
      }
      return fault === undefined;
    },
  });
  const choice = byId<HTMLSelectElement>('paces');
  choice.addEventListener('change', () => {
    const pace = paces[choice.selectedIndex];
    if (pace) ask({ pace });
  });
  const steps = (['slower', 'faster'] as const).map((to) => {
    const button = byId<HTMLButtonElement>(to);
    const next = () => last && stepped(paces, last.view.pace, to, going());
    button.addEventListener('click', () => {
      const pace = next();
      if (pace) ask({ pace });
    });
    return { button, next };
  });
  byId('pause').addEventListener('click', () => {
    forget();
    stopOrGoOn();
  });
  byId('now').addEventListener('click', () => {
    if (world) ask({ date: world.release.present });
  });
  byId('copy').addEventListener('click', () => void copy(linkNow()));

  return {
    warn,
    forget,
    wrongLink: (faults) => warn(linkRefused(last !== undefined), ...faults.map(({ said }) => said)),
    refused({ refused, why }) {
      // Something else was asked for before its turn came, and that is what is shown.
      if (why.length === 0) return;
      warn(refusalInWords(refused, last !== undefined), ...why.map(({ said }) => said));
      if ('choose' in refused) thing.giveBack(refused.choose);
    },
    opened(release) {
      const calendar = calendarIn(release);
      world = { release, calendar };
      paces = pacesOf(calendar);
      choice.replaceChildren(...paces.map((pace) => element('option', paceInWords(pace, calendar))));
    },
    shown(shown) {
      if (!world) return;
      const { release, calendar } = world;
      const { view, chosen, settled } = shown;
      write('chosen', view.chosen);
      write('state', stateInWords(chosen, view.chosen));
      write('width', lengthInWords(view.width));
      write('date', dateInWords(view.date, calendar));
      write('end', endInWords(view.date, release));
      write('settled', settledInWords(settled));
      const isNewPace = !last || compareSpans(last.view.pace, view.pace) !== 0;
      if (isNewPace) {
        const words = `${paceInWords(view.pace, calendar)}.`;
        write('pace', words);
        // While time runs nothing more is read aloud.
        if (last && compareSpans(view.pace, STILL) !== 0) write('said', `Time: ${words}`);
        choice.selectedIndex = paces.findIndex((pace) => compareSpans(pace, view.pace) === 0);
        write('pause', compareSpans(view.pace, STILL) === 0 ? 'Go on' : 'Pause');
      }
      byId('opening').hidden = true;
      byId('shown').hidden = false;
      last = shown;
      if (isNewPace) for (const { button, next } of steps) button.disabled = next() === undefined;
    },
    sayAloud: () => write('said', accountOf(byId('account'))),
    chip(about) {
      const words = chipInWords(about) ?? '';
      write('chip', words);
      byId('opening').hidden = last !== undefined || words !== '';
      if (words !== '') unfold();
    },
    broken(words) {
      byId('opening').hidden = true;
      // An engine may break again and again.
      forget();
      warn(BROKEN, words);
    },
  };
}

function calendarIn(release: Pick<Release, 'calendar'>): Calendar {
  const { value, fault } = calendarOf(release.calendar);
  if (fault !== undefined) throw new Error(fault);
  return value;
}

/** Whether a date is one of the two at which time stops. */
function endInWords(date: ExactDate, { start, present }: Pick<Release, 'start' | 'present'>): string {
  if (compareDates(date, present) === 0) return 'This is the latest date.';
  return compareDates(date, start) === 0 ? 'This is the earliest date.' : '';
}

/** What the lines of a list say, one after another: "Width: 40,000 km." */
function accountOf(list: HTMLElement): string {
  const lines = [...list.children].flatMap(({ localName, textContent }) => {
    if (!textContent) return [];
    return localName === 'dt' ? `${textContent}:` : textContent.replace(/\.?$/, '.');
  });
  return lines.join(' ');
}

/** What a field is for. */
interface Use {
  /** What stands now, for whoever goes into the field. */
  standing(): string;
  /** Takes what was typed, or leaves it to be put right. */
  take(words: string): boolean;
}

/**
 * A field in a form of its own. It is empty until somebody goes into it. Then it holds what stands, to be altered, and
 * nothing writes over it any more.
 */
function fieldOf(id: string, { standing, take }: Use): { giveBack(words: string): void } {
  const input = byId<HTMLInputElement>(id);
  let offered = '';
  input.addEventListener('focus', () => {
    if (input.value !== '') return;
    offered = standing();
    input.value = offered;
    input.select();
  });
  input.addEventListener('blur', () => {
    if (input.value === offered) input.value = '';
  });
  input.form?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (take(input.value.trim())) input.value = '';
  });
  return {
    giveBack(words) {
      if (input.value === '') input.value = words;
    },
  };
}

/** Copies a link. A browser may refuse, and then the button says where else it stands. */
async function copy(link: string): Promise<void> {
  const button = byId('copy');
  const words = await navigator.clipboard.writeText(link).then(
    () => 'The link is copied',
    () => 'Take it from the address above',
  );
  button.textContent = words;
  setTimeout(() => {
    button.textContent = 'Copy the link';
  }, 2000);
}

/** Whoever has folded the panel away still sees what went wrong. */
function unfold(): void {
  byId<HTMLDetailsElement>('panel').open = true;
}

function write(id: string, words: string): void {
  const line = byId(id);
  if (line.textContent !== words) line.textContent = words;
}

function element(name: string, words: string): HTMLElement {
  const made = document.createElement(name);
  made.textContent = words;
  return made;
}

export function byId<Kind extends HTMLElement>(id: string): Kind {
  const found = document.getElementById(id);
  if (found === null) throw new Error(`The page has lost its "${id}".`);
  return found as Kind;
}

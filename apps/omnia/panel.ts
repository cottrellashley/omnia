import type { Fault } from '../../contract/reading.ts';
import type { Release } from '../../contract/release.ts';
import { THEMES, type Theme } from '../../contract/theme.ts';
import { type Calendar, calendarOf } from '../../contract/time/calendar.ts';
import { compareDates, compareSpans, type ExactDate, spanBetween } from '../../contract/time/dates.ts';
import { readGivenDate } from '../../contract/time/given.ts';
import { type ByFlow, isByFlow, isStill, type Pace } from '../../contract/time/pace.ts';
import type { Action } from '../../engine/act/actions.ts';
import type { AboutChip, AboutLine, Refused, Shown } from '../../engine/act/notices.ts';
import { byId } from './by-id.ts';
import { isAtEnd, PLAY_IN_WORDS, timeIn } from './ends.ts';
import { offerLayers } from './layers.ts';
import { meant } from './meant.ts';
import { pacesOf, stepped } from './paces.ts';
import {
  BROKEN,
  chipInWords,
  dateInWords,
  lengthInWords,
  lineInWords,
  linkRefused,
  paceInWords,
  refusalInWords,
  settledInWords,
  stateInWords,
  THEMES_IN_WORDS,
  waitInWords,
} from './words.ts';

/* The one panel of the page. It says what is shown, and has a field for whatever a hand on the picture cannot say. */

export interface Panel {
  /** The release is known, and with it the calendar that its dates are written in. */
  opened(release: Omit<Release, 'clocks'>): void;
  shown(shown: Shown): void;
  /** The view is drawn in this theme from now on. */
  painted(theme: Theme): void;
  /** Gives a program that reads the page aloud what the panel says now. */
  sayAloud(): void;
  chip(about: AboutChip): void;
  line(about: AboutLine): void;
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
  /** Lets time stand still, or run on as it ran before. At its end it begins again. */
  stopOrGoOn(): void;
  /** How time runs, or how it ran before it stood still. */
  going(): Pace | ByFlow;
  /** The link of the view that stands now. */
  linkNow(): string;
  /** Draws everything in another theme, and remembers it. */
  paint(theme: Theme): void;
}

/** The page says what it waits for if its first picture is not here after so long, in milliseconds. */
const LONG = 4_000;

/** Time runs by the flow of what is shown, on or back. The page offers both before all paces that can be set. */
const BY_FLOW = [
  ['flow', 'By itself'],
  ['flow back', 'By itself, back'],
] as const;

export function makePanel({ act, stopOrGoOn, going, linkNow, paint }: Asks): Panel {
  let world: { readonly release: Omit<Release, 'clocks'>; readonly calendar: Calendar } | undefined;
  let paces: readonly Pace[] = [];
  let last: Shown | undefined;
  /** Whether there is a chip to draw with, whether the engine broke, and whether the first picture takes long. */
  let [hasChip, isBroken, isLate] = [false, false, false];
  setTimeout(() => {
    isLate = true;
    sayOpening();
  }, LONG);
  /** Says that the world is being opened, until there is a picture. Where something is wrong, that is said instead. */
  const sayOpening = () => {
    const hasPicture = last !== undefined && last.settled !== 'not here yet';
    const isWrong = isBroken || byId('chip').textContent !== '' || byId('line').textContent !== '';
    byId('opening').hidden = hasPicture || isWrong;
    if (isLate) write('opening', waitInWords({ chip: hasChip, world: world !== undefined }));
  };

  const forget = () => byId('wrong').replaceChildren();
  const warn = (...sentences: readonly string[]) => {
    byId('wrong').append(...sentences.map((words) => element('p', words)));
  };
  /** Says what is wrong with something that the page has a line for, or takes it back. */
  const sayWrong = (id: string, words = '') => {
    write(id, words);
    sayOpening();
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
      if (fault === undefined) ask(meant(value.date, value.doubt));
      else {
        forget();
        warn('That date could not be read.', fault);
      }
      return fault === undefined;
    },
  });
  const choice = byId<HTMLSelectElement>('paces');
  const setPace = (pace: Pace | ByFlow) => ask({ glide: { pace } });
  const offered = (): readonly (Pace | ByFlow)[] => [...BY_FLOW.map(([flow]) => flow), ...paces];
  choice.addEventListener('change', () => {
    const pace = offered()[choice.selectedIndex];
    if (pace) setPace(pace);
  });
  const steps = (['slower', 'faster'] as const).map((to) => {
    const button = byId<HTMLButtonElement>(to);
    const next = () => {
      if (!last || !world) return undefined;
      const { release } = world;
      const { date } = last.view;
      const pace = stepped(paces, last.pace, to, { last: going(), since: spanBetween(release.start, date) });
      return pace && isAtEnd(date, pace, release) ? undefined : pace;
    };
    button.addEventListener('click', () => {
      const pace = next();
      if (pace) setPace(pace);
    });
    return { button, next };
  });
  const pause = byId('pause');
  pause.addEventListener('click', () => {
    forget();
    stopOrGoOn();
  });
  byId('now').addEventListener('click', () => {
    if (world) ask({ date: world.release.present });
  });
  let layers: ReturnType<typeof offerLayers> | undefined;
  const themes = byId<HTMLSelectElement>('themes');
  themes.replaceChildren(...THEMES.map((theme) => element('option', THEMES_IN_WORDS[theme])));
  themes.addEventListener('change', () => {
    const theme = THEMES[themes.selectedIndex];
    if (theme) paint(theme);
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
      layers = offerLayers(release, calendar, (names) => ask({ layers: names }));
      paces = pacesOf(calendar);
      const words = [
        ...BY_FLOW.map(([, words]) => words),
        ...paces.map((pace) => paceInWords(pace, calendar)),
      ];
      choice.replaceChildren(...words.map((words) => element('option', words)));
    },
    shown(shown) {
      if (!world) return;
      const { release, calendar } = world;
      const { view, chosen, pace, settled } = shown;
      layers?.(view);
      write('chosen', view.chosen);
      write('state', stateInWords(chosen, view.chosen));
      write('width', lengthInWords(view.width));
      write('date', dateInWords(view.date, calendar));
      write('end', endInWords(view.date, release));
      write('settled', settledInWords(settled));
      const words = `${paceInWords(pace, calendar)}${isByFlow(view.pace) ? ', by itself' : ''}.`;
      write('pace', words);
      if (!last || !isSamePace(last.view.pace, view.pace)) {
        // While time runs nothing more is read aloud.
        if (last && !isStill(view.pace)) write('said', `Time: ${words}`);
        choice.selectedIndex = offered().findIndex((pace) => isSamePace(pace, view.pace));
      }
      const time = timeIn(shown, going(), release);
      if (pause.dataset.time !== time) {
        pause.dataset.time = time;
        pause.title = PLAY_IN_WORDS[time];
        write('pause', PLAY_IN_WORDS[time]);
      }
      byId('shown').hidden = false;
      last = shown;
      sayOpening();
      for (const { button, next } of steps) button.disabled = next() === undefined;
    },
    painted(theme) {
      themes.selectedIndex = THEMES.indexOf(theme);
    },
    sayAloud: () => write('said', accountOf(byId('account'))),
    chip(about) {
      hasChip = about.chip === 'open';
      sayWrong('chip', chipInWords(about));
    },
    line: (about) => sayWrong('line', lineInWords(about)),
    broken(words) {
      isBroken = true;
      sayOpening();
      // An engine may break again and again.
      forget();
      warn(BROKEN, words);
    },
  };
}

function isSamePace(one: Pace | ByFlow, other: Pace | ByFlow): boolean {
  if (isByFlow(one) || isByFlow(other)) return one === other;
  return compareSpans(one, other) === 0;
}

export function calendarIn(release: Pick<Release, 'calendar'>): Calendar {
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

function write(id: string, words: string): void {
  const line = byId(id);
  if (line.textContent !== words) line.textContent = words;
}

function element(name: string, words: string): HTMLElement {
  const made = document.createElement(name);
  made.textContent = words;
  return made;
}

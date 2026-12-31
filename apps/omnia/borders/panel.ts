import { write } from '../by-id.ts';
import { adjacent, firstYear, highlights, lastYear, yearFrom, yearName } from './dates.ts';
import type { Polity } from './records.ts';

function make<K extends keyof HTMLElementTagNameMap>(tag: K, id = '', text = '') {
  const node = document.createElement(tag);
  if (id) node.id = id;
  if (text) node.textContent = text;
  return node;
}
function button(text: string, label: string, run: () => void) {
  const node = make('button', '', text);
  node.type = 'button';
  node.setAttribute('aria-label', label);
  node.title = label;
  node.onclick = run;
  return node;
}

/** The pointer on the native range runs between the centres of its end stops.
 * Mark each century on that same axis. The calendar counts 1 BC as year zero. */
function yearRuler(slider: HTMLInputElement, ends: HTMLElement) {
  const ruler = make('div', 'border-ruler');
  const marks = make('div', 'border-centuries');
  marks.setAttribute('aria-hidden', 'true');
  for (let century = -3300; century <= lastYear; century += 100) {
    const year = century <= 0 ? century + 1 : century;
    const mark = make('i');
    mark.style.left = `${((year - firstYear) / (lastYear - firstYear)) * 100}%`;
    if (century % 500 === 0) mark.className = 'major';
    if (century === 0) mark.dataset.era = yearName(year);
    marks.append(mark);
  }
  ruler.append(marks, slider, ends);
  return ruler;
}

interface Commands {
  toggle(): void;
  firstCivilisations(): void;
  seek(year: number): void;
  visit(id: string, year?: number): void;
  select(polity?: Polity): void;
  read(id: string): void;
}

export function borderPanel(polities: readonly Polity[], actions: Commands, inline = false) {
  const panel = make('section', 'border-panel');
  panel.setAttribute('aria-label', 'Historical borders');
  if (!inline) panel.dataset.overPicture = '';
  panel.hidden = true;
  const top = make('div', 'border-controls');
  const output = make('output', 'border-date');
  const slider = make('input', 'border-year');
  slider.type = 'range';
  slider.min = String(firstYear);
  slider.max = String(lastYear);
  slider.setAttribute('aria-label', 'Map year');
  output.htmlFor.add(slider.id);
  let previous: number | undefined;
  let next: number | undefined;
  const back = button('‹', 'Previous border change', () => {
    if (previous !== undefined) actions.seek(previous);
  });
  const forward = button('›', 'Next border change', () => {
    if (next !== undefined) actions.seek(next);
  });
  const search = button('Find', 'Find a territory or year', () => expand(Boolean(drawer.hidden)));
  const outlines = button('Outlines', 'Outlines on the map', actions.toggle);
  top.append(back, output, forward);
  if (inline) {
    const heading = make('h2', '', 'Borders');
    heading.className = 'map-heading';
    outlines.setAttribute('aria-controls', 'border-ink');
    heading.append(outlines);
    panel.append(heading);
  } else top.append(search, button('×', 'Hide borders', actions.toggle));
  const dates = make('div', 'border-ends');
  const first = button('3400 BC', 'Visit the first recorded cities in Sumer, 3400 BC', () =>
    actions.visit('sumerian-city-states', firstYear),
  );
  const newest = button('2024', 'Show the last map, 2024', () => actions.seek(lastYear));
  dates.append(first, newest);
  const status = make('div', 'border-status');
  const source = make('a', '', 'Cliopatria');
  source.href = 'https://github.com/Seshat-Global-History-Databank/cliopatria/tree/v0.2.2';
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  const note = make('span', 'border-note');
  const retry = button('Retry', 'Retry borders', () => retryAction?.());
  let retryAction: (() => void) | undefined;
  retry.hidden = true;
  status.append(source, note, retry);
  const selected = make('div', 'border-selection');
  selected.hidden = true;
  const drawer = make('div', 'border-drawer');
  drawer.hidden = !inline;
  search.setAttribute('aria-controls', drawer.id);
  search.setAttribute('aria-expanded', 'false');
  const input = make('input', 'border-query');
  input.type = 'search';
  input.placeholder = inline ? 'Find a territory or year' : 'Roman, Egypt, 3000 BC…';
  input.autocomplete = 'off';
  input.maxLength = 80;
  input.setAttribute('aria-label', 'Territory or year');
  const results = make('div', 'border-results');
  const guide = make(
    'small',
    '',
    'Reconstructed outlines. Blank areas can reflect missing records. Choose a territory to read its sources.',
  );
  drawer.append(input, results);
  if (inline) {
    const key = make('div', 'border-key');
    key.append(top, yearRuler(slider, dates), status, selected);
    guide.id = 'border-guide';
    panel.append(key, drawer, guide);
  } else {
    drawer.append(guide);
    panel.append(top, slider, dates, status, selected, drawer);
  }
  const available = polities.filter((p) => !p.whole);
  const byId = new Map(available.map((p) => [p.id, p]));
  function expand(open: boolean) {
    if (inline) return;
    drawer.hidden = !open;
    search.setAttribute('aria-expanded', String(open));
    if (open) {
      input.value = '';
      list();
      input.focus();
    } else search.focus({ preventScroll: true });
  }
  function choice(name: string, when: string, run: () => void) {
    const control = button(name, `${name} ${when}`, () => {
      expand(false);
      run();
      if (inline) {
        slider.focus({ preventScroll: true });
        slider.scrollIntoView({ block: 'nearest' });
      }
    });
    control.append(make('small', '', when));
    results.append(control);
  }
  function list() {
    results.replaceChildren();
    const words = input.value.trim().toLowerCase();
    const query = words === 'rome' ? 'roman' : words;
    const date = yearFrom(query);
    if (date !== undefined) choice('Go to year', yearName(date), () => actions.seek(date));
    if (!query) {
      choice('First civilisations', '3000 BC', actions.firstCivilisations);
      for (const [id, year] of highlights) {
        const p = byId.get(id);
        if (p) choice(p.name, yearName(year), () => actions.visit(id, year));
      }
    } else {
      const match = available.filter((p) =>
        `${p.name} ${p.id.replaceAll('-', ' ')}`.toLowerCase().includes(query),
      );
      match.sort(
        (a, b) =>
          Number(b.name.toLowerCase().startsWith(query)) - Number(a.name.toLowerCase().startsWith(query)),
      );
      for (const p of match.slice(0, 40))
        choice(p.name, `${yearName(p.from)} – ${yearName(Math.min(p.to - 1, lastYear))}`, () =>
          actions.visit(p.id),
        );
      if (match.length > 40) results.append(make('small', '', 'More matches. Type a longer name.'));
    }
    if (!results.childElementCount)
      results.append(make('small', '', 'Try another name or a year from 3400 BC to 2024.'));
    results.scrollTop = 0;
  }
  if (inline) list();
  input.oninput = list;
  input.onkeydown = (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      results.querySelector('button')?.click();
    }
  };
  panel.onkeydown = (event) => {
    if (!inline && event.key === 'Escape' && !drawer.hidden) {
      event.preventDefault();
      event.stopPropagation();
      expand(false);
    }
  };
  slider.oninput = () => actions.seek(slider.valueAsNumber);
  let last: number | undefined;
  let current: Polity | undefined;
  return {
    panel,
    show(open: boolean) {
      panel.hidden = !inline && !open;
      if (inline) {
        outlines.setAttribute('aria-pressed', String(open));
        panel.dataset.outlines = String(open);
      } else if (!open && !drawer.hidden) expand(false);
    },
    date(year: number) {
      if (last === year && slider.valueAsNumber === Math.max(firstYear, year)) return;
      last = year;
      const label = year < firstYear ? 'Before 3400 BC' : yearName(year);
      write(output, label);
      slider.value = String(year);
      slider.setAttribute('aria-valuetext', label);
      ({ previous, next } = adjacent(year));
      back.disabled = previous === undefined;
      forward.disabled = next === undefined;
    },
    note(message: string, again?: () => void) {
      write(note, message);
      retryAction = again;
      retry.hidden = !again;
    },
    selection(p?: Polity) {
      if (current === p) return;
      current = p;
      selected.replaceChildren();
      selected.hidden = !p;
      if (p) {
        const read = button(p.name, `Read about ${p.name}`, () => actions.read(`border/${p.id}`));
        read.append(make('small', '', 'Read in Pages ↗'));
        selected.append(
          read,
          button('×', 'Clear territory', () => actions.select()),
        );
      }
    },
  };
}

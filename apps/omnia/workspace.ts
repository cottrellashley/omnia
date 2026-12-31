import { THEMES } from '../../contract/theme.ts';
import type { Shown } from '../../engine/act/notices.ts';
import { activities, matchesActivity } from './activities.ts';
import { byId, write } from './by-id.ts';
import { covers } from './covers.ts';
import type { Look } from './look.ts';
import { THEMES_IN_WORDS, withoutArticle } from './words.ts';

export type TextSize = 'compact' | 'standard' | 'large';

export function textSize(value: string | null): TextSize {
  return value === 'large' || value === 'standard' ? value : 'compact';
}

export function chooseType() {
  const key = 'omnia.tile.text';
  const buttons = byId('type-size').querySelectorAll<HTMLButtonElement>('button');
  function apply(choice: TextSize) {
    byId('pages').dataset.text = choice;
    byId('home-open').dataset.text = choice;
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.size === choice));
  }
  try {
    apply(textSize(localStorage.getItem(key)));
  } catch {
    apply('compact');
  }
  for (const b of buttons)
    b.onclick = () => {
      const size = textSize(b.dataset.size ?? null);
      apply(size);
      try {
        localStorage.setItem(key, size);
      } catch {
        // This tab can still keep the choice.
      }
    };
}

export function activityShelf(
  open: (id: (typeof activities)[number]['id']) => void,
  isOpen: (id: string) => boolean,
) {
  const shelf = byId('activities');
  const paint = covers(() => {
    for (const { draw } of cards) draw();
  });
  const cards = activities.map((item) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.dataset.activity = item.id;
    const image = document.createElement('canvas');
    image.setAttribute('aria-hidden', 'true');
    const kind = document.createElement('small');
    const name = document.createElement('strong');
    name.textContent = item.title;
    card.append(image, kind, name);
    card.onclick = () => open(item.id);
    shelf.append(card);
    return { item, card, kind, draw: () => paint(image, item.cover, item.title, 1) };
  });
  let ready = false;
  return (query: string) => {
    for (const { card, item, kind, draw } of cards) {
      if (!ready) draw();
      write(kind, isOpen(item.id) ? 'Continue' : item.kind);
      card.hidden = !matchesActivity(item, query);
    }
    ready = true;
    shelf.hidden = cards.every(({ card }) => card.hidden);
    return !shelf.hidden;
  };
}

/** Use the same miniature landscape for each palette. These are swatches, independent of the camera. */
function landscape() {
  return `<svg viewBox="0 0 144 88" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <path fill="var(--sky)" d="M0 0h144v88H0z"/>
    <circle fill="var(--sun)" cx="99" cy="24" r="13"/>
    <path fill="var(--far)" d="M0 43 24 26 39 38 56 22 74 43 82 37 95 44 122 24 144 40V88H0Z"/>
    <path fill="var(--rock)" d="m0 22 15 8 19-17 6 3 5-5 38 37 12-5 13 4 36-18v59H0Z"/>
    <path fill="var(--light)" d="m45 11-5 6-6-4 1 8-12 8 15-5 9 8-2-8 14 9 2-3 14 10z"/>
    <path fill="var(--forest)" d="M0 30 28 44 58 50 75 49 108 56 144 43V88H0Z"/>
    <path fill="var(--lake)" d="m0 56 115-1-24 5 33 3-73 25H0Z"/>
    <path opacity=".45" fill="var(--light)" d="m17 62 57-3-22 3 30 2H32l9 2-34 1 24-3Z"/>
    <path fill="var(--near)" d="M0 54 34 66l-16 4 44 12 82-28v34H0z"/>
    <g fill="var(--near)"><path d="m111 68 7-23 6 23zM121 66l10-35 9 33zm-25 5 6-20 5 20zM0 66 6 38l8 28z"/></g>
  </svg>`;
}

export function earthMap(surface: string | undefined, width: number) {
  return surface === 'block:cosmos/earth' && width >= 12_000 && width <= 30_000_000;
}

/** Keep each overlay's existing controller as the only owner of its switch and loading state. */
export type LoadLayer = (id: 'borders' | 'history') => Promise<void>;

function layer(id: 'borders' | 'history', label: string, target: string, load: LoadLayer) {
  const source = byId<HTMLButtonElement>(id);
  const row = document.createElement('div');
  const visit = document.createElement('button');
  visit.type = 'button';
  visit.textContent = label;
  visit.dataset.layer = id;
  visit.setAttribute('aria-label', 'Open ' + label);
  visit.setAttribute('aria-controls', id + '-page');
  visit.onclick = () => source.click();
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'layer-switch';
  toggle.setAttribute('aria-label', label);
  const control = () => document.querySelector<HTMLButtonElement>(`#${id}-page [aria-controls="${target}"]`);
  const note = document.createElement('small');
  note.role = 'status';
  let failed = false;
  toggle.onclick = async () => {
    const button = control();
    if (button) {
      button.click();
      return;
    }
    // First use loads the existing map control without taking the visitor away from Views.
    toggle.disabled = true;
    visit.disabled = true;
    write(note, 'Loading…');
    await load(id);
    const ready = control();
    failed = !ready;
    toggle.disabled = false;
    visit.disabled = false;
    write(note, failed ? 'Unavailable. Try again.' : '');
    if (ready && ready.getAttribute('aria-pressed') !== 'true') ready.click();
  };
  row.append(visit, toggle, note);
  byId('layer-choices').append(row);
  return (inRange: boolean) => {
    const owner = control();
    const on = owner?.getAttribute('aria-pressed') === 'true';
    row.hidden = source.hidden || !(inRange || on);
    if (!toggle.disabled && (!failed || owner)) {
      const status = id === 'borders' ? '#border-note' : '#history-list > small';
      const coverage = inRange ? document.querySelector(status)?.textContent : 'Outside map scale';
      write(note, on ? (coverage ?? '') : '');
    }
    toggle.setAttribute('aria-pressed', String(on));
    return !row.hidden;
  };
}

export function viewShelf(load: LoadLayer) {
  const themes = byId<HTMLSelectElement>('themes');
  const choices = THEMES.map((theme, index) => {
    const choice = document.createElement('button');
    choice.type = 'button';
    choice.dataset.swatch = theme;
    choice.innerHTML = landscape();
    choice.append(THEMES_IN_WORDS[theme]);
    choice.onclick = () => {
      themes.selectedIndex = index;
      themes.dispatchEvent(new Event('change'));
    };
    byId('style-choices').append(choice);
    return choice;
  });
  function styles() {
    for (const [index, button] of choices.entries())
      button.setAttribute('aria-pressed', String(themes.selectedIndex === index));
  }
  themes.addEventListener('change', styles);
  const borders = layer('borders', 'Borders', 'border-ink', load);
  const history = layer('history', 'Historical places', 'historical-places', load);
  let inRange = false;
  function sync() {
    const territories = borders(inRange);
    const places = history(inRange);
    byId('view-layers').hidden = !territories && !places;
    styles();
  }
  // The map pages can finish loading while the world is still.
  const observer = new MutationObserver(sync);
  for (const id of ['borders-page', 'history-page'])
    observer.observe(byId(id), { subtree: true, childList: true, attributeFilter: ['aria-pressed'] });
  return {
    sync,
    shown(notice: Shown, look: Look) {
      const available = earthMap(notice.surface?.thing, notice.view.width);
      if (inRange !== available) {
        inRange = available;
        sync();
      }
      write(byId('view-subject'), withoutArticle(look.view.name));
    },
  };
}

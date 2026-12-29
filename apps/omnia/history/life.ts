/// <reference types="vite/client" />
import type { Checked } from '../../../contract/checked.ts';
import type { Feature, Geography } from '../../../contract/geography.ts';
import type { Pair } from '../../../contract/places.ts';
import type { Calendar } from '../../../contract/time/calendar.ts';
import { geographyLimits, readGeography } from '../../../engine/act/dated.ts';
import './life.css';

interface Memory {
  title: string;
  date: string;
  at: Pair;
  note: string;
}

const emptyNote = 'Personal memory.';

/** Each memory stands on its own. Only an explicit request adds a path between dates. */
function assemble(title: string, memories: readonly Memory[], connect: boolean): Checked<Geography> {
  if (!title.trim()) return { fault: 'Give this life a title.' };
  const missing = memories.findIndex((memory) => !memory.title.trim());
  if (missing !== -1) return { fault: `Give memory ${missing + 1} a title.` };
  const features: Feature[] = memories.map((memory, i) => ({
    kind: 'point',
    id: `memory-${i + 1}`,
    title: memory.title.trim(),
    text: memory.note.trim() || emptyNote,
    from: memory.date,
    at: memory.at,
  }));
  const estimate = 'The path assumes steady travel between the places you marked, in date order.';
  if (connect) {
    const stops = memories.map(({ date, at }) => ({ date, at })).sort((a, b) => a.date.localeCompare(b.date));
    if (stops.length < 2 || stops.some(({ date }, i) => date === stops[i - 1]?.date))
      return {
        fault:
          'A path needs at least two memories, each on a different date. Change the dates or turn off the path.',
      };
    features.push({ kind: 'track', id: 'path', title: 'Approximate path', text: estimate, stops });
  }
  return {
    value: {
      version: 1,
      id: 'life',
      title: title.trim(),
      description: connect ? estimate : 'Each dot marks a memory from its date onwards.',
      features,
    },
  };
}

export function buildLife(
  calendar: Calendar,
  title: string,
  memories: readonly Memory[],
  connect: boolean,
): Checked<Geography> {
  const draft = assemble(title, memories, connect);
  if (!draft.value) return draft;
  const result = readGeography(draft.value, calendar);
  return result.value ? { value: result.value.module } : { fault: result.fault };
}

function memoriesOf(module: Geography): Memory[] {
  return module.features.flatMap((f) =>
    f.kind === 'point'
      ? [{ title: f.title, date: f.from, at: f.at, note: f.text === emptyNote ? '' : f.text }]
      : [],
  );
}

// Compare every field and preserve array order. Object keys may move when the file is read.
function sameData(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  return (
    Object.keys(a).length === Object.keys(b).length &&
    Object.entries(a).every(([key, value]) => Object.hasOwn(b, key) && sameData(value, Reflect.get(b, key)))
  );
}

/** Only offer the form on checked modules it can reproduce without losing anyone’s edits. */
export function editableLife(module: Geography): boolean {
  if (module.id !== 'life' || /[\r\n]/.test(module.title)) return false;
  const memories = memoriesOf(module);
  // A single-line field drops line breaks. HTML date fields start at year 1.
  if (!memories.length || memories.some((m) => m.date.startsWith('0000') || /[\r\n]/.test(m.title + m.note)))
    return false;
  const draft = assemble(module.title, memories, module.features.at(-1)?.kind === 'track');
  return sameData(module, draft.value);
}

export function lifeEditor(
  calendar: Calendar,
  here: () => { at: Pair; date: string } | undefined,
  apply: (module: Geography) => void,
  cancel: () => void,
  lastDate?: string,
  initial?: Geography,
): HTMLElement {
  const form = document.createElement('form');
  form.id = 'life-editor';
  form.autocomplete = 'off';
  form.setAttribute('aria-labelledby', 'life-heading');
  form.innerHTML = `
    <h2 id="life-heading">Map a life</h2>
    <p>Stays in this tab. View links include the place and date.</p>
    <p>Enter coordinates or centre the globe and reopen History. Download a copy to keep your memories.</p>
    <label>Life title<input id="life-title" maxlength="${geographyLimits.title}" required placeholder="My life"></label>
    <small class="latest"></small>
    <div class="memories"></div>
    <button type="button" class="add"><span aria-hidden="true">+</span>Add memory</button>
    <label class="connect"><input id="life-connect" type="checkbox">
      <span>Draw an approximate path<small>Assume steady travel between dates.</small></span>
    </label>
    <p role="alert" tabindex="-1"></p>
    <div class="actions"><button type="button">Cancel</button><button type="submit">Show on globe</button></div>`;
  const title = form.querySelector('#life-title') as HTMLInputElement;
  const latest = form.querySelector('.latest') as HTMLElement;
  if (lastDate) latest.textContent = `Choose dates up to ${lastDate}.`;
  else latest.remove();
  const list = form.querySelector('.memories') as HTMLElement;
  const add = form.querySelector('.add') as HTMLButtonElement;
  const connect = form.querySelector('#life-connect') as HTMLInputElement;
  const alert = form.querySelector('[role=alert]') as HTMLElement;
  const back = form.querySelector('.actions button') as HTMLButtonElement;
  back.onclick = cancel;

  function warn(message: string) {
    alert.textContent = message;
    alert.focus();
  }
  function clear() {
    alert.textContent = '';
  }
  form.oninput = clear;

  function update() {
    clear();
    const count = list.childElementCount;
    list.querySelectorAll('legend').forEach((legend, i) => {
      legend.textContent = `Memory ${i + 1}`;
    });
    list.querySelectorAll('button.remove').forEach((button, i) => {
      button.toggleAttribute('hidden', count === 1);
      button.setAttribute('aria-label', `Remove memory ${i + 1}`);
    });
    connect.parentElement?.toggleAttribute('hidden', count === 1);
    if (count === 1) connect.checked = false;
    connect.disabled = count >= geographyLimits.features;
    add.disabled = count >= geographyLimits.features - Number(connect.checked);
  }

  function field(row: HTMLFieldSetElement, name: string) {
    return row.querySelector(`[name=${name}]`) as HTMLInputElement;
  }

  function appendMemory(memory?: Memory) {
    const row = document.createElement('fieldset');
    row.innerHTML = `
      <legend></legend><button type="button" class="remove">Remove</button>
      <label>Memory title<input name="title" maxlength="${geographyLimits.title}" required placeholder="Our first home"></label>
      <div class="pair">
        <label>Date<input name="date" type="date" required></label>
        <button type="button" class="here">Use current place and date</button>
        <label>Longitude<input name="lon" type="number" min="-180" max="180" step="any" required placeholder="−180 to 180"></label>
        <label>Latitude<input name="lat" type="number" min="-90" max="90" step="any" required placeholder="−90 to 90"></label>
      </div>
      <small>Use negative numbers for west and south.</small>
      <label>Note (optional)<input name="note" maxlength="${geographyLimits.text}"></label>`;
    const date = field(row, 'date');
    date.max = lastDate ?? '9999-12-31';
    function locate(view: { date: string; at: Pair }) {
      date.value = view.date;
      field(row, 'lon').valueAsNumber = view.at[0];
      field(row, 'lat').valueAsNumber = view.at[1];
    }
    if (memory) {
      field(row, 'title').value = memory.title;
      field(row, 'note').value = memory.note;
      locate(memory);
    }
    const current = row.querySelector('.here') as HTMLButtonElement;
    current.onclick = () => {
      const view = here();
      if (!view || !/^\d{4}-\d{2}-\d{2}$/.test(view.date) || view.date.startsWith('0000'))
        return warn(
          'Centre a place on Earth and choose a date from year 1 onwards, or enter the date and coordinates here.',
        );
      clear();
      locate(view);
      date.focus();
    };
    const remove = row.querySelector('.remove') as HTMLButtonElement;
    remove.onclick = () => {
      const neighbour = row.nextElementSibling ?? row.previousElementSibling;
      row.remove();
      update();
      neighbour?.querySelector('input')?.focus();
    };
    list.append(row);
    return row;
  }
  if (initial) {
    title.value = initial.title;
    connect.checked = initial.features.at(-1)?.kind === 'track';
    for (const memory of memoriesOf(initial)) appendMemory(memory);
  } else appendMemory();
  update();
  add.onclick = () => {
    const row = appendMemory();
    update();
    field(row, 'title').focus();
  };
  connect.onchange = update;
  form.onsubmit = (event) => {
    event.preventDefault();
    const memories = Array.from(list.querySelectorAll('fieldset'), (row): Memory => {
      return {
        title: field(row, 'title').value,
        date: field(row, 'date').value,
        at: [field(row, 'lon').valueAsNumber, field(row, 'lat').valueAsNumber],
        note: field(row, 'note').value,
      };
    });
    const result = buildLife(calendar, title.value, memories, connect.checked);
    if (result.value) apply(result.value);
    else warn(result.fault);
  };
  return form;
}

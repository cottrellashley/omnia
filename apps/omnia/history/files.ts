import type { Pair } from '../../../contract/places.ts';
import type { Calendar } from '../../../contract/time/calendar.ts';
import type { ExactDate } from '../../../contract/time/dates.ts';
import { readGeography } from '../../../engine/act/dated.ts';
import { type Atlas, makeAtlas, personal, replacePersonal, revolution } from './collections.ts';
import { download } from './download.ts';
import { editableLife, lifeEditor } from './life.ts';

function command(label: string, run: () => void) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.onclick = run;
  return b;
}

export function fileTools(
  menu: HTMLElement,
  atlas: Atlas,
  calendar: Calendar,
  present: ExactDate | undefined,
  here: () => { at: Pair; date: string } | undefined,
  change: (next: Atlas | undefined, visitFirst: boolean) => void,
  forget: () => void,
) {
  const tools = document.createElement('div');
  tools.className = 'history-files';
  const file = document.createElement('input');
  file.type = 'file';
  file.accept = '.json,application/json';
  file.hidden = true;
  file.setAttribute('aria-label', 'Open a geography module');
  const message = document.createElement('small');
  message.setAttribute('role', 'alert');
  const last = present ? calendar.inWords(present).slice(0, 10) : undefined;
  const display = (input: unknown, visitFirst: boolean) => {
    const result = readGeography(input, calendar);
    if (!result.value) {
      message.textContent = result.fault;
      return;
    }
    const next = makeAtlas(result.value.module, calendar, result.value);
    const future = next.stops.find((s) => present && s.day > present.day);
    if (future) {
      message.textContent = `${future.date} is beyond this world. Give a date through ${last}.`;
      return;
    }
    replacePersonal(next.module);
    forget();
    change(next, visitFirst);
  };
  let attempt = 0;
  file.onchange = async () => {
    const chosen = file.files?.[0];
    file.value = '';
    if (!chosen) return;
    const ticket = ++attempt;
    message.textContent = '';
    if (chosen.size > 16 * 1024 * 1024) {
      message.textContent = 'Choose a JSON file no larger than 16 MiB.';
      return;
    }
    try {
      const text = await chosen.text();
      if (ticket !== attempt || !tools.isConnected || menu.hidden) return;
      display(JSON.parse(text), false);
    } catch {
      message.textContent = 'Could not read this file. Check that it is valid Omnia JSON.';
    }
  };
  const local = personal && atlas.module === personal;
  function edit() {
    const form = lifeEditor(
      calendar,
      here,
      (module) => display(module, true),
      () => change(undefined, false),
      last,
      local ? personal : undefined,
    );
    menu.replaceChildren(form);
    (menu.closest('#history-page') ?? menu).scrollTop = 0;
    form.querySelector('input')?.focus();
  }
  if (!personal)
    tools.append(
      command('Map a life', edit),
      command('Open file', () => file.click()),
      file,
    );
  if (local && personal) {
    if (editableLife(personal)) tools.append(command('Edit life', edit));
    tools.append(
      command('Remove', () => {
        replacePersonal();
        forget();
        change(makeAtlas(revolution, calendar), false);
      }),
    );
  }
  if (atlas.module !== revolution) tools.append(command('Download', () => download(atlas.module)));
  const hint = document.createElement('small');
  hint.textContent = local
    ? 'Only in this tab. Download to keep it. View links include the place and date.'
    : personal
      ? 'To open another file, remove the local collection first.'
      : 'Open a local JSON file or create one here.';
  tools.append(hint, message);
  return tools;
}

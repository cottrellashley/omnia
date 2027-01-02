// Original, small subject index for running the shared learning components on their own.
import '../domains.ts';
import '../ground.ts';
import '../sky.ts';
import '../biosphere.ts';
import '../culture.ts';
import '../atlas.ts';
import '../field.ts';
import '../era.ts';
import '../turn.ts';
import '../energy.ts';
import '../transit.ts';
import '../chart.ts';
import '../locator.ts';
import '../reader.ts';
import '../domains.css';
import '../reader.css';
import '../chart.css';
import '../turn.css';
import '../energy.css';
import '../transit.css';
import '../field.css';
import '../era.css';
import '../locator.css';
import './sample.css';

function get<T extends HTMLElement = HTMLElement>(selector: string) {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(selector);
  return el;
}
const main = get('main');
const esc = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const regions: Record<string, [string, string, number]> = {
  reason: ['logic', 'Reasoning', 1],
  geometry: ['mathematics', 'Geometry', 1],
  waves: ['physics', 'Waves', 9],
  algorithms: ['computing', 'Algorithms', 1],
  physchem: ['chemistry', 'Physical chemistry', 8],
  evolution: ['life', 'Evolution', 5],
  climate: ['earth', 'Climate', 6],
  perception: ['psychology', 'Perception', 2],
  grammar: ['language', 'Grammar', 2],
  micro: ['economics', 'Microeconomics', 1],
  politics: ['society', 'Politics', 1],
  archaeology: ['history', 'Archaeology', 2],
  polphil: ['philosophy', 'Political philosophy', 1],
  painting: ['arts', 'Painting', 2],
};
const examples: [string, string, string][] = [
  ['today', 'Today', 'Now'],
  ['cities', 'Early cities', '6,000 years'],
  ['people', 'Homo sapiens', '300,000 years'],
  ['dinosaurs', 'Dinosaurs', '230 million years'],
  ['animals', 'Animals', '600 million years'],
  ['cells', 'Early life', '3.5 billion years'],
  ['earth', 'Earth forms', '4.54 billion years'],
  ['stars', 'Early stars', '13.5 billion years'],
  ['atoms', 'Neutral atoms', '13.8 billion years'],
  ['bang', 'Big Bang', '13.8 billion years'],
];
type Book = Parameters<typeof window.omniaReader>[0];
const diagram: Book['diagram'] = {
  things: {},
  points: {},
  fields: {},
  sheets: examples.map(([id, what, when]) => ({ id, what, when, say: '' })),
};
const fields = window.omniaCore.map((item) => {
  const region = regions[item.subject];
  if (!region) throw new Error(item.subject);
  const [key, name, since] = region;
  diagram.fields[key] = { name: key === 'logic' ? 'Logic' : item.field, hero: item.id, say: item.question };
  diagram.things[item.id] = { field: key, on: [since] };
  const plates = [{ id: item.subject, name, in: key, needs: {} }];
  if (key === 'physics')
    plates.push(
      { id: 'mechanics', name: 'Mechanics', in: key, needs: {} },
      { id: 'statmech', name: 'Thermal physics', in: key, needs: {} },
    );
  return { name: item.field, plates };
});
const byId = new Map(fields.flatMap((f) => f.plates.map((p) => [p.id, p] as const)));
const memory = new Map<string, string>();
function load(key: string) {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return memory.get(key) ?? '';
  }
}
function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    memory.set(key, value);
  }
}
function notes(id: string) {
  const label = document.createElement('label');
  label.textContent = 'My notes · saved in this browser';
  const input = document.createElement('textarea');
  input.rows = 4;
  input.id = `note-${id}`;
  const key = `omnia.sample.note.${id}`;
  input.value = load(key);
  input.oninput = () => save(key, input.value);
  label.append(input);
  return label;
}
const dialog = get<HTMLDialogElement>('#search');
const query = get<HTMLInputElement>('#q');
function results() {
  const words = query.value.toLowerCase().trim().split(/\s+/);
  const links = reader
    .index((s) => s.toLowerCase())
    .filter((x) => words.every((w) => x.a.includes(w) || x.b.includes(w)));
  if (/brak|bicycl|bike/.test(query.value.toLowerCase())) {
    const bicycle = links.findIndex((x) => x.href === '#kinetic-energy--brakes');
    if (bicycle > 0) links.unshift(...links.splice(bicycle, 1));
  }
  get('#results').innerHTML =
    links.map((x) => `<a href="${x.href}">${esc(x.title)} · ${esc(x.sub)}</a>`).join('') ||
    'No matches. Try a field name.';
}
const find = {
  get isOpen() {
    return dialog.open;
  },
  open() {
    query.value = '';
    results();
    dialog.showModal();
    query.focus();
    reader.searching(true);
  },
  close() {
    dialog.close();
  },
};
query.oninput = results;
dialog.onclose = () => reader.searching(false);
get('#find-open').onclick = find.open;
get('#results').onclick = () => find.close();
query.onkeydown = (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    dialog.querySelector('a')?.click();
  }
};
const go = (id: string) => {
  location.hash = id;
};
function navOn(id: string) {
  for (const a of document.querySelectorAll<HTMLElement>('[data-nav]')) {
    if (a.dataset.nav === id) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
}
const reader = window.omniaReader({
  storageKey: 'omnia.sample.path.v1',
  main,
  fields,
  diagram,
  byId,
  esc,
  go,
  notes,
  find,
  navOn,
  nodes: new Map(),
  maps: [],
  routes: [],
  store: {
    state: (id) => load(`omnia.sample.state.${id}`),
    last: () => null,
    setStatus: (id, value) => save(`omnia.sample.state.${id}`, value ?? ''),
  },
});
let release: (() => void) | undefined;
function render() {
  const [view = '', sub] = location.hash.slice(1).split('--');
  if (!['plates', 'map'].includes(view) && !reader.handles(view)) {
    location.replace('#map');
    return;
  }
  if (
    sub &&
    !(view === 'plates'
      ? byId.has(sub)
      : view === 'map'
        ? Object.hasOwn(diagram.fields, sub)
        : view === 'kinetic-energy' && sub === 'brakes')
  ) {
    location.replace(`#${view}`);
    return;
  }
  reader.unplace();
  release?.();
  release = undefined;
  main.replaceChildren();
  reader.arrive(view, sub);
  navOn(view);
  if (view === 'map') release = reader.atlas(sub);
  else if (view === 'plates') {
    const subject = byId.get(sub ?? '');
    const lessons = reader.starters.filter((x) => x.subject === sub);
    main.innerHTML = `<article class="lr-book"><div class="lr-kicker">Local study edition</div><h1>${subject?.name ?? 'Subjects'}</h1>${subject ? `<p><a href="#map--${subject.in}">Back to the field</a></p><h2>Try a question</h2>${lessons.map((l) => `<p><a href="#${l.id}">${esc(l.question)}</a></p>`).join('')}` : Array.from(byId.values(), (p) => `<p><a href="#plates--${p.id}">${p.name}</a></p>`).join('')}</article>`;
  } else reader.draw(view);
  reader.enhance(view);
  reader.locate(view, sub);
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
}
window.addEventListener('hashchange', render);
document.addEventListener('keydown', (e) => {
  if (
    e.defaultPrevented ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    e.target instanceof HTMLInputElement ||
    e.target instanceof HTMLTextAreaElement ||
    document.querySelector('dialog[open]')
  )
    return;
  if (e.key === 'm')
    Array.from(document.querySelectorAll<HTMLButtonElement>('.om-open,.om-dock'))
      .find((b) => b.offsetWidth)
      ?.click();
  else if (e.key === '/') find.open();
  else if (!reader.step(e.key, location.hash.slice(1).split('--')[0] ?? '')) return;
  e.preventDefault();
});
if (!location.hash) history.replaceState(null, '', '#map');
render();
reader.ready();

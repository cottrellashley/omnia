// One reader for the standalone book and the retained Omnia page.
// The world supplies observations. Only a reader action changes the current lesson.
type PickedView = ReturnType<typeof import('../learning.ts').learningContext>;
type PanelMessage =
  | PickedView
  | { type: 'omnia:visibility'; version: 1; textSize: string; visible: boolean }
  | { type: 'omnia:back' | 'omnia:find'; version: 1 };

interface FirstIdea {
  id: string;
  field: string;
  subject: string;
  title: string;
  question: string;
  keywords: string;
  related: string[];
}
type Starter = FirstIdea & { key: string };
interface BookNode {
  title: string;
  short: string;
  needs: string[];
  question?: string;
  plate: { name: string; subject: { in: string } };
}
// The supplied book prepares these indexes before it mounts the reader.
interface Book {
  main: HTMLElement;
  nodes: Map<string, BookNode>;
  fields: { name: string; plates: { in: string }[] }[];
  diagram: { fields: Record<string, { hero: string; name: string; say: string }> };
  maps: { id: string; name: string; ids: string[]; drawn: boolean }[];
  store: {
    state(id: string): string;
    last(): string | null;
    setStatus(id: string, value: 'got' | null): void;
  };
  routes: { id: string; name: string; nodes: string[]; order?: boolean; blurb: string }[];
  esc(value: string): string;
  go(id: string): void;
  notes(id: string): HTMLElement;
  find: { isOpen: boolean; open(): void; close(): void };
  navOn(view: string): void;
  byId: Map<string, { name: string }>;
}

declare global {
  interface Window {
    omniaCore: FirstIdea[];
    renderCore(host: HTMLElement, id: string): void;
    omniaReader: typeof makeOmniaReader;
    omniaPaused?: boolean;
  }
}

const makeOmniaReader = function createReader({
  main,
  nodes,
  fields,
  diagram,
  maps,
  store,
  routes,
  esc,
  go,
  notes,
  find,
  navOn,
  byId,
}: Book) {
  function must<T>(value: T | null | undefined, part: string): T {
    if (value === undefined || value === null) throw new Error(`Missing reader component: ${part}`);
    return value;
  }
  const element = (parent: ParentNode, selector: string) =>
    must(parent.querySelector<HTMLElement>(selector), selector);
  const core = window.omniaCore.map((item) => ({
    ...item,
    id: `first-${item.id}`,
    related: item.related.map((id) => `first-${id}`),
    key: must(fields.find((f) => f.name === item.field)?.plates[0], item.field).in,
  }));
  const byField = new Map(core.map((x) => [x.key, x]));
  const lessons = new Map<string, BookNode | Starter>(nodes);
  for (const item of core) lessons.set(item.id, item);
  const embedded = window.parent !== window;
  const send = (type: 'page' | 'ready' | 'activity', data: Record<string, string | boolean> = {}) => {
    if (embedded) window.parent.postMessage({ type: `omnia:${type}`, version: 1, ...data }, location.origin);
  };
  const local = 'omnia.learn.path.v1';
  const valid = (ids: unknown[]) =>
    [...new Set(ids)].filter((id): id is string => typeof id === 'string' && lessons.has(id));
  let path: string[] = [];
  let saved = true;
  let undo: string[] | undefined;
  let current = 'map',
    address = '';
  let context: PickedView | undefined;
  let resume: string | undefined;
  let announced: string | undefined;
  const back: string[] = [];
  type DrawPath = (route: { nodes: string[] } | null) => void;
  let drawPath: DrawPath | undefined;
  let choosing = false;
  let pageTitle = 'Context map';
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(local) ?? 'null');
    if (kept && typeof kept === 'object') {
      if ('path' in kept && Array.isArray(kept.path)) path = valid(kept.path);
      if ('resume' in kept && typeof kept.resume === 'string' && lessons.has(kept.resume))
        resume = kept.resume;
    }
  } catch {
    saved = false;
  }
  function save() {
    try {
      localStorage.setItem(local, JSON.stringify({ path, resume }));
      saved = true;
    } catch {
      saved = false;
    }
  }
  const title = (id: string) => lessons.get(id)?.title ?? '';
  const complete = (id: string) => store.state(id) === 'got';
  function first() {
    const recent = resume ?? store.last();
    const id = recent && lessons.has(recent) ? recent : 'first-winding';
    return { id, title: title(id), back: id === recent };
  }
  const btn = (action: string, label: string, extra = '') =>
    `<button type="button" data-learn="${action}" ${extra}>${esc(label)}</button>`;
  const link = (id: string, label = title(id)) => `<a href="#${esc(id)}">${esc(label)}</a>`;
  const add = (id: string) => `<button type="button" data-add="${esc(id)}"></button>`;
  const nameOf = (id: string) => {
    const lesson = must(lessons.get(id), id);
    return 'field' in lesson ? lesson.field : lesson.plate.name;
  };
  const count = () => {
    element(document, '#path-count').textContent = path.length ? ` · ${path.length}` : '';
  };
  function refresh() {
    count();
    const edit = main.querySelector<HTMLButtonElement>('[data-learn=choose]');
    if (edit) {
      edit.textContent = choosing ? 'Done choosing' : 'Choose steps';
      edit.setAttribute('aria-pressed', String(choosing));
      const steps = element(main, '#lr-picked');
      steps.hidden = !choosing;
      const onMap = path.filter((id) => main.querySelector(`.pl-page .node[data-id="${id}"]`));
      steps.innerHTML = onMap.length
        ? `${onMap.map((id) => link(id)).join(' → ')} · ${link('my-path', 'Review my path')}`
        : 'Choose a node to add it. Choose it again to remove it.';
      const sheet = element(main, '.pl-sheet');
      sheet.classList.toggle('lr-choosing', choosing);
      if (choosing) drawPath?.({ nodes: path });
    }
    for (const button of main.querySelectorAll<HTMLElement>('[data-add]')) {
      const id = button.dataset.add ?? '',
        chosen = path.includes(id);
      button.setAttribute('aria-pressed', String(chosen));
      button.textContent = chosen ? '✓ In my path' : '+ Add to path';
      button.title = chosen ? `Remove ${title(id)}` : `Add ${title(id)}`;
    }
    for (const el of main.querySelectorAll<HTMLElement>('[data-steps]')) {
      const at = path.indexOf(el.dataset.steps ?? '');
      el.innerHTML =
        at < 0
          ? ''
          : `${at > 0 ? link(must(path[at - 1], 'previous step'), '← Previous') : ''} ${link('my-path', `Step ${at + 1} of ${path.length}`)} ${at < path.length - 1 ? link(must(path[at + 1], 'next step'), 'Next →') : ''}`;
    }
    for (const node of main.querySelectorAll<HTMLElement>('.pl-page .node[data-id]')) {
      const step = path.indexOf(node.dataset.id ?? '');
      node.classList.toggle('learn-on-path', step >= 0);
      if (step >= 0) node.setAttribute('aria-description', `Step ${step + 1} of your path`);
      else node.removeAttribute('aria-description');
    }
  }
  function update(list: string[]) {
    undo = path;
    path = valid(list);
    save();
    if (current === 'my-path') pathPage();
    refresh();
  }
  // Preserve the requested order when possible. Insert dependencies before their
  // first use and visit a shared dependency just once, even across several goals.
  function withFoundations(ids: string[]) {
    const result: string[] = [],
      seen = new Set<string>();
    function visit(id: string) {
      if (seen.has(id)) return;
      seen.add(id);
      for (const p of nodes.get(id)?.needs ?? []) visit(p);
      result.push(id);
    }
    for (const id of ids) visit(id);
    return result;
  }
  const themes: [string, string[]][] = [
    [
      'What can change without breaking a loop?',
      ['first-winding', 'topological-spaces', 'invariants', 'homotopy', 'homology'],
    ],
    ['How does the Sun shape a day?', ['first-light', 'first-daylight', 'first-perspective']],
    [
      'Can a decision be fair?',
      ['first-counterexample', 'first-tradeoffs', 'first-majority', 'first-fairness'],
    ],
    ['How do we read the past?', ['first-layers', 'first-ancestry', 'first-grouping', 'first-phrases']],
  ];
  function pathPage() {
    const filled = withFoundations(path);
    const next = path.find((id) => !complete(id));
    const insert = filled.length - path.length;
    const outOfOrder = filled.some((id, i) => id !== path[i]);
    const goal = path.length
      ? `<p>${path.filter(complete).length} of ${path.length} marked understood. ${next ? link(next, `Continue with ${title(next)} →`) : 'You finished every step.'}</p>`
      : '<p>Choose a question below, or add any lesson as you read. You can follow a thread across fields.</p>';
    main.innerHTML = `<article class="lr-book"><div class="lr-kicker">Your notebook</div>
   <h1>My path</h1>${goal}
   <div class="lr-tools">${path.length ? btn('clear', 'Clear path') : ''} ${undo ? btn('undo', 'Undo') : ''}
   ${link('ideas', 'Browse first ideas')} ${link('plate-geometry', 'Geometry map')}</div>
   ${outOfOrder ? `<aside class="lr-hint">Some steps assume earlier ideas. ${btn('fill', insert ? `Add ${insert} missing ${insert === 1 ? 'foundation' : 'foundations'} in order` : 'Put foundations first')}</aside>` : ''}
   <ol class="lr-path">${path
     .map(
       (id, i) => `<li data-step="${id}">
   <div><small>${esc(nameOf(id))} ${complete(id) ? '· Understood' : ''}</small>${link(id)}</div>
   <div>${(
     [
       ['up', '↑', 'Move up', i === 0],
       ['down', '↓', 'Move down', i === path.length - 1],
       ['remove', '×', 'Remove', false],
     ] as const
   )
     .map(([a, b, label, off]) =>
       btn(a, b, `title="${label}" aria-label="${label} · ${esc(title(id))}" ${off ? 'disabled' : ''}`),
     )
     .join('')}</div></li>`,
     )
     .join('')}</ol>
   <p class="lr-fine" role="status">${saved ? 'Saved in this browser. Removing a step keeps its notes and progress.' : 'Storage is unavailable. This path lasts for this visit.'}</p>
   <h2>Follow a question</h2>
   ${themes.map(([label, ids], i) => `<div class="lr-topic"><h3>${esc(label)}</h3><p>${ids.map((id) => link(id)).join(' → ')}</p>${ids.every((id) => path.includes(id)) ? 'In your path' : btn(`theme-${i}`, '+ Add this sequence')}</div>`).join('')}
   <details><summary>Advanced routes from Theory Space</summary>${routes
     .filter((r) => !r.order)
     .map(
       (r) =>
         `<div class="lr-topic"><h3>${esc(r.name)}</h3><p>${esc(r.blurb)} · ${r.nodes.length} steps</p>${btn(`route-${r.id}`, '+ Add route')}</div>`,
     )
     .join('')}</details>
   </article>`;
  }
  function firstIdeas() {
    const groups: [string, string[]][] = [
      ['Reason & structure', ['mathematics', 'logic', 'computing', 'philosophy']],
      ['Matter & life', ['physics', 'chemistry', 'earth', 'life']],
      ['Mind & culture', ['psychology', 'language', 'arts']],
      ['People & time', ['history', 'economics', 'society']],
    ];
    main.innerHTML = `<article class="lr-index"><div class="lr-kicker">${link('map', 'Context map')} / ${core.length} fields</div>
   <h1>First ideas</h1>
   <p>Each question opens an experiment. Follow the connections, or ${link('plates', 'explore all subjects')}.</p>
   <div class="lr-groups">${groups
     .map(
       ([group, keys]) => `<section><h2>${group}</h2>
   ${keys
     .map((k) => {
       const x = must(byField.get(k), k);
       return `<div class="lr-entry"><small>${link(`map--${k}`, x.field)}${complete(x.id) ? ' ✓' : ''}</small>
     ${link(x.id, x.question)} <span>${x.key === 'mathematics' ? link('plate-geometry', 'Geometry & topology →') : x.key === 'physics' ? link('plates--fieldtheory', 'Field theory →') : ''}</span></div>`;
     })
     .join('')}</section>`,
     )
     .join('')}</div></article>`;
  }
  function actions(id: string) {
    return `<div class="lr-tools">${add(id)} <span data-steps="${id}"></span></div>`;
  }
  function firstLesson(item: Starter) {
    const { id, field, key, subject, question, related } = item;
    const math = id === 'first-winding';
    const follow = math
      ? `<div class="lr-deep">${link('plate-geometry', 'Explore Geometry & topology →')}<p>Start with ${link('topological-spaces')}, follow ${link('invariants')} to ${link('homotopy')}, or choose a node on the map.</p></div>`
      : '';
    const simulation =
      embedded && (key === 'physics' || key === 'earth')
        ? btn(
            key === 'physics' ? 'echo' : 'daylight',
            key === 'physics' ? 'Try a light echo ↗' : 'Try the midnight Sun ↗',
          )
        : '';
    main.innerHTML = `<article class="lr-book">
   <div class="lr-kicker">${link(`map--${key}`, field)} / ${link(`plates--${subject}`, must(byId.get(subject), subject).name)}</div>
   <h1>${esc(item.title)}</h1><p class="lr-question">${esc(question)}</p>
   ${actions(id)}
   <div id="first-demo"></div>
   <div class="lr-tools">${btn('understood', complete(id) ? '✓ Understood' : 'Mark understood', `aria-pressed="${complete(id)}"`)} ${simulation} <span data-steps="${id}"></span></div>
   ${follow}<h2>Where next?</h2>${related.map(door).join('')}
   <p class="lr-more">${link(`map--${key}`, `Map of ${field}`)} · ${link(`plates--${subject}`, 'Further reading')}</p>
   </article>`;
    window.renderCore(element(main, '#first-demo'), id.slice(6));
    element(main, 'article').append(notes(id));
  }
  function door(id: string) {
    const x = must(lessons.get(id), id);
    return `<a class="lr-door" href="#${id}"><small>${esc(nameOf(id))}</small><span>${esc(x.question ?? x.title)}</span><b>→</b></a>`;
  }
  function enhance(view: string) {
    if (lessons.has(view)) {
      resume = view;
      save();
      if (nodes.has(view)) main.querySelector('.l-idea')?.insertAdjacentHTML('afterend', actions(view));
    }
    const plate = maps.find((p) => `plate-${p.id}` === view);
    if (plate?.drawn) {
      const pick = main.querySelector('.pl-sheet > .routes-pick');
      if (pick) {
        const options = document.createElement('details');
        options.className = 'lr-preset';
        options.innerHTML = '<summary>Suggested routes</summary>';
        pick.replaceWith(options);
        options.append(pick);
      }
      const entry = plate.id === 'geometry' ? 'first-winding' : 'first-light';
      const firstNode = plate.ids.find((id) => !complete(id)) ?? must(plate.ids[0], plate.name);
      main
        .querySelector('.pl-head .page-head')
        ?.insertAdjacentHTML(
          'beforeend',
          `<div class="lr-tools">${link(entry, 'Try the first idea')} ${link(firstNode, 'Read next →')} ${btn('choose', 'Choose steps')} ${btn('whole', '+ Add map to path')}</div><div id="lr-picked" class="lr-fine" role="status" hidden></div>`,
        );
    }
    refresh();
  }
  // A puncture and two curves on the same sheet. Their difference is the
  // question the reader tests by moving the radius in the first experiment.
  function loops() {
    return `<a class="lr-illustration" href="#first-winding" aria-label="Experiment with the two loops">
     <svg viewBox="0 0 300 189" role="img" aria-label="One loop encircles a puncture. The other misses it.">
       <defs>
         <pattern id="mesh" width="12" height="12" patternUnits="userSpaceOnUse">
           <path d="M0 12V0H12" fill="none" stroke="var(--sx-math-line)" stroke-width=".6" opacity=".52"/>
         </pattern>
       </defs>
       <g transform="translate(150 92) rotate(-10) skewX(-12) scale(1 .81)">
        <rect x="-132" y="-82" width="264" height="164" fill="var(--th-maths-flat)" stroke="var(--sx-math-line)" stroke-width="1.15"/>
        <rect x="-132" y="-82" width="264" height="164" fill="url(#mesh)"/>
        <circle cx="-61" cy="0" r="52" fill="none" class="lr-ring" stroke="var(--accent)" stroke-width="2.5"/>
        <path d="M-70 -53l14 -6v12Z" fill="var(--accent)"/>
        <circle cx="64" cy="-8" r="34" fill="none" class="lr-ring" stroke="var(--flow)" stroke-width="2.5"/>
        <path d="M55 -42l13 -6v12Z" fill="var(--flow)"/>
        <circle cx="-58" cy="5" r="5.5" fill="var(--paper)" stroke="var(--ink)" stroke-width="2"/>
        <path d="M-53 11L-6 68" stroke="var(--ink)" stroke-width="1" fill="none"/>
        <text x="-2" y="68" font-size="17" fill="var(--ink)" font-style="italic">hole</text>
       </g>
     </svg></a>`;
  }
  function compact(key: string) {
    const x = byField.get(key);
    if (!x) return '';
    return `<span class="lr-compact">${link(x.id, `Try · ${x.title}`)}${key === 'mathematics' ? link('plate-geometry', 'Geometry map') : ''} ${link('map', 'All fields')}</span>`;
  }
  // The leaf belongs to the drawing's own shadow tree, including its responsive fit.
  function intro(figure: (name: string, size: string, leads: boolean) => string) {
    const { id, back: again } = first(),
      lesson = must(lessons.get(id), id);
    const key = 'key' in lesson ? lesson.key : lesson.plate.subject.in;
    return [
      (id === 'first-winding' ? loops() : figure(must(diagram.fields[key], key).hero, 'big', true)) +
        `<p class="lead">${again ? 'Continue reading' : 'First idea'} · ${esc(nameOf(id))}</p><h2>${link(id)}</h2>
   <p class="tell">${esc('short' in lesson ? (lesson.question ?? lesson.short) : lesson.question)}</p>`,
      `<h3>Go deeper</h3><ol class="toc">${[
        ['plate-geometry', 'Geometry & topology', '26 ideas'],
        ['ideas', 'First ideas', '14 fields'],
        ['plates', 'Subject index', '116 subjects'],
        ['my-path', 'My path', path.length ? `${path.length} steps` : 'Create →'],
      ]
        .map(([to, t, v]) => `<li><a href="#${to}"><span>${t}</span></a><i></i><b>${v}</b></li>`)
        .join('')}</ol>`,
    ];
  }
  function leaf(next: { kind: string; field?: string; id?: string }, parts: string[]) {
    if (!['inside', 'field', 'plate'].includes(next.kind)) return parts;
    const key = next.kind === 'plate' ? next.field : next.id;
    if (!key) return parts;
    const x = byField.get(key);
    if (!x) return parts;
    const deep = key === 'mathematics' ? `<p>${link('plate-geometry', 'Geometry & topology →')}</p>` : '';
    parts[1] = `<p class="lr-leaf"><mark>${link(x.id, `Try · ${x.title}`)}</mark></p>${deep}${parts[1]}`;
    return parts;
  }

  function candidates(view: PickedView) {
    const subject = view.subject.id.toLowerCase();
    if (view.widthMetres < 1e-5 || /atom|molecul|matter|brick/.test(subject))
      return ['atoms', 'winding', 'light'];
    if (/earth|ground/.test(subject) && view.widthMetres > 8e5) return ['daylight', 'light', 'ancestry'];
    if (/new-york|manhattan|london|rome|city|town|street/.test(subject) || view.subject.kind === 'place')
      return ['perspective', 'layers', 'tradeoffs'];
    if (/plant|tree|forest|life|cell/.test(subject)) return ['ancestry', 'atoms', 'daylight'];
    if (view.widthMetres < 8e5) return ['perspective', 'layers', 'daylight'];
    return ['light', 'perspective', 'winding'];
  }
  function world() {
    if (!context) {
      main.innerHTML =
        '<div class="lr-book"><h1>In view</h1><p>Open Learn within Omnia to follow the world as you move. You can explore every lesson here independently.</p>' +
        link('ideas', 'See first ideas') +
        '</div>';
      return;
    }
    const { focus, look, subject, date, scale, names } = context;
    const detail: [string, string | undefined][] = [
      ['View', look.view.name],
      ['Selected', look.picked?.name],
      ['Pointer', look.pointed?.name],
      ['Across the view', scale],
      ['Date', date],
      [
        'Labels',
        names
          .map((n) => n.name)
          .slice(0, 8)
          .join(', '),
      ],
    ];
    const ids = candidates(context);
    const key = JSON.stringify([subject.id, ids]);
    if (main.firstElementChild?.getAttribute('data-world') !== key) {
      main.innerHTML = `<article class="lr-book">
    <div class="lr-kicker" id="lr-focus"></div><h1 id="lr-subject"></h1>
    <p id="lr-now"></p>
    <h2>Questions from this view</h2>
    ${ids.map((id) => door(`first-${id}`)).join('')}
    <div class="lr-tools">${btn(ids[0] === 'daylight' ? 'daylight' : 'echo', ids[0] === 'daylight' ? 'Try the midnight Sun ↗' : 'Try a light echo ↗')} ${link('ideas', 'All fields')}</div>
    <details><summary>What Omnia reports</summary><dl class="lr-observations"></dl></details>
    <p class="lr-fine">This page follows the world. Open a lesson to keep it in place while you travel. The diagram’s timeline and the experiments have their own clocks.</p></article>`;
      element(main, 'article').dataset.world = key;
    }
    element(main, '#lr-focus').textContent = focus.label + (focus.field ? ` · ${focus.field}` : '');
    element(main, '#lr-subject').textContent = subject.name;
    element(main, '#lr-now').textContent = `${date} · ${scale} across`;
    element(main, 'dl').innerHTML = detail
      .filter(([, v]) => v)
      .map(([t, v]) => `<dt>${t}</dt><dd>${esc(v ?? '')}</dd>`)
      .join('');
  }
  function arrive(view: string, sub?: string | null) {
    if (current !== view) {
      choosing = false;
      drawPath = undefined;
    }
    current = view;
    const hash = sub ? `${view}--${sub}` : view;
    if (address && address !== hash) {
      if (back.at(-1) === hash) back.pop();
      else back.push(address);
      if (back.length > 80) back.shift();
    }
    address = hash;
    const labels: Record<string, string> = {
      map: diagram.fields[sub ?? '']?.name || 'Context map',
      ideas: 'First ideas',
      'my-path': 'My path',
      'in-view-now': 'In view',
      library: 'Lecture notes',
      books: 'Books',
      plates: byId.get(sub ?? '')?.name || 'Subject index',
    };
    const name = title(view) || maps.find((p) => `plate-${p.id}` === view)?.name || labels[view] || 'Learn';
    pageTitle = name;
    document.title = `${name} · Omnia`;
    send('page', { title: name, canBack: !!back.length });
  }
  function announce() {
    if (!context) return;
    const chip = element(document, '#in-view');
    const name = context.subject.name;
    if (name !== announced) {
      chip.hidden = false;
      chip.textContent = name.replace(/^the /i, '');
      chip.setAttribute('aria-label', `Explore questions about ${name}`);
      announced = name;
    }
    chip.title = `${context.focus.label} · ${name} · ${context.date} · ${context.scale} across`;
    if (current === 'in-view-now') world();
  }
  function ready() {
    document.body.classList.toggle('lr-embedded', embedded);
    send('ready');
    arrive(current, address.includes('--') ? address.split('--')[1] : null);
  }
  window.addEventListener('message', (event: MessageEvent<PanelMessage>) => {
    if (!embedded || event.source !== parent || event.origin !== location.origin || event.data?.version !== 1)
      return;
    const data = event.data;
    if (data.type === 'omnia:context') {
      context = data;
      announce();
    }
    if (data.type === 'omnia:visibility') {
      document.documentElement.dataset.text = data.textSize;
      if (window.omniaPaused === !data.visible) return;
      window.omniaPaused = !data.visible;
      document.dispatchEvent(new Event('visibilitychange'));
      if (data.visible) window.dispatchEvent(new Event('resize'));
    }
    if (data.type === 'omnia:back') {
      if (find.isOpen) find.close();
      else if (back.length) go(must(back.at(-1), 'previous page'));
    }
    if (data.type === 'omnia:find' && !find.isOpen) find.open();
  });
  document.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (!find.isOpen) find.open();
    }
  });
  main.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>('button[data-add],button[data-learn]');
    if (!button) return;
    const { add: id, learn: a } = button.dataset;
    if (id) {
      update(path.includes(id) ? path.filter((x) => x !== id) : [...path, id]);
      return;
    }
    if (!a) return;
    const step = button.closest<HTMLElement>('[data-step]')?.dataset.step;
    const i = path.indexOf(step ?? '');
    if (a === 'choose') {
      choosing = !choosing;
      if (!choosing) drawPath?.(null);
      refresh();
      return;
    }
    if (a === 'up' || a === 'down') {
      const at = i + (a === 'up' ? -1 : 1),
        order = [...path];
      const target = order[at],
        source = order[i];
      if (target === undefined || source === undefined) return;
      [order[at], order[i]] = [source, target];
      update(order);
      const controls = element(main, `[data-step="${step}"]`);
      (
        controls.querySelector<HTMLButtonElement>(`[data-learn="${a}"]:enabled`) || element(controls, 'a')
      ).focus();
    } else if (a === 'remove') update(path.filter((x) => x !== step));
    else if (a === 'clear') update([]);
    else if (a === 'undo' && undo) update(undo);
    else if (a === 'fill') update(withFoundations(path));
    else if (a === 'whole') {
      update([
        ...path,
        ...must(
          maps.find((p) => `plate-${p.id}` === current),
          current,
        ).ids,
      ]);
      go('my-path');
    } else if (a.startsWith('theme-')) update([...path, ...must(themes[+a.slice(6)], a)[1]]);
    else if (a.startsWith('route-'))
      update([
        ...path,
        ...must(
          routes.find((r) => r.id === a.slice(6)),
          a,
        ).nodes,
      ]);
    else if (a === 'daylight' || a === 'echo') send('activity', { id: a });
    else if (a === 'understood') {
      store.setStatus(current, complete(current) ? null : 'got');
      button.textContent = complete(current) ? '✓ Understood' : 'Mark understood';
      button.setAttribute('aria-pressed', String(complete(current)));
    }
  });
  const special = ['ideas', 'my-path', 'in-view-now'];
  return {
    ready,
    arrive,
    enhance,
    leaf,
    intro,
    compact,
    start: first,
    searching(open: boolean) {
      send('page', { title: pageTitle, canBack: open || back.length > 0 });
    },
    bindPlate(draw: DrawPath) {
      drawPath = draw;
    },
    pick(id: string) {
      if (!choosing || !nodes.has(id)) return false;
      update(path.includes(id) ? path.filter((x) => x !== id) : [...path, id]);
      return true;
    },
    handles: (id: string) => special.includes(id) || (lessons.has(id) && !nodes.has(id)),
    draw(view: string) {
      navOn(special.includes(view) ? view : 'ideas');
      if (view === 'ideas') firstIdeas();
      else if (view === 'my-path') pathPage();
      else if (view === 'in-view-now') world();
      else
        firstLesson(
          must(
            core.find((item) => item.id === view),
            view,
          ),
        );
    },
    index(norm: (text: string) => string) {
      return core.flatMap((x) => [
        {
          id: x.id,
          kind: 'core',
          title: x.title,
          sub: x.question,
          a: norm([x.title, x.id.slice(6), x.question].join(' ')),
          b: norm([x.key, x.field, x.keywords, x.question].join(' ')),
          href: `#${x.id}`,
        },
        {
          kind: 'domain',
          title: x.field,
          sub: must(diagram.fields[x.key], x.key).say,
          a: norm(x.field),
          b: norm(x.key),
          href: `#map--${x.key}`,
        },
      ]);
    },
    suggestions<T extends { id?: string }>(index: T[]) {
      const picks = valid([
        first().id,
        ...path.filter((id) => !complete(id)),
        ...(context ? candidates(context).map((id) => `first-${id}`) : []),
        'first-winding',
        'first-daylight',
        'first-ancestry',
        'first-fairness',
      ]);
      return picks
        .slice(0, 5)
        .map((id) => index.find((x) => x.id === id))
        .filter((item) => item !== undefined);
    },
    step(key: string, id: string) {
      if ((key !== '[' && key !== ']') || !path.includes(id)) return false;
      const next = path[path.indexOf(id) + (key === ']' ? 1 : -1)];
      go(next || 'my-path');
      return true;
    },
  };
};

window.omniaReader = makeOmniaReader;

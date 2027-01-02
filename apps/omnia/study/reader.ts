// One reader for the standalone book and the retained Omnia page.
// The world supplies observations. Only a reader action changes the current lesson.
type PickedView = ReturnType<typeof import('../learning.ts').learningContext>;
type PanelMessage =
  | { type: 'omnia:navigate'; version: 1; id: string }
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
type Starter = FirstIdea & { key: string; target?: string; view?: string; connects?: string[] };
interface StudyPlate {
  id: string;
  name: string;
  ids: string[];
  drawn: boolean;
  subject: { id: string; in: string };
  w?: number;
  h?: number;
  nodes?: Record<string, { x: number; y: number }>;
  edges?: { from: string; to: string }[];
}
interface BookNode {
  title: string;
  short: string;
  needs: string[];
  question?: string;
  plate: StudyPlate;
}
// The supplied book prepares these indexes before it mounts the reader.
interface Book {
  miniature?: Parameters<typeof window.omniaBookMap>[0]['miniature'];
  storageKey?: string;
  main: HTMLElement;
  nodes: Map<string, BookNode>;
  fields: {
    name: string;
    plates: { id: string; at?: unknown; in: string; name: string; needs: Record<string, string> }[];
  }[];
  diagram: {
    things: Record<string, { field: string; on?: number[] }>;
    points: Record<string, { field: string }>;
    sheets: { id: string; when: string; what: string; say: string }[];
    fields: Record<string, { hero: string; name: string; say: string }>;
  };
  maps: StudyPlate[];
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
  byId: Map<string, { name: string; in: string }>;
}

declare global {
  interface Window {
    omniaCore: FirstIdea[];
    omniaInvestigations: (FirstIdea & { target?: string; view?: string; connects: string[] })[];
    renderCore(host: HTMLElement, id: string): void;
    omniaReader: typeof makeOmniaReader;
    omniaPaused?: boolean;
  }
}

const makeOmniaReader = function createReader({
  miniature,
  storageKey = 'omnia.learn.path.v1',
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
  const investigations: Starter[] = [
    ...window.omniaInvestigations.map((item) => ({
      ...item,
      key: must(byId.get(item.subject), item.subject).in,
    })),
    {
      id: 'kinetic-energy',
      key: 'physics',
      field: 'Physics',
      subject: 'mechanics',
      title: 'Kinetic energy',
      question: 'Why does a collision produce heat?',
      keywords:
        'collision brakes bicycle bike braking hot impact earth formation kinetic energy speed velocity mass thermal friction meteor',
      related: ['thermal-transfer', 'collision', 'light-time'],
      connects: ['collision', 'mechanics'],
      target: 'earth',
    },
    {
      id: 'light-time',
      key: 'physics',
      field: 'Physics',
      subject: 'waves',
      title: 'Light travel time',
      question: 'How far does light travel while you blink?',
      keywords: 'vacuum speed light time distance solar system sun scale speed photons light-years',
      related: ['first-light', 'first-daylight', 'kinetic-energy'],
      view: 'light-time',
    },
  ];
  const starters = [...core, ...investigations];
  for (const item of starters) lessons.set(item.id, item);
  let releaseFigure: (() => void) | undefined;
  const embedded = window.parent !== window;
  const send = (
    type: 'request' | 'page' | 'ready' | 'activity',
    data: Record<string, string | boolean> = {},
  ) => {
    if (embedded) window.parent.postMessage({ type: `omnia:${type}`, version: 1, ...data }, location.origin);
  };

  const valid = (ids: unknown[]) =>
    [...new Set(ids)].filter((id): id is string => typeof id === 'string' && lessons.has(id));
  const visited = new Set<string>();
  const attempted = new Set<string>();
  let path: string[] = [];
  let saved = true;
  let undo: string[] | undefined;
  let current = 'map',
    address = '';
  let context: PickedView | undefined;
  let resume: string | undefined;
  let braking = false;
  let announced: string | undefined;
  const back: string[] = [];
  type DrawPath = (route: { nodes: string[] } | null) => void;
  let drawPath: DrawPath | undefined;
  let choosing = false;
  let pageTitle = 'Context map';
  let searching = false;
  const overlay = () =>
    document.querySelector<HTMLDialogElement>('dialog.om-locate[open], dialog.ka-guide[open]');
  function reportPage() {
    const canBack =
      searching || !!overlay() || (current === 'map' && !!main.querySelector('.ka-past')) || back.length > 0;
    send('page', { address, title: pageTitle, canBack });
  }
  // Direct links have no previous lesson. Back still belongs to an open map or guide.
  document.addEventListener(
    'toggle',
    (event) => {
      if (event.target instanceof HTMLDialogElement) reportPage();
    },
    true,
  );
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
    if (kept && typeof kept === 'object') {
      braking = 'braking' in kept && kept.braking === true;
      if ('attempted' in kept && Array.isArray(kept.attempted))
        for (const id of valid(kept.attempted)) attempted.add(id);
      if ('visited' in kept && Array.isArray(kept.visited))
        for (const id of valid(kept.visited)) visited.add(id);
      if ('path' in kept && Array.isArray(kept.path)) path = valid(kept.path);
      if ('resume' in kept && typeof kept.resume === 'string' && lessons.has(kept.resume))
        resume = kept.resume;
    }
  } catch {
    saved = false;
  }
  function save() {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ path, resume, braking, attempted: [...attempted], visited: [...visited] }),
      );
      saved = true;
    } catch {
      saved = false;
    }
  }
  const title = (id: string) => lessons.get(id)?.title ?? '';
  const complete = (id: string) => store.state(id) === 'got';
  function first() {
    const recent = resume ?? store.last();
    const id = recent && lessons.has(recent) ? recent : 'kinetic-energy';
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
    if (lessons.has(current) || current.startsWith('plate-')) locate(current);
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
    ['Where does motion go?', ['collision', 'kinetic-energy', 'thermal-transfer']],
  ];
  const availableThemes = themes.filter(([, ids]) => ids.every((id) => lessons.has(id)));
  const geometry = maps.some((m) => m.id === 'geometry' && m.drawn);
  function pathPage() {
    const showMap = main.querySelector<HTMLDetailsElement>('.lr-compass')?.open;
    const pathFields = new Set(path.map(fieldFor));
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
   ${link('ideas', 'Browse first ideas')} ${geometry ? link('plate-geometry', 'Geometry map') : ''}</div>
   ${outOfOrder ? `<aside class="lr-hint">Some steps assume earlier ideas. ${btn('fill', insert ? `Add ${insert} missing ${insert === 1 ? 'foundation' : 'foundations'} in order` : 'Put foundations first')}</aside>` : ''}
   ${
     pathFields.size > 1
       ? `<details class="lr-compass" ${showMap ? 'open' : ''}><summary>See my path across ${pathFields.size} fields</summary>
     <p class="lr-fine">Each number is the first step in that field. Choose a landmark to explore nearby subjects.</p>
     ${worldPicture(fieldFor(resume ?? ''), false)}</details>`
       : ''
   }
   <ol class="lr-path">${path
     .map(
       (id, i) => `<li data-step="${id}">
   <div><small>${esc(nameOf(id))} ${complete(id) ? '· Understood' : attempted.has(id) ? '· Attempted' : visited.has(id) ? '· Visited' : ''}</small>${link(id)}</div>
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
   ${availableThemes.map(([label, ids], i) => `<div class="lr-topic"><h3>${esc(label)}</h3><p>${ids.map((id) => link(id)).join(' → ')}</p>${ids.every((id) => path.includes(id)) ? 'In your path' : btn(`theme-${i}`, '+ Add this sequence')}</div>`).join('')}
   ${
     routes.length
       ? `<details><summary>Advanced routes from Theory Space</summary>${routes
           .filter((r) => !r.order)
           .map(
             (r) =>
               `<div class="lr-topic"><h3>${esc(r.name)}</h3><p>${esc(r.blurb)} · ${r.nodes.length} steps</p>${btn(`route-${r.id}`, '+ Add route')}</div>`,
           )
           .join('')}</details>`
       : ''
   }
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
     ${link(x.id, x.question)} <span>${geometry && x.key === 'mathematics' ? link('plate-geometry', 'Geometry & topology →') : byId.has('fieldtheory') && x.key === 'physics' ? link('plates--fieldtheory', 'Field theory →') : ''}</span></div>`;
     })
     .join('')}</section>`,
     )
     .join('')}</div></article>`;
  }
  function actions(id: string, extra = '') {
    return `<div class="lr-tools">${add(id)} <span data-steps="${id}"></span>${extra}</div>`;
  }
  function firstLesson(item: Starter) {
    const { id, field, key, subject, question, related } = item;
    const math = geometry && id === 'first-winding';
    const follow =
      id === 'thermal-transfer'
        ? `<div class="lr-deep">${link('kinetic-energy--brakes', 'Try the bicycle brakes →')}<p>Choose a speed and a heating share. Come back here to compare that trial with the pad and rim.</p></div>`
        : math
          ? `<div class="lr-deep">${link('plate-geometry', 'Explore Geometry & topology →')}<p>Start with ${link('topological-spaces')}, follow ${link('invariants')} to ${link('homotopy')}, or choose a node on the map.</p></div>`
          : '';
    const labels: Record<string, string> = {
      earth: 'Visit Earth',
      solar: 'Explore the Solar System',
      moon: 'Explore the Moon',
      galaxy: 'Explore the Milky Way',
      sunlight: 'Show latitude & sunlight',
      'light-time': 'Show light travel time',
    };
    const lens = item.view ?? (id === 'first-daylight' || id === 'first-light' ? 'sunlight' : undefined);
    const view = embedded
      ? [item.target, lens]
          .map((action) =>
            action && Object.hasOwn(labels, action)
              ? `<button class="lr-view" data-request="${action}">${labels[action]} →</button>`
              : '',
          )
          .join('')
      : '';
    const simulation =
      embedded && (id === 'first-light' || id === 'first-daylight')
        ? btn(
            key === 'physics' ? 'echo' : 'daylight',
            key === 'physics' ? 'Try a light echo →' : 'Try the midnight Sun →',
          )
        : '';
    main.innerHTML = `<article class="lr-book">
   <div class="lr-kicker">${link(`map--${key}`, field)} / ${link(`plates--${subject}`, must(byId.get(subject), subject).name)}</div>
   <h1>${esc(item.title)}</h1>${id === 'kinetic-energy' ? '' : `<p class="lr-question">${esc(question)}</p>`}
   ${actions(id, view)}
   ${embedded && item.target === 'earth' ? '<p class="lr-fine" data-visit-note>A visit keeps the world date. The impact is a demonstration within a Page.</p>' : ''}
   <div id="first-demo"></div>
   <span class="lr-fine" data-attempt>${attempted.has(id) ? 'Question attempted' : ''}</span>
   <div class="lr-tools">${btn('understood', complete(id) ? '✓ Understood' : 'Mark understood', `aria-pressed="${complete(id)}"`)} ${simulation} <span data-steps="${id}"></span></div>
   ${follow}<h2>Where next?</h2>${related.map(door).join('')}
   <p class="lr-more">${link(`map--${key}`, `Map of ${field}`)} · ${link(`plates--${subject}`, 'Further reading')}</p>
   </article>`;
    const host = element(main, '#first-demo');
    host.addEventListener('click', (event) => {
      if (
        !(
          event.target instanceof Element &&
          event.target.closest('.omd-check button,[data-ke-answer],[data-lt-answer]')
        )
      )
        return;
      attempted.add(id);
      element(main, '[data-attempt]').textContent = 'Question attempted';
      save();
    });
    if (id === 'kinetic-energy') {
      releaseFigure?.();
      releaseFigure = window.omniaEnergy(host, address === 'kinetic-energy--brakes' ? 'brakes' : 'impact');
      host.addEventListener('energy-example', (event) => {
        const brakes = (event as CustomEvent<unknown>).detail === 'brakes';
        address = brakes ? 'kinetic-energy--brakes' : 'kinetic-energy';
        braking = brakes;
        save();
        history.replaceState(history.state, '', `#${address}`);
        reportPage();
      });
    } else if (id === 'light-time') window.omniaTransit(host);
    else window.renderCore(host, id.replace(/^first-/, ''));
    element(main, 'article').append(notes(id));
  }
  function door(id: string) {
    const x = must(lessons.get(id), id);
    return `<a class="lr-door" href="#${id}"><small>${esc(nameOf(id))}</small><span>${esc(x.question ?? x.title)}</span><b>→</b></a>`;
  }
  function enhance(view: string) {
    if (lessons.has(view)) {
      resume = view;
      visited.add(view);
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
  // A place can be opened from the atlas, an outline or a deeply linked lesson.
  // Resolve the book's identifiers, never the wording of a heading.
  // Colours identify the same fields in both editions. Only the sample
  // drawing uses these coordinates. Book miniatures report their own spots.
  const landmarks: Record<string, { x: number; y: number; color: string }> = {
    mathematics: { x: 118, y: 108, color: '#39497e' },
    logic: { x: 315, y: 108, color: '#504282' },
    philosophy: { x: 500, y: 108, color: '#61437e' },
    language: { x: 690, y: 108, color: '#873945' },
    arts: { x: 885, y: 108, color: '#9e402d' },
    computing: { x: 140, y: 232, color: '#305774' },
    society: { x: 520, y: 232, color: '#8d4924' },
    economics: { x: 845, y: 232, color: '#84441d' },
    life: { x: 226, y: 388, color: '#326234' },
    psychology: { x: 470, y: 388, color: '#79485a' },
    history: { x: 866, y: 388, color: '#94452b' },
    chemistry: { x: 130, y: 568, color: '#1c6465' },
    physics: { x: 400, y: 568, color: '#24527c' },
    earth: { x: 820, y: 568, color: '#315f4e' },
  };
  const areas = core.map((item) => ({
    ...must(landmarks[item.key], item.key),
    key: item.key,
    name: must(diagram.fields[item.key], item.key).name,
    since: Math.max(
      0,
      ...Object.values(diagram.things)
        .filter((t) => t.field === item.key)
        .map((t) => t.on?.[0] ?? 0),
    ),
    related: item.related.map(
      (id) =>
        must(
          core.find((x) => x.id === id),
          id,
        ).key,
    ),
  }));
  const fieldFor = (id: string) => {
    const item = lessons.get(id);
    return item ? ('key' in item ? item.key : item.plate.subject.in) : '';
  };
  const bookMap = miniature
    ? window.omniaBookMap({
        miniature,
        link,
        esc,
        embedded,
        total: byId.size,
        fields: areas.map(({ key, name }) => ({
          key,
          name,
          hero: must(diagram.fields[key], key).hero,
          at: fields.find((f) => f.plates[0]?.in === key)?.plates[0]?.at ?? key,
        })),
        intro: () => {
          const recent = first();
          const page = recent.back ? recent.id : 'collision';
          const brakes = page === 'kinetic-energy' && braking;
          const lesson = must(lessons.get(page), page);
          return {
            id: brakes ? 'kinetic-energy--brakes' : page,
            field: fieldFor(page),
            title: brakes ? 'Kinetic energy · Bicycle brakes' : lesson.title,
            back: recent.back,
            question: brakes ? 'Why do bicycle brakes get hot?' : (lesson.question ?? ''),
          };
        },
        first: (key) => byField.get(key),
        visited: () => [...visited].map(fieldFor),
        path: () => path.map(fieldFor),
      })
    : undefined;
  function worldPicture(here: string, mini = true) {
    if (bookMap) return bookMap.picture(here, mini);
    return window.omniaAtlas({
      sheets: diagram.sheets,
      fields: areas,
      here,
      mini,
      visited: [...visited].map(fieldFor),
      stops: path.map(fieldFor),
    });
  }
  function subjectLink(id: string) {
    const firstMap = maps.find((m) => m.drawn && m.subject.id === id);
    return firstMap ? `#plate-${firstMap.id}` : `#plates--${id}`;
  }
  function district(key: string, currentId: string) {
    const item = must(byField.get(key), key);
    const first = { id: item.id, title: item.title, href: `#${item.id}`, subject: item.subject };
    const { color, name } = must(
      areas.find((a) => a.key === key),
      key,
    );
    const subjects = must(
      fields.find((f) => f.plates[0]?.in === key),
      key,
    ).plates.map((p) => ({
      id: p.id,
      title: p.name,
      href: subjectLink(p.id),
      needs: Object.keys(p.needs),
      live: maps.some((m) => m.drawn && m.subject.id === p.id),
    }));
    const experiments = investigations.filter((i) => i.key === key);
    for (const lesson of experiments)
      subjects.push({
        id: lesson.id,
        title: lesson.title,
        href: `#${lesson.id}`,
        needs: lesson.connects ?? [lesson.subject],
        live: false,
      });
    const chart = window.omniaField({
      key,
      name,
      color,
      subjects,
      experiments: experiments.map((i) => i.id),
      first,
      current: currentId,
    });
    const places = [first, ...subjects];
    const around = chart.points.map((p) => ({
      ...must(
        places.find((x) => x.id === p.id),
        p.id,
      ),
      ...p,
      kind: experiments.some((i) => i.id === p.id)
        ? 'Experiment'
        : p.id === item.id
          ? 'First idea'
          : subjects.find((x) => x.id === p.id)?.live
            ? 'Lesson map'
            : 'Outline',
    }));
    return { ...chart, around };
  }
  // The supplied front page keeps #map and its own field selection.
  // A link in that selection leads to the subject and experiment directory.
  function regionKey(view: string) {
    const key = view?.startsWith('region-') ? view.slice(7) : '';
    return bookMap && byField.has(key) ? key : '';
  }
  function regionPage(key: string) {
    const item = must(byField.get(key), key);
    const currentId =
      resume && fieldFor(resume) === key ? (nodes.get(resume)?.plate.subject.id ?? resume) : '';
    const visit =
      embedded && (key === 'physics' || key === 'earth')
        ? key === 'physics'
          ? '<button data-request="solar">Explore the Solar System →</button>'
          : '<button data-request="earth">Explore Earth →</button> <button data-request="sunlight">Latitude &amp; sunlight →</button>'
        : '';
    main.innerHTML = `<section class="ka-sheet ka-detail"><div class="ka-frame">
      <div class="ka-caption">${link('map', '← All fields')} ${esc(item.field)}</div>
      <div class="ka-stage"><div class="ka-field">${district(key, currentId).html}</div></div></div>
      <aside class="ka-aside"><a class="ka-inset" href="#map" aria-label="All fields">${worldPicture(key)}</a>
      <h1>${esc(item.field)}</h1><div class="ka-jumps">${visit}</div>
      <h2>${link(item.id)}</h2><p>${esc(item.question)}</p>
      <div class="ka-jumps">${starters
        .filter((x) => x.key === key && x.id !== item.id)
        .map((x) => link(x.id))
        .join(' ')}</div>
      </aside></section>`;
  }
  function atlas(sub?: string | null) {
    const id = sub ?? '';
    const key = byField.has(id) ? id : (diagram.points[id]?.field ?? byId.get(id)?.in ?? '');
    const recent = first();
    const here = recent.back ? fieldFor(recent.id) : '';
    const bicycle = recent.id === 'kinetic-energy' && braking;
    return window.omniaChart({
      changed: reportPage,
      main,
      key,
      here,
      areas,
      sheets: diagram.sheets,
      route: path.map(fieldFor),
      question: (k: string) => must(byField.get(k), k),
      entry: {
        ...recent,
        id: bicycle ? 'kinetic-energy--brakes' : recent.id,
        name: nameOf(recent.id),
        question: bicycle ? 'Why do bicycle brakes get hot?' : (lessons.get(recent.id)?.question ?? ''),
      },
      subjectCount: byId.size,
      picture: worldPicture,
      modules: (place: string) =>
        fields
          .flatMap((f) => f.plates)
          .filter((p) => p.in === place)
          .flatMap((p) => {
            const list = maps.filter((m) => m.drawn && m.subject.id === p.id);
            return list.length
              ? [
                  {
                    id: list.length === 1 ? subjectLink(p.id).slice(1) : `plates--${p.id}`,
                    name: p.name,
                    count: list.reduce((sum, m) => sum + m.ids.length, 0),
                  },
                ]
              : [];
          }),
      detail: (k: string) =>
        district(
          k,
          fieldFor(recent.id) === k && recent.back
            ? (nodes.get(recent.id)?.plate.subject.id ?? recent.id)
            : '',
        ).html,
      count: (k: string) => fields.find((f) => f.plates[0]?.in === k)?.plates.length ?? 0,
      link,
      loops,
      esc,
      go,
    });
  }

  let clearLocator: (() => void) | undefined;
  function unplace() {
    clearLocator?.();
    clearLocator = undefined;
  }
  function locate(view: string, sub?: string | null) {
    unplace();
    const idea = lessons.get(view);
    const module = nodes.get(view)?.plate ?? maps.find((m) => `plate-${m.id}` === view);
    const subject =
      module?.subject.id ?? (idea && 'subject' in idea ? idea.subject : view === 'plates' ? sub : null);
    if (!subject) return;
    const detail = byId.get(subject);
    if (!detail) return;
    const field = detail.in;
    const area = must(
      areas.find((a) => a.key === field),
      field,
    );
    const node = idea ? view : module?.drawn ? '' : subject;
    const local = module?.drawn
      ? {
          around: module.ids.map((id) => ({
            id,
            title: title(id),
            href: `#${id}`,
            kind: 'Lesson',
            ...module.nodes?.[id],
          })),
          edges: (module.edges ?? []).map((edge): [string, string] => [edge.from, edge.to]),
          width: module.w ?? 1000,
          height: module.h ?? 610,
        }
      : district(field, node);
    clearLocator = window.omniaLocator({
      main,
      view,
      field,
      fieldName: area.name,
      color: area.color,
      subject,
      subjectName: detail.name,
      title: idea?.title ?? module?.name ?? detail.name,
      moduleId: module?.id ?? '',
      moduleName: module?.name ?? '',
      node,
      mini: () => worldPicture(field),
      overview: () => worldPicture(field, false),
      ...local,
      visited: [...visited].map((id) => (module?.drawn ? id : (nodes.get(id)?.plate.subject.id ?? id))),
      steps: path.map((id) => (module?.drawn ? id : (nodes.get(id)?.plate.subject.id ?? id))),
    });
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
    ${ids[0] === 'daylight' ? door('collision') + door('kinetic-energy') : ids[0] === 'light' ? door('light-time') : ''}
    ${ids.map((id) => door(`first-${id}`)).join('')}
    <div class="lr-tools">${btn(ids[0] === 'daylight' ? 'daylight' : 'echo', ids[0] === 'daylight' ? 'Try the midnight Sun →' : 'Try a light echo →')} ${link('ideas', 'All fields')}</div>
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
      releaseFigure?.();
      releaseFigure = undefined;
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
    if (view === 'kinetic-energy') {
      braking = sub === 'brakes';
      const example = sub === 'brakes' ? 'brakes' : 'impact';
      main
        .querySelector<HTMLButtonElement>(`.ke:not([data-entry="${example}"]) [data-ke-entry="${example}"]`)
        ?.click();
    }
    const labels: Record<string, string> = {
      map: diagram.fields[sub ?? '']?.name || 'Context map',
      ideas: 'First ideas',
      'my-path': 'My path',
      'in-view-now': 'In view',
      library: 'Lecture notes',
      books: 'Books',
      plates: byId.get(sub ?? '')?.name || 'Subject index',
    };
    const name =
      diagram.fields[regionKey(view)]?.name ||
      title(view) ||
      maps.find((p) => `plate-${p.id}` === view)?.name ||
      labels[view] ||
      'Learn';
    pageTitle = name;
    document.title = `${name} · Omnia`;
    queueMicrotask(reportPage);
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
    if (
      data.type === 'omnia:navigate' &&
      typeof data.id === 'string' &&
      (data.id === 'map' || lessons.has(data.id))
    ) {
      document.querySelector<HTMLDialogElement>('dialog[open]')?.close();
      if (find.isOpen) find.close();
      if (data.id === 'map' && address === 'map') {
        main.querySelector<HTMLButtonElement>('.ka-now')?.click();
        window.scrollTo(0, 0);
      } else go(data.id);
    }
    if (data.type === 'omnia:context') {
      if (context?.world !== data.world)
        document.body.toggleAttribute('data-no-cosmos', data.world !== 'cosmos');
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
    const dialog = overlay();
    if (dialog && (data.type === 'omnia:find' || data.type === 'omnia:back')) {
      dialog.close();
      if (data.type === 'omnia:back') return;
    }
    if (data.type === 'omnia:back') {
      if (find.isOpen) find.close();
      else if (current === 'map' && main.querySelector('.ka-past'))
        main.querySelector<HTMLButtonElement>('.ka-now')?.click();
      else if (back.length) go(must(back.at(-1), 'previous page'));
    }
    if (data.type === 'omnia:find' && !find.isOpen) find.open();
  });
  document.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      overlay()?.close();
      if (!find.isOpen) find.open();
    }
  });
  main.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const action = event.target.closest<HTMLButtonElement>('button[data-request]')?.dataset.request;
    if (action) {
      send('request', { id: action });
      return;
    }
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
    } else if (a.startsWith('theme-')) update([...path, ...must(availableThemes[+a.slice(6)], a)[1]]);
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
    bookMap,
    starters,
    arrive,
    enhance,
    atlas,
    locate,
    unplace,
    worldPicture,
    searching(open: boolean) {
      searching = open;
      reportPage();
    },
    bindPlate(draw: DrawPath) {
      drawPath = draw;
    },
    pick(id: string) {
      if (!choosing || !nodes.has(id)) return false;
      update(path.includes(id) ? path.filter((x) => x !== id) : [...path, id]);
      return true;
    },
    handles: (id: string) => !!regionKey(id) || special.includes(id) || (lessons.has(id) && !nodes.has(id)),
    draw(view: string) {
      navOn(special.includes(view) ? view : '');
      if (regionKey(view)) regionPage(regionKey(view));
      else if (view === 'ideas') firstIdeas();
      else if (view === 'my-path') pathPage();
      else if (view === 'in-view-now') world();
      else
        firstLesson(
          must(
            starters.find((item) => item.id === view),
            view,
          ),
        );
    },
    index(norm: (text: string) => string) {
      const records = starters.map((x) => ({
        id: x.id,
        kind: 'core',
        title: x.title,
        sub: x.question,
        a: norm([x.title, x.id, x.question, x.keywords].join(' ')),
        b: norm([x.key, x.field, x.keywords, x.question].join(' ')),
        href: `#${x.id}`,
      }));
      return [
        ...records,
        {
          id: 'kinetic-energy',
          kind: 'core',
          title: 'Why do bicycle brakes get hot?',
          sub: 'Kinetic energy · braking',
          a: norm('braking bicycle brakes bike hot'),
          b: norm('physics thermal friction energy'),
          href: '#kinetic-energy--brakes',
        },
        ...core.map((x) => ({
          kind: 'domain',
          title: x.field,
          sub: must(diagram.fields[x.key], x.key).say,
          a: norm(x.field),
          b: norm(x.key),
          href: `#map--${x.key}`,
        })),
      ];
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

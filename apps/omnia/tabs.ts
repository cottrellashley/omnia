import { byId, write } from './by-id.ts';
import { panelEdition } from './learning.ts';
import { type Mode, placement, STACK_AT, stacked, WIDE_AT } from './pages/placement.ts';

interface Page {
  tab: HTMLButtonElement;
  panel: HTMLElement;
  close: () => void;
  label: HTMLElement;
  dismiss?: HTMLButtonElement;
}

/** Retain the actual panels so a draft, a figure and a scroll position all belong to their own page. */
export function makeTabs(changed: () => void) {
  const host = byId('pages');
  const drawer = byId('page-tabs');
  const tasks = byId('tasks');
  const home = byId<HTMLButtonElement>('tab-home');
  const expand = byId('enlarge');
  const back = byId('return-page');
  const others = byId('other-tabs');
  const body = byId('tile-body');
  const universe = byId('universe');
  const resume = byId('home-open');
  const options = byId('view-options');
  const menu = byId('view-menu');
  const layouts = [...options.querySelectorAll<HTMLButtonElement>('[data-layout]')];
  const learning = document.querySelector('meta[name="omnia-tile"]');
  if (learning) {
    host.dataset.learning = '';
    const shortcuts = document.createElement('nav');
    shortcuts.id = 'page-shortcuts';
    shortcuts.setAttribute('aria-label', 'Explore Omnia');
    if (panelEdition) {
      host.dataset.panel = '';
      const learn = byId('open-learn');
      learn.querySelector('span')?.replaceChildren('Home');
      learn.querySelector('path')?.setAttribute('d', 'M2 5 9 2l6 3 7-3v17l-7 3-6-3-7 3ZM9 2v17m6-14v17');
      home.querySelector('span')?.replaceChildren('World');
      shortcuts.append(home, byId('open-library'));
    } else shortcuts.append(byId('open-library'), byId('open-views'));
    drawer.prepend(shortcuts);
  }
  const pages = new Map<string, Page>();
  let selected = 'home';
  let previous: string[] = [];
  let trail: string[] = [];
  const active = () => (host.hidden ? undefined : selected);

  function layout(mode: Mode) {
    const vertical = stacked();
    expand.title = mode === 'full' ? 'Restore size' : 'Full screen';
    expand.setAttribute('aria-label', expand.title);
    expand.setAttribute('aria-pressed', String(mode === 'full'));
    const handle = byId('page-handle');
    // The bar itself is a keyboard control only when the window can move.
    handle.tabIndex = mode === 'free' ? 0 : -1;
    handle.setAttribute(
      'aria-label',
      mode === 'free' ? 'Move with arrows. Hold Shift to resize.' : 'Tile controls',
    );
    for (const button of layouts) {
      const name = button.dataset.layout;
      if (name === 'left') write(button, vertical ? 'Top' : 'Left');
      if (name === 'right') write(button, vertical ? 'Bottom' : 'Right');
      button.setAttribute('aria-pressed', String(name === mode));
    }
    universe.inert = !host.hidden && mode === 'full';
    if (
      host.hidden ||
      mode === 'free' ||
      (mode === 'tile' && (selected === 'home' || innerWidth >= STACK_AT))
    )
      delete universe.dataset.dock;
    else if (mode !== 'full') universe.dataset.dock = mode === 'tile' ? (vertical ? 'right' : 'left') : mode;
  }
  const position = placement(host, byId('page-handle'), layout, (width) => {
    if (!options.hidden) return width >= 870 ? 174 : 354;
    return drawer.hidden ? 0 : Math.min(430, (learning ? 195 : 120) + 58 * others.childElementCount);
  });
  function cover(on: boolean) {
    if (selected === 'home' && (on || body.inert)) position.resize();
    if (body.inert === on) return;
    body.inert = on;
    changed();
  }
  function showOptions(on: boolean) {
    // Views and settings share the actual switches so they can never disagree.
    const scales = byId('on-world');
    if (selected === 'views' && !on) byId('view-tools').append(scales);
    else if (!options.contains(scales)) byId('layouts').before(scales);
    options.hidden = !on;
    cover(on);
    menu.setAttribute('aria-expanded', String(on));
    if (!on) return;
    drawer.hidden = true;
    tasks.setAttribute('aria-expanded', 'false');
    options.querySelector<HTMLButtonElement>('button')?.focus();
  }
  function showPages(on: boolean) {
    if (on) showOptions(false);
    drawer.hidden = !on;
    cover(on);
    tasks.setAttribute('aria-expanded', String(on));
    if (on) {
      const page = pages.get(selected === 'home' ? (previous[0] ?? '') : selected);
      const tab = page?.tab ?? others.querySelector('button');
      (tab ?? drawer.querySelector('button'))?.focus();
    }
  }
  function navigation() {
    const total = pages.size - 1;
    tasks.hidden = !learning && total === 0;
    if (learning) {
      byId('task-count').hidden = total === 0;
      const heading = drawer.querySelector('h1');
      if (heading) heading.hidden = total === 0;
    }
    write(byId('task-count'), String(total));
    tasks.setAttribute('aria-label', `Open pages, ${total}`);
    back.hidden = selected === 'home';
    back.title = `Back to ${pages.get(trail.at(-1) ?? 'home')?.tab.title ?? 'Home'}`;
    for (const [key, control] of [
      ['home', home],
      ['find', byId('new-tab')],
      ['learn', byId('open-learn')],
      ['views', byId('open-views')],
      ['library', byId('open-library')],
    ] as const) {
      if (key === selected) control.setAttribute('aria-current', 'page');
      else control.removeAttribute('aria-current');
    }
  }
  function rest() {
    const title = selected === 'home' ? byId('home-title') : pages.get(selected)?.label;
    write(byId('rest-title'), title?.textContent || 'Omnia');
  }
  function minimise() {
    showPages(false);
    showOptions(false);
    rest();
    host.hidden = true;
    layout(position.mode());
    resume.hidden = false;
    changed();
    byId('place').focus({ preventScroll: true });
  }
  function select(id: string, focus = true, goingBack = false) {
    const next = pages.get(id);
    if (!next) return;
    if (id === 'home') trail = [];
    else if (id !== selected && !goingBack) trail = [...trail.slice(-63), selected];
    if (selected !== id) previous = [selected, ...previous.filter((key) => key !== id && key !== selected)];
    selected = id;
    showPages(false);
    showOptions(false);
    const rise =
      !host.hidden &&
      host.hasAttribute('data-home') &&
      id !== 'home' &&
      position.mode() === 'tile' &&
      innerWidth >= WIDE_AT &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const from = rise ? host.offsetHeight : 0;
    host.toggleAttribute('data-home', id === 'home');
    if (learning) host.dataset.current = id;
    position.resize();
    host.hidden = false;
    if (rise)
      host.animate(
        [
          { clipPath: `inset(${host.offsetHeight - from}px 0 0 round 24px)` },
          { clipPath: 'inset(0 round 24px)' },
        ],
        { duration: 245, easing: 'cubic-bezier(.19,.72,.19,1)' },
      );
    resume.hidden = true;
    layout(position.mode());
    for (const [key, page] of pages) {
      if (key !== 'home') {
        page.tab.setAttribute('aria-selected', String(key === id));
        page.tab.tabIndex = key === id || (selected === 'home' && key === previous[0]) ? 0 : -1;
      }
      page.panel.hidden = key !== id;
    }
    navigation();
    changed();
    if (focus) (id === 'home' ? home : next.panel).focus({ preventScroll: true });
  }
  function remove(id: string) {
    const page = pages.get(id);
    if (!page || id === 'home') return;
    pages.delete(id);
    previous = previous.filter((key) => key !== id);
    trail = trail.filter((key) => key !== id);
    page.tab.parentElement?.remove();
    page.panel.hidden = true;
    if (page.panel.dataset.article) page.panel.remove();
    page.close();
    if (id === selected) {
      selected = previous.shift() ?? 'home';
      if (trail.at(-1) === selected) trail.pop();
      if (!host.hidden) select(selected);
      else rest();
    } else {
      navigation();
      if (!drawer.hidden) {
        if (pages.size === 1) {
          showPages(false);
          home.focus();
        } else showPages(true);
      }
      changed();
    }
  }
  function add(id: string, panel: HTMLElement, close: () => void): Page {
    const item = document.createElement('div');
    const tab = id === 'home' ? home : document.createElement('button');
    const label = id === 'home' ? (home.querySelector('span') ?? home) : document.createElement('span');
    item.className = 'tab-item';
    item.role = 'presentation';
    tab.id = `tab-${id}`;
    if (id !== 'home') tab.role = 'tab';
    tab.type = 'button';
    tab.dataset.tab = id;
    tab.onclick = () => select(id);
    if (!body.contains(panel)) {
      panel.id = `panel-${id}`;
      panel.dataset.article = id;
      body.append(panel);
    }
    tab.setAttribute('aria-controls', panel.id);
    panel.tabIndex = -1;
    panel.role = id === 'home' ? 'region' : 'tabpanel';
    panel.setAttribute('aria-labelledby', tab.id);
    const page: Page = { tab, panel, label, close };
    if (id !== 'home') {
      item.append(tab);
      const section = document.createElement('small');
      section.textContent = panel.dataset.article
        ? 'Reading'
        : ['time', 'scale', 'views'].includes(id)
          ? 'View controls'
          : ['history', 'borders'].includes(id)
            ? 'Map'
            : ['daylight', 'echo', 'learn'].includes(id)
              ? 'Interactive'
              : 'Omnia';
      tab.append(section, label);
      const dismiss = document.createElement('button');
      dismiss.type = 'button';
      dismiss.dataset.close = id;
      dismiss.onclick = () => remove(id);
      dismiss.textContent = '×';
      item.append(dismiss);
      page.dismiss = dismiss;
      others.append(item);
    }
    pages.set(id, page);
    return page;
  }
  function rename(id: string, name: string) {
    const page = pages.get(id);
    if (!page) return;
    const short =
      id === 'time' || id === 'scale' ? name.replace(/ controls$/, '') : name.replace(/^The /, '');
    write(page.label, short);
    page.tab.title = name;
    page.tab.setAttribute('aria-label', name);
    if (page.dismiss) page.dismiss.setAttribute('aria-label', `Close ${name}`);
    if (host.hidden && selected === id) rest();
  }
  function open(id: string, name: string, panel: HTMLElement, close: () => void, focus = true) {
    if (!pages.has(id)) add(id, panel, close);
    rename(id, name);
    select(id, focus);
    if (id !== 'find' && !byId<HTMLInputElement>('find-words').value.trim()) remove('find');
  }
  others.addEventListener('keydown', (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    const ids = [...pages.keys()].filter((id) => id !== 'home');
    const current = event.target instanceof HTMLElement ? event.target.dataset.tab : undefined;
    if (!current) return;
    const index = ids.indexOf(current);
    const pos = {
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      ArrowUp: index - 1,
      ArrowDown: index + 1,
      Home: 0,
      End: ids.length - 1,
    }[event.key];
    if (event.key === 'Delete') remove(current);
    else if (pos !== undefined) pages.get(ids[(pos + ids.length) % ids.length] ?? '')?.tab.focus();
    else return;
    event.preventDefault();
  });
  tasks.onclick = () => showPages(Boolean(drawer.hidden));
  back.onclick = () => select(trail.pop() ?? 'home', true, true);
  expand.onclick = () => position.expand();
  menu.onclick = () => showOptions(Boolean(options.hidden));
  for (const button of layouts)
    button.onclick = () => {
      position.set(button.dataset.layout as Mode);
      showOptions(false);
      menu.focus();
    };
  document.addEventListener('pointerdown', ({ target }) => {
    if (!(target instanceof Node) || byId('page-handle').contains(target)) return;
    if (!options.hidden && !options.contains(target)) showOptions(false);
    if (!drawer.hidden && !drawer.contains(target)) showPages(false);
  });
  addEventListener('resize', () => {
    position.resize();
    layout(position.mode());
  });
  host.addEventListener('wheel', (event) => event.stopPropagation(), { passive: true });
  host.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.isComposing || event.altKey) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (!drawer.hidden) {
        showPages(false);
        tasks.focus();
      } else if (!options.hidden) {
        showOptions(false);
        menu.focus();
      } else if (selected === 'find') {
        if (!byId<HTMLInputElement>('find-words').value.trim()) remove('find');
        else back.click();
      } else minimise();
    }
    if (!['/', '?', 'k'].includes(event.key)) event.stopPropagation();
  });
  byId('page-close').onclick = minimise;
  resume.onclick = () => select(selected);
  open('home', panelEdition ? 'World' : 'Home', byId('home'), () => {}, false);
  if (innerHeight < 550 || (innerWidth >= STACK_AT && innerWidth < WIDE_AT && innerHeight < 650)) minimise();
  return {
    open,
    rename,
    minimise,
    beside(on: boolean) {
      position.beside(on);
      layout(position.mode());
    },
    full: position.readFull,
    remove,
    active,
    rest,
    has: (id: string) => pages.has(id),
  };
}

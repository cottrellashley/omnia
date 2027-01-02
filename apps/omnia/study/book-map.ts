// Only loaded in the assembled edition. The book owns the drawing, its time
// sheets, hit testing and responsive layout. We supply the contents of its leaf.
interface BookDrawing {
  el: HTMLElement;
  spot?: [number, number] | null;
  fit(): void;
  destroy(): void;
}
type BookMiniature = (at: unknown) => BookDrawing;
interface LeafSource {
  miniature: BookMiniature;
  fields: { key: string; name: string; hero: string; at: unknown }[];
  intro(): { id: string; title: string; back: boolean; field: string; question: string };
  first(key: string): { id: string; title: string } | undefined;
  link(to: string, title?: string): string;
  esc(text: string): string;
  path(): string[];
  visited(): string[];
  total: number;
  embedded: boolean;
}
declare global {
  interface Window {
    omniaBookMap: typeof joinBookMap;
  }
}
function joinBookMap(source: LeafSource) {
  const { fields, miniature, link, esc, first, intro: start } = source;
  const lookup = new Map(fields.map((field) => [field.key, field]));
  const region = (key: string) => `region-${key}`;
  function choices(key: string) {
    const idea = first(key);
    if (!idea) return '';
    return [
      link(region(key), 'Explore subjects'),
      link(idea.id, idea.title),
      key === 'physics' || key === 'earth' ? link('collision', 'Try a collision') : '',
      key === 'mathematics' ? link('plate-geometry', 'Geometry & topology') : '',
    ]
      .filter(Boolean)
      .join(' ');
  }
  function intro(figure: (name: string, size: string, leads: boolean) => string) {
    const entry = start();
    const field = lookup.get(entry.field);
    const steps = source.path().length;
    const links = [
      [region('physics'), 'Physics', 'Explore'],
      ['ideas', 'First ideas', `${fields.length} fields`],
      ['plates', 'Subject index', `${source.total} subjects`],
      ['my-path', 'My path', steps ? `${steps} steps` : 'Create →'],
    ];
    return [
      (field ? figure(field.hero, 'big', true) : '') +
        `<p class="lead">${entry.back ? 'Continue' : 'Try'} · ${esc(field?.name ?? '')}</p>
      <h2>${link(entry.id, entry.title)}</h2><p class="tell">${esc(entry.question)}</p>`,
      `<h3>Go deeper</h3><ol class="toc">${links
        .map(
          ([to, name, count]) => `<li><a href="#${to}"><span>${name}</span></a><i></i><b>${count}</b></li>`,
        )
        .join('')}</ol>`,
    ];
  }
  function leaf(next: { kind: string; field?: string; id?: string }, parts: string[]) {
    const field =
      next.kind === 'plate' ? next.field : ['inside', 'field'].includes(next.kind) ? next.id : undefined;
    const actions = field
      ? choices(field)
      : next.id === 'earth'
        ? link('collision', 'Why does a collision get hot?')
        : '';
    if (!actions) return parts;
    const result = parts.slice();
    const index = parts.length > 1 ? 1 : 0;
    result[index] = `<p class="lr-leaf">${actions}</p>${parts[index] ?? ''}`;
    return result;
  }
  function compact(key: string) {
    const actions = choices(key);
    return actions ? `<span class="lr-compact">${actions} ${link('map', 'All fields')}</span>` : '';
  }

  // Native miniatures have live sizing and disposal. Never stringify their
  // canvases. Use their own normalized spots for the optional route overlay.
  const locations = new Map<string, [number, number]>();
  function spot(key: string) {
    const cached = locations.get(key);
    if (cached) return cached;
    const field = lookup.get(key);
    if (!field) return;
    const drawing = miniature(field.at);
    try {
      const xy = drawing.spot;
      if (Array.isArray(xy) && xy.length === 2 && xy.every((n) => Number.isFinite(n) && n >= 0 && n <= 1)) {
        locations.set(key, xy);
        return xy;
      }
      return undefined;
    } finally {
      drawing.destroy();
    }
  }
  class BookInset extends HTMLElement {
    private observer?: ResizeObserver;
    private drawing?: BookDrawing;
    connectedCallback() {
      const key = this.dataset.here ?? '';
      const drawing = miniature((lookup.get(key) ?? fields[0])?.at);
      this.drawing = drawing;
      drawing.el.classList.add('om-native-picture');
      this.prepend(drawing.el);
      this.observer = new ResizeObserver(() => {
        if (this.offsetWidth) drawing.fit();
      });
      this.observer.observe(this);
    }
    disconnectedCallback() {
      this.observer?.disconnect();
      this.drawing?.destroy();
      this.drawing?.el.remove();
    }
  }
  customElements.define('omnia-inset', BookInset);
  function picture(here: string, mini: boolean) {
    const seen = new Set(source.visited());
    const path = source.path();
    const coordinates = path.map(spot);
    const roads = coordinates
      .map((to, i) => {
        const from = coordinates[i - 1];
        return from && to && from !== to
          ? `M${from[0] * 1000} ${from[1] * 610}L${to[0] * 1000} ${to[1] * 610}`
          : '';
      })
      .join('');
    const missing: string[] = [];
    const pins = fields
      .map(({ key, name }) => {
        const point = spot(key);
        const step = path.indexOf(key);
        const current = key === here;
        const known = seen.has(key) && !current;
        if (mini && (!point || (!current && !known && step < 0))) return '';
        const state = current ? ' aria-current="location"' : known ? ' data-visited="true"' : '';
        const attrs = `class="ka-land" data-field="${esc(key)}" href="#${esc(region(key))}" aria-label="${esc(name)}" title="${esc(name)}"${state}`;
        if (!point) {
          missing.push(`<li><a ${attrs}><span class="ka-name">${esc(name)}</span></a></li>`);
          return '';
        }
        const position = `style="left:${point[0] * 100}%;top:${point[1] * 100}%"`;
        const number = step < 0 ? '' : step + 1;
        if (mini) return `<span class="om-pin" ${position}${state}>${number}</span>`;
        return `<a ${attrs} ${position}><span class="om-pin" aria-hidden="true">${number}</span><span class="ka-name" hidden>${esc(name)}</span></a>`;
      })
      .join('');
    const list = missing.length
      ? `<ul class="om-unplaced" aria-label="More fields">${missing.join('')}</ul>`
      : '';
    return `<omnia-inset data-here="${esc(here)}">${roads ? `<svg aria-hidden="true" viewBox="0 0 1000 610" preserveAspectRatio="none"><path class="ka-journey" d="${roads}" stroke="#b4401f" stroke-width="6" stroke-dasharray="10 9" fill="none"/></svg>` : ''}${pins}</omnia-inset>${list}`;
  }
  return { start, intro, leaf, compact, region, picture };
}
window.omniaBookMap = joinBookMap;

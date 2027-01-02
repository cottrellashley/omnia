// The close-up shares its places and paths with the locator in the reader.
type FieldPlace = { id: string; title: string; href: string };
type FieldPoint = { id: string; x: number; y: number };
type FieldEdge = [string, string];
interface StudyField {
  key: string;
  name: string;
  color: string;
  subjects: (FieldPlace & { needs: string[]; live: boolean })[];
  first: FieldPlace & { subject: string };
  current: string;
  experiments: string[];
}
declare global {
  interface Window {
    omniaTrail(
      a: { x: number; y: number },
      b: { x: number; y: number },
      points: { x: number; y: number }[],
      height: number,
      world?: boolean,
    ): string;
    omniaField(args: StudyField): { html: string; inset: string; points: FieldPoint[]; edges: FieldEdge[] };
  }
}

(() => {
  // Positions in the 1000 × 610 sheet. Keep places fixed even as lessons
  // open or links change. The reader supplies every name and connection.
  const places: Record<string, [number, number]> = {
    'start-logic': [181, 102],
    reason: [243, 295],
    logic: [550, 70],
    sets: [634, 264],
    computability: [846, 136],
    categories: [819, 443],
    philmath: [411, 464],

    'start-mathematics': [414, 218],
    calculus: [421, 379],
    algebra: [186, 208],
    analysis: [560, 78],
    numbers: [125, 60],
    combinatorics: [861, 100],
    diffeq: [137, 373],
    geometry: [332, 67],
    probability: [663, 333],
    statistics: [674, 492],
    optimization: [262, 509],
    games: [833, 218],
    information: [876, 449],

    'start-physics': [364, 67],
    mechanics: [147, 183],
    collision: [262, 235],
    'kinetic-energy': [147, 280],
    'thermal-transfer': [752, 403],
    'light-time': [392, 298],
    waves: [371, 187],
    em: [607, 77],
    relativity: [857, 51],
    quantum: [616, 241],
    statmech: [328, 397],
    fluids: [129, 67],
    atoms: [594, 373],
    condensed: [115, 405],
    materials: [198, 528],
    instruments: [744, 509],
    stars: [462, 500],
    cosmology: [861, 362],
    fieldtheory: [852, 198],
    gravity: [645, 155],

    'start-computing': [592, 76],
    electronics: [317, 149],
    devices: [137, 339],
    chips: [133, 93],
    machines: [373, 312],
    algorithms: [650, 255],
    languages: [341, 485],
    systems: [573, 445],
    cryptography: [854, 171],
    learning: [132, 489],
    robots: [867, 502],
    qcomputing: [855, 352],

    'start-chemistry': [262, 113],
    physchem: [470, 266],
    inorganic: [754, 103],
    organic: [811, 409],
    analytical: [230, 445],

    'start-life': [855, 82],
    biochem: [138, 65],
    genetics: [380, 115],
    cells: [372, 297],
    biophysics: [171, 199],
    embryo: [116, 373],
    immunity: [218, 501],
    physiology: [592, 367],
    drugs: [643, 503],
    neuro: [454, 506],
    plants: [598, 199],
    evolution: [606, 63],
    behaviour: [839, 244],
    ecology: [857, 374],
    mathbio: [867, 508],

    'start-earth': [195, 113],
    rocks: [676, 235],
    deeptime: [831, 429],
    climate: [301, 324],
    oceans: [485, 477],
    planets: [833, 76],

    'start-psychology': [152, 240],
    perception: [271, 78],
    cognition: [572, 270],
    mathpsych: [602, 65],
    traits: [230, 451],
    childhood: [826, 149],
    social: [434, 401],
    clinical: [647, 470],
    consciousness: [856, 348],

    'start-language': [223, 119],
    speech: [727, 138],
    grammar: [416, 254],
    langmind: [211, 441],
    langchange: [774, 426],

    'start-economics': [172, 244],
    micro: [425, 258],
    macro: [604, 86],
    econometrics: [206, 440],
    behavioural: [291, 76],
    finance: [526, 465],
    publicecon: [796, 384],
    trade: [850, 159],

    'start-society': [498, 244],
    politics: [311, 93],
    ir: [687, 86],
    publiclaw: [153, 254],
    privatelaw: [226, 454],
    sociology: [488, 473],
    anthropology: [747, 423],
    religion: [853, 138],
    cities: [773, 268],

    'start-history': [487, 233],
    archaeology: [212, 163],
    prehistory: [184, 404],
    ancient: [472, 67],
    medieval: [784, 125],
    earlymodern: [838, 328],
    modern: [687, 479],
    histsci: [391, 463],

    'start-philosophy': [630, 308],
    metaphysics: [270, 90],
    philsci: [170, 273],
    philmind: [507, 162],
    ethics: [812, 76],
    polphil: [835, 235],
    aesthetics: [331, 447],
    thinkers: [728, 481],

    'start-arts': [513, 270],
    poetry: [175, 131],
    drama: [211, 302],
    novel: [287, 465],
    harmony: [535, 73],
    musichistory: [814, 127],
    painting: [570, 453],
    buildings: [834, 425],
    film: [789, 266],
  };

  const escapeText = (value: string) =>
    value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

  // On a narrow sheet, keep one copy of every link and recast the type
  // in two columns. The first idea leads straight to its subject.
  function narrowSheet(points: FieldPoint[], first: StudyField['first']) {
    const rest = points.filter((p) => p.id !== first.id && p.id !== first.subject).sort((a, b) => a.y - b.y);
    const tall = Math.ceil((rest.length + 1) / 2) + 1;
    const compact = [
      { id: first.id, x: 500, y: 88 },
      { id: first.subject, x: 245, y: 323 },
    ];
    rest.forEach(({ id }, i) => {
      compact.push({
        id,
        x: (i % 2 ? 235 : 766) + Math.round(20 * Math.sin(i * 3.7)),
        y: 325 + 253 * Math.floor((i + 1) / 2) + (i % 2 ? -12 : 12),
      });
    });
    return { points: compact, height: tall * 253 };
  }

  // A summit at every subject. Low contours enclose whole neighbourhoods.
  // Distort the ground between summits, leaving the actual markers in place.
  function relief(points: FieldPoint[], height: number) {
    const pitch = height === 610 ? 10 : 20;
    const spread = pitch * (points.length < 10 ? 13 : 9.6);
    const rows = Math.ceil(height / pitch) + 10;
    const cols = 1000 / pitch + 10;
    const land = new Float32Array(rows * cols);
    for (let j = 1; j < rows - 1; j++) {
      for (let i = 1; i < cols - 1; i++) {
        const u = i - 5,
          v = j - 5;
        const x =
          u + 1.6 * Math.sin(u * 0.3 + v * 0.19) + 0.6 * Math.cos(v * 0.58) + 0.3 * Math.sin(u * 1.2 + v);
        const y =
          v +
          2 * Math.cos(u * 0.16 - v * 0.09) +
          0.7 * Math.sin(u * 0.48 + v * 0.2) -
          0.36 * Math.cos(u + v * 0.83);
        let h = 0.12 * Math.sin(x * 0.1 + y * 0.07) + 0.09 * Math.cos(y * 0.25 - x * 0.21);
        for (const p of points) {
          const d = ((p.x - x * pitch) ** 2 + (p.y - y * pitch) ** 2) / spread ** 2;
          if (d < 6) h += Math.exp(-d);
        }
        land[j * cols + i] = h;
      }
    }

    // Walk the edges of each square in order. Adjacent squares share
    // crossings. Join them to make a single wash at each height.
    const lines: string[] = [];
    for (let level = 1; level <= 10; level++) {
      const h = level * 0.141;
      const next = new Map<number, number>();
      const crossings = new Map<number, string>();
      for (let j = 1; j < rows; j++) {
        for (let i = 1; i < cols; i++) {
          const k = j * cols + i;
          const a = land[k - cols - 1] ?? 0,
            b = land[k - cols] ?? 0,
            c = land[k] ?? 0,
            d = land[k - 1] ?? 0;
          if (h <= Math.min(a, b, c, d) || h > Math.max(a, b, c, d)) continue;
          const x = (i - 6) * pitch,
            y = (j - 6) * pitch;
          const entering: number[] = [],
            leaving: number[] = [];
          function edge(
            key: number,
            start: number,
            end: number,
            u: number,
            v: number,
            dx: number,
            dy: number,
          ) {
            if (Math.min(start, end) >= h || Math.max(start, end) < h) return;
            const t = (h - start) / (end - start);
            crossings.set(key, `${(u + dx * t).toFixed(1)} ${(v + dy * t).toFixed(1)}`);
            (start < end ? entering : leaving).push(key);
          }
          // Each grid point names its left (even) and upper (odd) edge.
          // Use the edge itself as the key so rounding can never join two loops.
          edge(2 * (k - cols), a, b, x, y, pitch, 0);
          edge(2 * k + 1, b, c, x + pitch, y, 0, pitch);
          edge(2 * k, c, d, x + pitch, y + pitch, -pitch, 0);
          edge(2 * (k - 1) + 1, d, a, x, y + pitch, 0, -pitch);
          entering.forEach((at, n) => {
            next.set(at, leaving[n] ?? at);
          });
        }
      }
      let path = '';
      for (const start of next.keys()) {
        let p = start;
        path += 'M';
        do {
          path += `${crossings.get(p)} `;
          const target = next.get(p);
          next.delete(p);
          p = target ?? start;
        } while (p !== start);
        path += 'Z';
      }
      if (path) lines.push(`<path d="${path}" stroke-opacity="${level % 3 ? 0.17 : 0.32}"/>`);
    }
    return lines.join('');
  }

  // Pick the shallowest curve that passes clear of other markers. A path
  // through a third summit would suggest a prerequisite the book never gave.
  window.omniaTrail = (a, b, points, height, world = false) => {
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const scale = height === 610 ? 1 : 2;
    let bend = 0,
      best = Infinity;
    for (const trial of [0.14, -0.14, 0.33, -0.33, 0.6, -0.6, 0.9, -0.9]) {
      let cost = Math.abs(trial);
      for (let n = 1; n < 16; n++) {
        const t = n / 16;
        const x = a.x + dx * t + 2 * t * (1 - t) * trial * dy;
        const y = a.y + dy * t - 2 * t * (1 - t) * trial * dx;
        if (x < 14 || x > 986 || y < 14 || y > height - 14) cost += 40;
        for (const p of points) {
          if (p === a || p === b) continue;
          const u = (x - p.x) / scale,
            v = (y - p.y) / scale;
          if (u * u + v * v < (world ? 54 : 38) ** 2) cost += 10;
          if (Math.abs(u) < 92 && v > 8 && v < (world ? 43 : 66)) cost += 0.8;
        }
      }
      if (cost < best) {
        bend = trial;
        best = cost;
      }
    }
    const x = Math.round((a.x + b.x) / 2 + bend * dy);
    const y = Math.round((a.y + b.y) / 2 - bend * dx);
    return `M${a.x} ${a.y} Q${x} ${y} ${b.x} ${b.y}`;
  };

  function terrain(points: FieldPoint[], height: number, edges: FieldEdge[], order: Map<string, number>) {
    const at = new Map(points.map((p) => [p.id, p]));
    const routes = edges.map(([from, to], i) => {
      const a = at.get(from),
        b = at.get(to);
      if (!a || !b) return '';
      const route = window.omniaTrail(a, b, points, height);
      return `<g class="kf-trail kf-way-${order.get(from)} kf-way-${order.get(to)}${i === 0 ? ' kf-start' : ''}"><path d="${route}"/><path d="${route}"/></g>`;
    });
    return `<svg class="kf-${height === 610 ? 'wide' : 'tall'}" preserveAspectRatio="none" viewBox="0 0 1000 ${height}" aria-hidden="true">
      <g class="kf-hills">${relief(points, height)}</g>${routes.join('')}
    </svg>`;
  }

  const flags = {
    first: '<path d="M-7 12V-15M-7-12C0-19 6-6 15-12L12-6L15-1C5 5 1-7-7-1Z"/><path d="M-15 13Q-7 8 1 13Z"/>',
    live: '<path d="M-15-10Q-7-12 0-7Q7-12 15-10V10Q7 8 0 13Q-7 8-15 10Z"/><path d="M0-7V13M-11-5L-4-3M-11 0L-4 2M4-3L11-5M4 2L11 0"/>',
    outline:
      '<path d="M0-11L9 0L0 11L-9 0ZM-14 0H-9M9 0H14M0-15V-11M0 11V15"/><path d="M0-4L3.5 0L0 4L-3.5 0Z"/>',
  };

  window.omniaField = ({ key, name, color, subjects, experiments, first, current }) => {
    const all = [{ ...first, live: false, needs: [] }, ...subjects];
    const points = all.map(({ id }, i) => {
      const [x, y] = places[i ? id : `start-${key}`] ?? [130 + (i % 4) * 245, 70 + Math.floor(i / 4) * 143];
      return { id, x, y };
    });
    const local = new Map(subjects.map((s) => [s.id, s.title]));
    const edges: FieldEdge[] = [[first.id, first.subject]];
    for (const subject of subjects) {
      for (const id of subject.needs) if (local.has(id)) edges.push([id, subject.id]);
    }
    const small = narrowSheet(points, first);
    const positions = new Map(small.points.map((p) => [p.id, p]));
    const order = new Map(points.map((p, i) => [p.id, i]));
    const list = new Intl.ListFormat('en');
    const links = all.map(({ id, href, title, live, needs }, i) => {
      const normal = points[i];
      const phone = positions.get(id);
      if (!normal || !phone) return '';
      const type = i === 0 ? 'first' : live ? 'live' : 'outline';
      const experiment = experiments.includes(id);
      const tag = experiment ? 'Experiment' : i === 0 ? 'First idea' : live ? 'Lesson map' : 'Outline';
      const style = `--x:${normal.x / 10}%;--y:${normal.y / 6.1}%;--mx:${phone.x / 10}%;--my:${(phone.y * 100) / small.height}%`;
      const before = needs.flatMap((n) => local.get(n) ?? []);
      const note = before.length ? `Builds on ${escapeText(list.format(before))}.` : '';
      return `<a class="kf-node kf-${experiment ? 'experiment' : type} kf-point-${i}"${note ? ` title="${note}"` : ''} href="${escapeText(href)}" style="${style}" aria-label="${escapeText(title)}, ${tag}"${current === id ? ' aria-current="location"' : ''}>
        <svg viewBox="-20 -20 40 40" aria-hidden="true">${flags[experiment ? 'live' : type]}</svg>
        ${type === 'outline' && !experiment ? '' : `<small>${tag}</small>`}<span>${escapeText(title)}</span>
      </a>`;
    });
    // Give the keyboard and pointer the same way to trace a connection.
    const trace = points
      .map((_, i) => `.kf-map:has(.kf-point-${i}:is(:hover,:focus-visible)) .kf-way-${i}`)
      .join(',');
    const inset = terrain(points, 610, edges, order);
    const html = `<nav class="kf-map" aria-label="${escapeText(name)} subjects" style="--field:${escapeText(color)};--rows:${small.height / 253}">
      <style>${trace}{--route:var(--rubric);--width:3;--dash:6 4;opacity:1}</style>
      ${inset}
      ${terrain(small.points, small.height, edges, order)}
      ${links.join('')}
    </nav>`;
    return { html, inset, points, edges };
  };
})();

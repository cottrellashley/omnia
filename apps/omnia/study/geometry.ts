// Each lesson uses the same controls, progress and disposal hooks as the other plates.
(() => {
  type Point = readonly [number, number];
  type Value = number | string;
  type Action = () => void;
  type Control<T> = { readonly value: T; on(listener: (value: T) => void): void };
  type Slider = Control<number> & {
    set(value: number): void;
    setRange(min: number, max: number, step: number): void;
  };
  type Format = (n: number) => string;
  type FigureKit = {
    card(): { controls: HTMLElement; stage: HTMLElement; readout: HTMLElement };
    readout(host: HTMLElement): { set(key: string, label: string, value: Value): void };
    slider(
      host: HTMLElement,
      options: { label: string; min: number; max: number; value: number; step: number; fmt: Format },
    ): Slider;
    select(
      host: HTMLElement,
      options: { label: string; options: { label: string; value: string }[]; value: string },
    ): Control<string>;
    button(host: HTMLElement, label: string, action: Action): HTMLButtonElement;
  };
  type Figure = { title: string; mount(root: HTMLElement, options: unknown, kit: FigureKit): void };
  // This file is appended to the plate's simulation kit after stripping types.
  const TS = (window as typeof window & { TS: { sim(name: string, definition: Figure): void } }).TS;
  const { sin, cos, PI, sqrt, hypot } = Math;
  const rad = PI / 180;
  const polar = ([x, y]: Point, r: number, a: number): Point => [x + r * cos(a), y - r * sin(a)];
  const ratio = (n: number) => (n % 2 === 0 ? String(n / 2) : `${n}/2`);

  function makePanel(title: string, kit: FigureKit) {
    const card = kit.card();
    const read = kit.readout(card.readout);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 440 224');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', title);
    svg.style.cssText = 'display:block;width:100%;height:auto;max-width:590px;margin:auto';
    card.stage.append(svg);
    card.readout.setAttribute('aria-live', 'polite');
    const controls: (Control<number> | Control<string>)[] = [];
    function range(label: string, min: number, max: number, value: number, step = 1, fmt: Format = String) {
      const ctl = kit.slider(card.controls, { label, min, max, value, step, fmt });
      controls.push(ctl);
      return ctl;
    }
    function choose(label: string, labels: string[], index = 0) {
      const options = labels.map((label, value) => ({ label, value: String(value) }));
      const ctl = kit.select(card.controls, { label, options, value: String(index) });
      controls.push(ctl);
      return () => Number(ctl.value);
    }
    function button(label: string, action: Action) {
      return kit.button(card.controls, label, action);
    }
    const show = (key: string, value: Value) => read.set(key, key, value);
    function element(tag: string, attrs: Record<string, Value>, text?: string) {
      const el = document.createElementNS(svg.namespaceURI, tag);
      for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
      if (text !== undefined) el.textContent = text;
      svg.append(el);
    }
    const ink = 'var(--ink)',
      rule = 'var(--rule-2)',
      a = 'var(--s1)',
      b = 'var(--s2)';
    const line = (pts: Point[], stroke = ink, width = 2, dash = 'none') =>
      element('polyline', {
        points: pts.join(' '),
        fill: 'none',
        stroke,
        'stroke-width': width,
        'stroke-dasharray': dash,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      });
    const circle = ([cx, cy]: Point, r: number, stroke = ink, fill = 'none', width = 2) =>
      element('circle', { cx, cy, r, stroke, fill, 'stroke-width': width });
    const dot = (p: Point, fill = ink, r = 4) => circle(p, r, fill, fill, 0);
    const label = ([x, y]: Point, text: string, fill = ink, size = 17) =>
      element(
        'text',
        { x, y, fill, 'font-size': size, 'text-anchor': 'middle', 'font-family': 'var(--f-ui)' },
        text,
      );
    function arrow(p: Point, q: Point, color: string, width = 3) {
      const angle = Math.atan2(q[1] - p[1], p[0] - q[0]);
      line([p, q], color, width);
      line([polar(q, 9, angle - 0.5), q, polar(q, 9, angle + 0.5)], color, width);
    }
    function watch(render: Action) {
      function draw() {
        svg.replaceChildren();
        render();
      }
      for (const ctl of controls) ctl.on(draw);
      draw();
    }
    return { range, choose, button, show, element, line, circle, dot, label, arrow, ink, rule, a, b, watch };
  }

  function simulation(name: string, title: string, setup: (panel: ReturnType<typeof makePanel>) => Action) {
    TS.sim(name, {
      title,
      mount(_root, _opts, kit) {
        const panel = makePanel(title, kit);
        panel.watch(setup(panel));
      },
    });
  }

  simulation(
    'tile-homology',
    'What survives a filling?',
    ({ range, element, line, dot, label, show, rule, a, b }) => {
      const count = range('Faces filled', 0, 2, 1);
      const left: Point = [46, 110],
        top: Point = [150, 28],
        right: Point = [254, 110],
        bottom: Point = [150, 192];
      const faces: [Point, Point, Point][] = [
        [left, top, bottom],
        [right, top, bottom],
      ];
      return () => {
        const n = count.value;
        for (const [i, triangle] of faces.entries()) {
          const filled = i < n;
          if (filled) element('polygon', { points: triangle.join(' '), fill: a, opacity: 0.14 });
          line([...triangle, triangle[0]], filled ? a : b, 3);
          label([i ? 189 : 111, 116], filled ? 'face' : 'hole', filled ? a : b);
        }
        if (n === 2) {
          line([top, bottom], 'var(--panel)', 4);
          line([top, bottom], rule, 2, '5 5');
        }
        for (const p of [left, top, right, bottom]) dot(p);
        label([348, 59], '4 vertices');
        label([348, 92], '5 edges');
        label([348, 125], n + (n === 1 ? ' face' : ' faces'));
        label([348, 174], `β₁ = ${2 - n}`, b, 23);
        show('Cycles', '2 independent');
        show('Boundaries', `${String(n)} independent`);
        show('Euler characteristic', String(n - 1));
      };
    },
  );

  simulation(
    'tile-riemannian',
    'Two ways across a sphere',
    ({ range, circle, line, dot, label, show, rule, a, b }) => {
      const lat = range('Latitude', 0, 75, 35, 5, (n) => `${n}°`);
      const gap = range('Longitude gap', 15, 165, 135, 5, (n) => `${n}°`);
      const sample = (fn: (t: number) => Point) => Array.from({ length: 81 }, (_, i) => fn(i / 80));
      const project = (x: number, y: number): Point => [115 + 99 * x, 111 - 99 * y];
      const onSphere = (f: number, l: number) => project(cos(f) * sin(l), sin(f));
      return () => {
        const f = lat.value * rad,
          g = gap.value * rad;
        const x = cos(f) * sin(g / 2),
          y = sin(f),
          z = cos(f) * cos(g / 2);
        const distance = f === 0 ? g : 2 * Math.asin(x),
          parallel = g * cos(f);
        circle([115, 111], 99, rule);
        for (let i = -2; i <= 2; i++) {
          line(
            sample((t) => onSphere((i * PI) / 6, PI * (t - 0.5))),
            rule,
            1,
          );
          line(
            sample((t) => onSphere(PI * (t - 0.5), (i * PI) / 6)),
            rule,
            1,
          );
        }
        line(
          sample((t) => onSphere(f, g * (t - 0.5))),
          a,
          5,
          '6 5',
        );
        // Normalising the chord traces the unique shorter arc for non-antipodal endpoints.
        line(
          sample((t) => {
            const u = x * (2 * t - 1),
              norm = hypot(u, y, z);
            return project(u / norm, y / norm);
          }),
          b,
          2.5,
        );
        dot(project(-x, y));
        dot(project(x, y));
        label([325, 54], 'Along the parallel', a);
        label([325, 83], `${parallel.toFixed(3)} R`, a, 22);
        label([325, 142], 'Great circle', b);
        label([325, 171], `${distance.toFixed(3)} R`, b, 22);
        show('Distance saved', `${(parallel - distance).toFixed(3)} R`);
        show('Shorter by', `${(100 * (1 - distance / parallel)).toFixed(1)}%`);
      };
    },
  );

  simulation(
    'tile-representations',
    'A ladder of states',
    ({ range, button, line, dot, label, show, ink, rule, a, b }) => {
      const twice = range('Spin j', 0, 6, 3, 1, ratio);
      const rung = range('Steps above bottom', 0, 3, 1);
      twice.on((n) => rung.setRange(0, n, 1));
      const lower = button('Lower', () => rung.set(rung.value - 1));
      const raise = button('Raise', () => rung.set(rung.value + 1));
      return () => {
        const n = twice.value,
          r = rung.value;
        lower.disabled = r === 0;
        raise.disabled = r === n;
        for (let i = 0; i <= n; i++) {
          const y = 112 + (n / 2 - i) * 29,
            current = i === r;
          line(
            [
              [91, y],
              [212, y],
            ],
            current ? a : rule,
            current ? 4 : 2,
          );
          label([50, y + 6], ratio(2 * i - n), current ? a : ink);
          if (current) dot([151, y], a, 7);
        }
        label([320, 57], 'Next step up');
        label([320, 99], `× ${sqrt((n - r) * (r + 1)).toFixed(3)}`, a, 24);
        label([320, 147], 'Next step down');
        label([320, 189], `× ${sqrt(r * (n - r + 1)).toFixed(3)}`, b, 24);
        show('Dimension', n + 1);
        show('Weight m', ratio(2 * r - n));
        show('Casimir j(j + 1)', (n * (n + 2)) / 4);
      };
    },
  );

  simulation(
    'tile-covering-groups',
    'One rotation, two lifts',
    ({ range, button, circle, dot, line, arrow, label, show, rule, a, b }) => {
      const degrees = range('Rotation', 0, 720, 360, 5, (v) => `${v}°`);
      for (const n of [0, 360, 720]) button(`${n}°`, () => degrees.set(n));
      return () => {
        const angle = degrees.value * rad;
        for (const [x, t, color, title] of [
          [110, angle, a, 'Rotated vector'],
          [330, angle / 2, b, 'Lift in SU(2)'],
        ] as const) {
          const centre: Point = [x, 103];
          circle(centre, 75, rule);
          line(
            [
              [x - 75, 103],
              [x + 75, 103],
            ],
            rule,
            1,
          );
          line(
            [
              [x, 28],
              [x, 178],
            ],
            rule,
            1,
          );
          dot(centre);
          arrow(centre, polar(centre, 75, t), color);
          label([x, 209], title, color);
        }
        label([426, 108], '+I', b);
        label([232, 108], '−I', b);
        show('Angle on lift', `${degrees.value / 2}°`);
        show('Vector returned', degrees.value % 360 ? 'no' : 'yes');
        show('Lift returned', degrees.value % 720 ? 'no' : 'yes');
      };
    },
  );

  simulation(
    'tile-root-systems',
    'A pair of simple roots',
    ({ choose, range, line, dot, circle, arrow, label, show, rule, a, b }) => {
      const name = choose('System', ['A₁ × A₁', 'A₂', 'B₂', 'G₂'], 1);
      const turn = range('Rotate the basis and roots', 0, 360, 0, 15, (d) => `${d}°`);
      return () => {
        const m = name(),
          count = [4, 6, 8, 12][m] ?? 4,
          angle = PI - (2 * PI) / count;
        const centre: Point = [109, 111],
          offset = turn.value * rad;
        const radius = (i: number) => (i % 2 ? 90 : 90 / sqrt(m || 1));
        circle(centre, 90, rule, 'none', 1);
        for (let i = 0; i < count; i++) {
          const q = polar(centre, radius(i), offset + (i * 2 * PI) / count);
          if (i === 0 || i === count / 2 - 1) arrow(centre, q, i ? b : a);
          else {
            line([centre, q], rule, 1.5);
            dot(q, rule, 3);
          }
        }
        dot(centre);
        label([319, 44], 'Dynkin diagram');
        for (let i = 0; i < m; i++) {
          const y = 91 + 7 * (i - (m - 1) / 2);
          line([
            [277, y],
            [361, y],
          ]);
        }
        if (m > 1)
          line([
            [327, 76],
            [311, 91],
            [327, 106],
          ]);
        for (const [x, color, letter] of [
          [266, a, 'α'],
          [372, b, 'β'],
        ] as const) {
          circle([x, 91], 12, color, 'var(--panel)', 3);
          label([x, 130], letter, color, 22);
        }
        label([319, 182], `${Math.round(angle / rad)}° apart`, undefined, 21);
        show('Roots', count);
        show('Squared length ratio', m || 1);
        show('Cartan rows', `[2, ${-m}]  [${m ? '−1' : '0'}, 2]`);
      };
    },
  );

  simulation('tile-index-theorem', 'Paired spectra', ({ range, line, dot, label, show, rule, a, b }) => {
    const s = range('Second singular value', 0, 1, 0.5, 0.05, (n) => n.toFixed(2));
    const t = range('Heat time', 0.1, 8, 2, 0.1, (n) => n.toFixed(1));
    return () => {
      const v = s.value * s.value;
      const right = Math.exp(-t.value) + Math.exp(-t.value * v);
      label([99, 22], 'D†D on 3 inputs', a);
      label([341, 22], 'DD† on 2 outputs', b);
      // Keep a separate row per mode even as two eigenvalues coincide.
      for (const [i, eigen] of [1, v, 0].entries()) {
        const y = 54 + i * 57;
        label([220, y + 6], `λ = ${Number(eigen.toFixed(4))}`);
        const length = 89 * Math.exp(-t.value * eigen);
        for (const [x, direction, color] of [
          [118, -1, a],
          [322, 1, b],
        ] as const) {
          if (direction === 1 && i === 2) continue;
          line(
            [
              [x, y],
              [x + direction * length, y],
            ],
            color,
            5,
          );
          dot([x, y], color, 6);
        }
        if (i < 2) {
          line(
            [
              [127, y],
              [157, y],
            ],
            rule,
            1.3,
            '4 4',
          );
          line(
            [
              [283, y],
              [313, y],
            ],
            rule,
            1.3,
            '4 4',
          );
        } else label([341, y + 6], 'unpaired');
      }
      label([97, 211], (1 + right).toFixed(3), a);
      label([345, 211], right.toFixed(3), b);
      show('Zero modes', s.value === 0 ? '2 and 1' : '1 and 0');
      show('Middle eigenvalue', v);
      show('Trace difference', '1');
    };
  });

  simulation(
    'tile-spin-structures',
    'Signs on a flat torus',
    ({ choose, range, line, dot, arrow, label, show, rule, a, b }) => {
      const along = choose('Horizontal seam', ['Periodic', 'Antiperiodic'], 1);
      const up = choose('Vertical seam', ['Periodic', 'Antiperiodic']);
      const n = range('Horizontal turns', 0, 3, 1);
      const m = range('Vertical turns', 0, 3, 1);
      return () => {
        const sign = (bit: number) => (bit ? '−' : '+');
        line(
          [
            [47, 32],
            [205, 32],
            [205, 190],
            [47, 190],
            [47, 32],
          ],
          rule,
        );
        for (const x of [47, 205]) {
          arrow([x, 137], [x, 85], a);
          label([x === 47 ? 25 : 227, 117], sign(along()), a, 24);
        }
        for (const y of [32, 190]) {
          arrow([100, y], [152, y], b);
          label([126, y === 32 ? 22 : 216], sign(up()), b, 24);
        }
        // Draw successive pieces of a straight path in the quotient square.
        const x0 = 0.13,
          y0 = 0.21,
          cuts = [0, 1];
        for (const [z, d] of [
          [x0, n.value],
          [y0, m.value],
        ] as const) {
          for (let i = 1; i <= d; i++) cuts.push((i - z) / d);
        }
        cuts.sort((u, v) => u - v);
        let start = 0;
        for (const end of cuts.slice(1)) {
          const mid = (start + end) / 2;
          const wrap = (z: number, d: number, t: number) => z + d * t - Math.floor(z + d * mid);
          const path = (t: number): Point => [
            47 + 158 * wrap(x0, n.value, t),
            190 - 158 * wrap(y0, m.value, t),
          ];
          line([path(start), path(end)], undefined, 2.2);
          start = end;
        }
        dot([47 + 158 * x0, 190 - 158 * y0], undefined, 5);
        const flips = n.value * along() + m.value * up();
        label([334, 72], 'Returned spinor');
        label([334, 134], `${sign(flips % 2)}ψ`, flips % 2 ? a : b, 44);
        show('Sign changes', flips);
        show('Return', flips % 2 ? 'Opposite sign' : 'Same sign');
        show('Constant nonzero spinor', along() || up() ? 'No' : 'Allowed');
      };
    },
  );
})();

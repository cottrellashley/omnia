// Two starting questions share a calculation, a check and a page. Only this figure has a clock.
type EnergyExample = 'impact' | 'brakes';
declare global {
  interface Window {
    impactPreview(): string;
    brakeHeating?: number;
    omniaEnergy(host: HTMLElement, entry: EnergyExample): () => void;
  }
}

(() => {
  const repeat = (n: number, draw: (i: number) => string) =>
    Array.from({ length: n }, (_, i) => draw(i)).join('');
  const clip = (n: number) => Math.max(0, Math.min(1, n));
  const point = (angle: number, radius: number) =>
    [Math.cos(angle) * radius, Math.sin(angle) * radius].map((v) => v.toFixed(1)).join(' ');
  // Fixed marks so scrubbing back to the same instant gives the same drawing.
  const grain = (i: number) => {
    const n = Math.sin((i + 1) * 47.678) * 57531;
    return n - Math.floor(n);
  };
  function get<T extends Element = HTMLElement>(parent: Element, selector: string) {
    const node = parent.querySelector<T>(selector);
    if (!node) throw new Error(`Missing energy figure element ${selector}`);
    return node;
  }

  // A disc of broken crust. Each fault follows a wandering line with finer branches.
  function rock() {
    const faults = repeat(33, (i) => {
      let x = 200 * grain(i) - 100;
      let y = 200 * grain(i + 82) - 100;
      let d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
      let a = i * 2.4;
      for (let j = 0; j < 15; j++) {
        a += 2.8 * (grain(i * 91 + j) - 0.5);
        x += 4.8 * Math.cos(a);
        y += 4.8 * Math.sin(a);
        d += `L${x.toFixed(1)} ${y.toFixed(1)}`;
        if (j % 4 === 0)
          d += `l${point(a + 1.5, 7)} l${point(a + 2.1, 5)} m${point(a + 2.1, -5)} m${point(a + 1.5, -7)}`;
      }
      return `<path d="${d}" opacity="${0.35 + 0.65 * grain(i + 72)}"/>`;
    });
    const grit = (offset: number, size: number) =>
      repeat(430, (i) => {
        const x = (200 * grain(offset + i) - 100).toFixed(1);
        const y = (200 * grain(offset + 557 + i) - 100).toFixed(1);
        return `M${x} ${y}l${point(i, size * grain(i) + 0.2)}`;
      });
    return `<radialGradient id="ke-rock" cx=".13" cy=".19" r=".81">
      <stop stop-color="#ffe5a0"/><stop offset=".16" stop-color="#f69552"/><stop offset=".42" stop-color="#ad4c35"/>
      <stop offset=".73" stop-color="#4d2931"/><stop offset="1" stop-color="#160f1d"/></radialGradient>
      <radialGradient id="ke-edge" cx=".6" cy=".66" r=".7">
      <stop stop-color="#120f20" stop-opacity=".6"/><stop offset=".77" stop-color="#290920" stop-opacity=".08"/>
      <stop offset=".91" stop-color="#ffae51" stop-opacity=".16"/><stop offset="1" stop-color="#ffecbf"/></radialGradient>
      <clipPath id="ke-disc"><circle r="100"/></clipPath>
      <g id="ke-faults" fill="none">${faults}</g>
      <g id="ke-world" clip-path="url(#ke-disc)">
        <circle r="100" fill="url(#ke-rock)"/>
        <g fill="#321b26" opacity=".27">${repeat(170, (i) => `<path transform="translate(${grain(i + 52) * 200 - 100},${grain(i + 45) * 200 - 100}) rotate(${i * 134}) scale(${grain(i + 902) * 1.7})" d="M-8 -2L-2 -4L1 -3L2 -5L7 -3L6 -1L4 0L6 2L2 1L1 3L-2 4L-4 2Z"/>`)}</g>
        <path d="${grit(100, 4)}" stroke="#2a1524" stroke-width="1.3" opacity=".43"/>
        <path d="${grit(1130, 2)}" stroke="#ffad59" stroke-width=".65" opacity=".65"/>
        <use href="#ke-faults" stroke="#ff5623" stroke-width="3.3" opacity=".53"/>
        <use href="#ke-faults" stroke="#ffaf46" stroke-width="1.15"/>
        <use href="#ke-faults" stroke="#fff1aa" stroke-width=".39"/>
        <circle r="100" fill="url(#ke-edge)"/>
        <circle r="99.7" fill="none" stroke="#ffc478" stroke-width=".75"/>
      </g>`;
  }

  function impact() {
    return `<defs>${rock()}
      <radialGradient id="ke-sky" cx=".67" cy=".66" r=".72">
        <stop stop-color="#833534"/><stop offset=".5" stop-color="#2e2433"/><stop offset="1" stop-color="#091728"/></radialGradient>
      <radialGradient id="ke-flare">
        <stop stop-color="#ffffea"/><stop offset=".15" stop-color="#fff09c"/><stop offset=".36" stop-color="#ffae41" stop-opacity=".9"/>
        <stop offset=".68" stop-color="#ff5013" stop-opacity=".47"/><stop offset="1" stop-color="#ed300a" stop-opacity="0"/></radialGradient>
      </defs>
      <rect width="640" height="260" fill="url(#ke-sky)"/>
      <g fill="#ffefdb">${repeat(195, (i) => `<circle cx="${grain(i) * 640}" cy="${grain(i + 217) * 260}" r="${0.25 + grain(i + 32) ** 5 * 1.3}" opacity="${grain(i + 3) * 0.8 + 0.2}"/>`)}
        <path d="M261 21l1 6 6 1-6 1-1 6-1-6-6-1 6-1ZM573 12l1 5 5 1-5 1-1 5-1-5-5-1 5-1Z"/></g>
      <g fill="none" stroke="#ffba75">
        <circle cx="518" cy="214" r="195" opacity=".27" stroke-width="5"/>
        <circle cx="518" cy="214" r="201" opacity=".3"/>
        <path d="M-1 68Q130 64 350 119" stroke-dasharray="4 6"/>
      </g>
      <g data-arrow stroke="#ffd391" stroke-width="2.5" fill="none" stroke-linejoin="round">
        <path d="M0 0H100M88 -7L100 0 88 7"/></g>
      <g data-body><use href="#ke-world"/></g>
      <use href="#ke-world" transform="translate(518 214) scale(1.93)"/>
      <g data-splash transform="translate(350 119)">
        <circle data-fire r="133" fill="url(#ke-flare)"/>
        <g data-fragments fill="#ffde8a">${repeat(64, (i) => `<path d="M-2 0L1 -1L2 1L0 1.4Z" fill="${i % 3 ? '#ffdc8e' : '#ff7946'}"/>`)}</g>
      </g>
      <g class="ke-letter" fill="#fff3db">
        <g data-approach><path d="M95 136V178H41" stroke="#ffe8b4" fill="none"/>
          <text x="40" y="208">Incoming body</text></g>
        <g data-ejecta><path d="M240 119L175 178H41" stroke="#ffe8b4" fill="none"/>
          <text x="40" y="208">Hot debris</text></g>
        <text x="480" y="218" text-anchor="middle">Young Earth</text>
      </g>`;
  }

  function brakes() {
    // Follow the front hub. The road and tyre meet at the same speed.
    const wheel = repeat(
      18,
      (i) =>
        `<path transform="rotate(${20 * i})" d="M-9 -11L21 -89M9 -11L-21 -89" fill="none" stroke="#253b47" stroke-width="1.2"/>`,
    );
    const teeth = repeat(
      16,
      (i) => `<path transform="rotate(${22.5 * i})" d="M-1 -24H1" stroke-width="3" stroke="#e1e7dd"/>`,
    );
    return `<defs>
      <linearGradient id="ke-dawn" x2="0" y2="1">
        <stop stop-color="#a4c9d1"/><stop offset=".7" stop-color="#ffedc9"/></linearGradient>
      <radialGradient id="ke-bright">
        <stop stop-color="#fff991"/><stop offset=".31" stop-color="#ff9d29" stop-opacity=".9"/>
        <stop offset="1" stop-color="#ff6203" stop-opacity="0"/></radialGradient>
      <pattern id="ke-stones" width="130" height="30" patternUnits="userSpaceOnUse">
        <path d="M1 6h26m14 7h48m12 -6h15M2 19h18m60 1h36" stroke="#645446" opacity=".63"/>
      </pattern>
      <path id="ke-tubes" d="M-20 143L145 -22M-12 14L139 -39M145 -12Q168 80 199 125Q203 131 217 131"/>
      </defs>
      <rect width="640" height="260" fill="url(#ke-dawn)"/>
      <circle cx="541" cy="78" r="41" fill="#fff5cf"/>
      <path d="M0 161L79 91L146 121L250 56L351 135L463 92L488 108L556 70L578 89L605 74L640 91V222H0Z" fill="#8aa6aa"/>
      <path d="M493 107L556 70L578 89L555 80L545 92L545 84L517 101L525 93Z M44 122L79 91L112 107L79 100L74 109L72 105Z" fill="#fcf1db"/>
      <path d="M0 135Q53 123 132 159T253 150Q346 98 437 142T640 110V238H0Z" fill="#5d8382"/>
      <path d="M0 155Q106 200 202 163T398 173T640 146V239H0Z" fill="#365c62"/>
      <g fill="#254854">${repeat(65, (i) => `<path transform="translate(${i * 10},228) scale(${0.35 + grain(i) * 0.85})" d="M-17 0L-4 -17L-14 -14L-3 -36L-9 -31L0 -59L11 -31L4 -35L14 -15L4 -19L15 0Z"/>`)}</g>
      <path d="M0 211L240 226L640 207V240H0Z" fill="#c4ad7c"/>
      <path d="M0 224H640V260H0Z" fill="#ead6ad"/>
      <rect data-road y="235" width="770" height="25" fill="url(#ke-stones)"/>
      <path d="M0 234H640" stroke="#374750" stroke-width="2"/>
      <ellipse cx="218" cy="235" rx="108" ry="3.2" fill="#382c26" opacity=".4"/>
      <g transform="translate(217 131)">
        <g data-wheel>
          <circle r="96.5" stroke="#192b38" stroke-width="13" fill="none"/>
          <circle r="101" stroke="#c4c1a9" stroke-width="1.3" stroke-dasharray="4 7" fill="none" opacity=".68"/>
          <circle r="95" stroke="#cf9766" stroke-width="3" fill="none"/>
          <circle r="90" stroke="#5b6667" stroke-width="6" fill="none"/>
          <circle r="91" stroke="#e0e6e3" stroke-width="3" fill="none"/>
          ${wheel}
          <path d="M-56 53L-37 68" stroke="#172d3a" stroke-width="9"/><path d="M-56 53L-37 68" stroke="#ffb44c" stroke-width="6"/>
          <path d="M85 23L73 20" stroke="#1a2735" stroke-width="3"/>
          <circle r="25" fill="#768a8a" stroke="#1d3543" stroke-width="2"/>
          <circle r="19" fill="none" stroke="#314950" stroke-width="7" stroke-dasharray="9 3"/>${teeth}
        </g>
        <circle data-rim r="91" fill="none" stroke="#ed6626" stroke-width="5"/>
      </g>
      <g fill="none" stroke-linejoin="round">
        <use href="#ke-tubes" stroke="#182d3a" stroke-width="19"/>
        <use href="#ke-tubes" stroke="#126598" stroke-width="14"/>
        <use href="#ke-tubes" stroke="#70c7d3" stroke-width="3" transform="translate(0 -4)"/>
        <path d="M153 -6L159 17M173 64L182 87" stroke="#ffcf69" stroke-width="15"/>
        <path d="M119 -5Q83 53 165 21" stroke="#253540" stroke-width="3"/>
      </g>
      <circle cx="217" cy="131" r="12" fill="#172c40"/><circle cx="217" cy="131" r="7.5" fill="#ccd8ce"/>
      <path d="M212 131H222" stroke="#153a53" stroke-width="3"/>
      <g data-pad transform="rotate(-24 180 48)">
        <path d="M165 43L166 3L175 -2L186 2L185 43" fill="#ecdfb8" stroke="#203440" stroke-width="4"/>
        <rect x="161" y="39" width="34" height="15" rx="4" fill="#203440"/>
        <path d="M166 51H190" stroke="#ffb053" stroke-width="3.5"/>
        <circle cx="175" cy="11" r="7" fill="#657079" stroke="#162c39" stroke-width="2"/>
      </g>
      <g data-warm><circle cx="180" cy="48" r="50" fill="url(#ke-bright)"/>
        <path d="M145 78Q166 52 194 41" stroke="#ffcb65" stroke-width="4" fill="none"/></g>
      <g class="ke-letter" fill="#142f40">
        <path d="M190 44L323 22H355M307 110L348 84H383" fill="none" stroke="#142f40" stroke-width="1.7"/>
        <circle cx="190" cy="44" r="3.8"/><circle cx="307" cy="110" r="3.8"/>
        <text x="364" y="30">Brake pad</text><text x="392" y="92">Rim</text>
      </g>`;
  }

  type Settings = { mass: number; speed: number; heat: number };
  const start = {
    impact: { mass: 6, speed: 10, heat: 50 },
    brakes: { mass: 80, speed: 5, heat: 90 },
  };

  // Reuse the lesson drawing for the way into it on Home.
  window.impactPreview = () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 640 260');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = impact();
    movement(svg, 'impact')(0.24, start.impact);
    return svg.outerHTML;
  };
  function movement(scene: SVGSVGElement, entry: EnergyExample) {
    if (entry === 'brakes') {
      const wheel = get(scene, '[data-wheel]');
      const road = get(scene, '[data-road]');
      const warm = get(scene, '[data-warm]');
      const rim = get(scene, '[data-rim]');
      return (t: number, { speed, heat }: Settings) => {
        // Integrating v(t) = v₀ (1 − t) gives this travel. Wheel angle = distance / radius.
        const travel = speed * 135 * t * (2 - t);
        const lost = 1 - (1 - t) ** 2;
        wheel.setAttribute('transform', `rotate(${((travel / 103) * 180) / Math.PI})`);
        road.setAttribute('transform', `translate(${-(travel % 130)} 0)`);
        warm.style.opacity = String((lost * heat) / 100);
        rim.style.opacity = String((lost * heat) / 120);
      };
    }
    const body = get(scene, '[data-body]');
    const arrow = get(scene, '[data-arrow]');
    const sky = get(scene, '[data-approach]');
    const hot = get(scene, '[data-ejecta]');
    const splash = get(scene, '[data-splash]');
    const fire = get(scene, '[data-fire]');
    const debris = Array.from(scene.querySelectorAll('[data-fragments] path'), (piece, i) => {
      const angle = -3.6 + 2.7 * grain(i);
      const v = 64 + 208 * grain(i + 73);
      return {
        piece,
        dx: v * Math.cos(angle),
        dy: v * Math.sin(angle),
        size: 0.4 + grain(i + 65) ** 3 * 2.1,
      };
    });
    return (t: number, { mass, speed, heat }: Settings) => {
      const r = 52 * Math.cbrt(mass / 6);
      const approach = clip(t / 0.56);
      const after = clip((t - 0.56) / 0.44);
      const s = approach * (0.72 + 0.28 * approach);
      const x = 95 + (255 - 0.87 * r) * s + 71 * (1 - (1 - after) ** 4);
      const y = 70 + (49 - 0.493 * r) * s * s + 34 * after;
      body.setAttribute('transform', `translate(${x} ${y}) scale(${r / 100}) rotate(${s * 20 - 42})`);
      body.style.opacity = String(clip(1 - after * 4));
      arrow.setAttribute(
        'transform',
        `translate(${x + r + 13} ${y + 7}) rotate(11) scale(${0.48 + speed / 32} 1)`,
      );
      arrow.style.opacity = String(clip(1 - approach * 2.7));
      sky.style.opacity = String(clip(1 - approach * 5));
      hot.style.opacity = String(clip((after - 0.55) * 3));
      splash.style.opacity = String(clip(after * 13));
      fire.setAttribute('r', String((50 + (125 * heat) / 100) * (1 + 0.32 * Math.sin(after * Math.PI))));
      // Ballistic arcs in a local, constant gravity approximation. The illustration uses no world date.
      const u = after * Math.sqrt(speed / 10);
      for (const { piece, dx, dy, size } of debris) {
        piece.setAttribute(
          'transform',
          `translate(${dx * u} ${dy * u + 73 * after ** 2}) rotate(${dx * after}) scale(${size})`,
        );
      }
    };
  }

  const ordinary = new Intl.NumberFormat('en', { maximumFractionDigits: 4 });
  function joules(n: number) {
    if (n < 1e6) return `${ordinary.format(n)} J`;
    const exponent = Math.floor(Math.log10(n));
    const raised = String(exponent).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'.charAt(Number(d)));
    return `${ordinary.format(n / 10 ** exponent)} × 10${raised} J`;
  }
  function energy(entry: EnergyExample, { mass, speed }: Settings) {
    const kilograms = entry === 'impact' ? mass * 1e23 : mass;
    const metresPerSecond = entry === 'impact' ? speed * 1000 : speed;
    return 0.5 * kilograms * metresPerSecond ** 2;
  }
  function slider(key: keyof Settings, title: string) {
    return `<label class="ke-control"><span>${title}</span>
      <input type="range" name="${key}" aria-label="${title}"><span data-ke-value="${key}"></span></label>`;
  }
  const text = {
    impact: {
      question: 'How could a collision melt rock on the young Earth?',
      idea: 'Imagine a body striking the young Earth. Compression and friction heat the rock. Some rock can melt or even turn to vapour. Other fragments fly off carrying energy of their own.',
      limits:
        'We count only the incoming body’s motion in the frame where Earth is initially at rest. A real collision also involves gravity, spin, recoil and deformation. This sketch cannot tell us which impact formed the Moon or how much rock melted.',
      description: 'A rocky body meets the young Earth. Fragments arc away from the hot impact site.',
      heating: 'Rock heating',
      phases: ['Approach', 'Contact', 'Debris'],
    },
    brakes: {
      question: 'Why do bicycle brakes get hot when you stop?',
      idea: 'Picture a rider coasting on a level road. Brake pads press against the moving wheel rim. Friction slows the wheel and warms the pads and rim. The tyres and the air also take up energy.',
      limits:
        'We count the forward motion of the rider and bicycle together, relative to the road. We leave out the wheels’ spin. The warm colour marks energy going into the brake, without predicting its temperature.',
      description:
        'A wheel rolls to a stop as a brake pad rubs the rim. The colour marks warming at the contact.',
      heating: 'Brake heating',
      phases: ['Rolling', 'Braking', 'Stopped'],
    },
  };

  // Retain both trials for the life of the reader. A shared URL only names the example.
  const settings = { impact: { ...start.impact }, brakes: { ...start.brakes } };
  const moments = { impact: 0, brakes: 0 };
  let instance = 0;
  window.omniaEnergy = (host, entry) => {
    const id = `ke${++instance}-`;
    const root = document.createElement('div');
    root.className = 'ke';
    root.innerHTML = `<div class="lr-tools ke-examples" role="group" aria-label="Explore the same idea in two examples">
      <button type="button" data-ke-entry="impact">Young Earth</button>
      <button type="button" data-ke-entry="brakes">Bicycle brakes</button></div>
      <p class="lr-question" data-ke-question></p>
      <figure>
        <svg viewBox="0 0 640 260" role="img"></svg>
        <div class="ke-time"><button type="button" data-ke-play></button>
          <input type="range" min="0" max="1000" value="0" name="time" aria-label="Moment in the illustration">
          <span data-ke-phase></span></div>
        <figcaption>Demonstration with illustrative values. The world date stays separate. Choose a heating share and try doubling the speed.</figcaption>
        <div class="ke-inputs">
          ${slider('mass', 'Mass')}${slider('speed', 'Speed')}
          <div class="lr-tools"><button type="button" data-ke-double>Double speed</button>
            <button type="button" data-ke-reset>Reset</button></div>
          <div class="ke-total"><span>Initial kinetic energy</span>
            <span><i>K</i> = ½<i>mv</i>² = <strong data-ke-total></strong></span></div>
          <div data-ke-comparison role="status"></div>
          ${slider('heat', 'Heat share')}
          <div class="ke-bar" aria-hidden="true"><div></div></div>
          <div class="ke-split">
            <span><span data-ke-heating></span><b data-ke-thermal></b></span>
            <span>Other energy<b data-ke-other></b></span>
          </div>
          <span class="ke-summary" role="status"></span>
        </div>
      </figure>
      <p data-ke-idea></p>
      <h2>Why speed counts twice</h2>
      <p>Kinetic energy is the energy of motion. At speeds well below the speed of light, square the speed <i>v</i> and multiply by half the mass <i>m</i>. Use kilograms and metres per second to get the energy in joules (J).</p>
      <p class="ke-worked"></p>
      <p>Double the mass and you double the energy. Double the speed and both speed factors double. That gives you four times the energy, whether you’re watching a planet or riding a bicycle.</p>
      <h2>Where did the energy go?</h2>
      <p>Energy is conserved when you include all the surroundings. The heating percentage is an assumption. Try moving <em>Heat share</em> on its own. Every joule you assign to heating comes out of the other share. The starting energy stays the same.</p>
      <p data-ke-limits></p>
      <section class="ke-check">
        <h3>Check your understanding</h3>
        <p>Keep the mass and the heating percentage fixed. If the starting speed doubles, how much energy goes into heating compared with before?</p>
        <div class="lr-tools" role="group" aria-label="Energy going into heating">
          <button type="button" data-ke-answer="1">The same</button>
          <button type="button" data-ke-answer="2">Twice as much</button>
          <button type="button" data-ke-answer="4">Four times as much</button>
        </div>
        <p class="ke-reply" role="status"></p>
      </section>
      <div class="ke-sources">
        <h3>Read further</h3>
        <a target="_blank" rel="noopener noreferrer" href="https://openstax.org/books/university-physics-volume-1/pages/7-2-kinetic-energy">OpenStax · Kinetic energy and frames of reference</a>
        <a target="_blank" rel="noopener noreferrer" href="https://openstax.org/books/university-physics-volume-1/pages/8-3-conservation-of-energy">OpenStax · Conservation of energy</a>
        <a target="_blank" rel="noopener noreferrer" href="https://science.nasa.gov/moon/formation/">NASA · Evidence for the Moon’s formation</a>
        <a target="_blank" rel="noopener noreferrer" href="https://arxiv.org/abs/2210.01814">Kegerreis and colleagues · One model of a giant impact</a>
      </div>`;
    host.replaceChildren(root);
    const examples = root.querySelectorAll<HTMLButtonElement>('[data-ke-entry]');
    const timeline = get<HTMLInputElement>(root, '[name=time]');
    const play = get(root, '[data-ke-play]');
    const double = get(root, '[data-ke-double]');
    const compare = get(root, '[data-ke-comparison]');
    const svg = get<SVGSVGElement>(root, 'svg');
    const phase = get(root, '[data-ke-phase]');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const amount = (name: string, value: number) => {
      const el = get(root, `[data-ke-${name}]`);
      el.dataset.joules = String(value);
      el.textContent = joules(value);
    };
    let draw: ReturnType<typeof movement>;
    let frame = 0;
    let last = 0;
    let t = 0;
    let playing = false;
    function show() {
      moments[entry] = t;
      const names = text[entry].phases;
      const label = entry === 'impact' ? (t < 0.56 ? 0 : t < 0.63 ? 1 : 2) : t === 0 ? 0 : t === 1 ? 2 : 1;
      const current = names[label] ?? '';
      timeline.valueAsNumber = Math.round(t * 1000);
      timeline.setAttribute('aria-valuetext', `${current}, ${Math.round(t * 100)}%`);
      if (phase.textContent !== current) phase.textContent = current;
      draw(t, settings[entry]);
    }
    function tick(now: number) {
      if (document.hidden || window.omniaPaused || !playing) return;
      if (last) t = clip(t + Math.min(100, now - last) / 3600);
      last = now;
      show();
      if (t < 1) frame = requestAnimationFrame(tick);
      else schedule(false);
    }
    function schedule(run: boolean) {
      cancelAnimationFrame(frame);
      playing = run && !reduced.matches;
      last = 0;
      play.textContent = reduced.matches
        ? t === 1
          ? 'See start'
          : 'See end'
        : playing
          ? 'Pause'
          : t === 1
            ? 'Replay'
            : t > 0
              ? 'Resume'
              : 'Play';
      if (playing && !document.hidden && !window.omniaPaused) frame = requestAnimationFrame(tick);
    }
    const visibility = () => schedule(playing);
    const seek = (position: number) => {
      t = position;
      schedule(false);
      show();
    };
    timeline.oninput = () => seek(timeline.valueAsNumber / 1000);
    play.onclick = () => {
      if (reduced.matches) return seek(t === 1 ? 0 : 1);
      if (t === 1) seek(0);
      schedule(!playing);
    };

    const sliders = (['mass', 'speed', 'heat'] as const).map((key) => {
      const input = get<HTMLInputElement>(root, `[name=${key}]`);
      const number = get(root, `[data-ke-value="${key}"]`);
      input.oninput = () => {
        settings[entry][key] = Math.round(input.valueAsNumber);
        update();
      };
      return { key, input, number };
    });
    function update() {
      const big = entry === 'impact';
      const chosen = settings[entry];
      const { mass, speed, heat } = chosen;
      const units = { mass: big ? ' × 10²³ kg' : ' kg', speed: big ? ' km/s' : ' m/s', heat: '%' };
      for (const { key, input, number } of sliders) {
        const value = chosen[key] + units[key];
        // A halved odd speed sits between whole values until the next slider move.
        if (key === 'speed') input.step = Number.isInteger(speed) ? '1' : '0.5';
        input.valueAsNumber = chosen[key];
        input.setAttribute('aria-valuetext', value);
        number.textContent = value;
      }
      const total = energy(entry, chosen);
      const thermal = (total * heat) / 100;
      const other = (total * (100 - heat)) / 100;
      amount('total', total);
      if (!big) window.brakeHeating = thermal;
      amount('thermal', thermal);
      amount('other', other);
      get(root, '.ke-bar div').style.width = `${heat}%`;
      get(root, '.ke-summary').textContent =
        `${joules(total)} initially. ${joules(thermal)} for heating and ${joules(other)} for other energy.`;
      const kilograms = (mass + units.mass).replaceAll(' ', '\u00a0');
      const velocity = ordinary.format(speed * (big ? 1000 : 1));
      get(root, '.ke-worked').textContent =
        `${big ? 'Incoming body' : 'Rider and bicycle'} · ½ × ${kilograms} × (${velocity}\u00a0m/s)² = ${joules(total).replaceAll(' ', '\u00a0')}`;
      compare.textContent = '';
      double.textContent = speed > start[entry].speed * 2 ? 'Halve speed' : 'Double speed';
      show();
    }
    function select(next: EnergyExample) {
      entry = next;
      root.dataset.entry = entry;
      const item = text[entry];
      examples.forEach((button) => {
        button.setAttribute('aria-pressed', String(button.dataset.keEntry === entry));
      });
      for (const part of ['idea', 'question', 'limits', 'heating'] as const) {
        get(root, `[data-ke-${part}]`).textContent = item[part];
      }
      const big = entry === 'impact';
      for (const { key, input } of sliders) {
        const config = {
          mass: big ? { min: 2, max: 10, step: 1 } : { min: 40, max: 140, step: 5 },
          speed: { min: big ? 5 : 1, max: start[entry].speed * 4, step: 1 },
          heat: { min: 5, max: 95, step: 5 },
        };
        Object.assign(input, config[key]);
      }
      svg.setAttribute('aria-label', item.description);
      // Local paint servers allow two retained copies of the lesson to coexist.
      svg.innerHTML = (big ? impact() : brakes())
        .replaceAll('id="ke-', `id="${id}`)
        .replaceAll('#ke-', `#${id}`);
      draw = movement(svg, entry);
      t = moments[entry];
      schedule(false);
      update();
    }
    examples.forEach((button) => {
      button.onclick = () => {
        const next = button.dataset.keEntry;
        if ((next === 'brakes' || next === 'impact') && next !== entry) {
          select(next);
          host.dispatchEvent(new CustomEvent('energy-example', { detail: entry, bubbles: true }));
        }
      };
    });
    double.onclick = () => {
      const chosen = settings[entry];
      const before = energy(entry, chosen);
      const halve = chosen.speed > start[entry].speed * 2;
      chosen.speed *= halve ? 0.5 : 2;
      update();
      compare.textContent = `${joules(before)} → ${joules(energy(entry, chosen))}. ${halve ? 'One quarter of the energy.' : 'Four times the energy.'}`;
    };
    get(root, '[data-ke-reset]').onclick = () => {
      settings[entry] = { ...start[entry] };
      moments[entry] = 0;
      select(entry);
    };
    const answers = root.querySelectorAll<HTMLButtonElement>('[data-ke-answer]');
    const reply = get(root, '.ke-reply');
    answers.forEach((button) => {
      button.setAttribute('aria-pressed', 'false');
      button.onclick = () => {
        answers.forEach((other) => {
          other.setAttribute('aria-pressed', String(other === button));
        });
        const answer = button.dataset.keAnswer;
        reply.dataset.correct = String(answer === '4');
        reply.textContent =
          answer === '4'
            ? 'Exactly. Twice the speed gives 2 × 2 times the starting energy. The same fraction of four times as much is four times as much.'
            : answer === '2'
              ? 'That would work for doubling the mass. Speed enters the calculation twice. Try multiplying both factors by two.'
              : 'The percentage stays the same, but it now applies to a larger amount. Compare the two energy readings after doubling the speed.';
      };
    });
    select(entry);
    document.addEventListener('visibilitychange', visibility);
    reduced.addEventListener('change', visibility);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', visibility);
      reduced.removeEventListener('change', visibility);
    };
  };
})();

// A fixed ruler in the plane of the drawing. The reader owns the clock and the scale.
declare global {
  interface Window {
    omniaTransit(host: HTMLElement): void;
  }
}

(() => {
  const c = 299_792_458; // metres per second in vacuum, exact by definition
  const distance = 384_400_000; // metres, mean centre-to-centre distance
  const arrival = distance / c;
  const blink = 0.3; // chosen time interval
  const times = { blink, twice: 2 * blink, second: 1, moon: arrival };
  const span = 456;
  const radius = (seconds: number) => span * (seconds / arrival);
  const repeat = (count: number, mark: (i: number) => string) =>
    Array.from({ length: count }, (_, i) => mark(i)).join('');
  const number = new Intl.NumberFormat('en', { maximumFractionDigits: 0 });
  function get<T extends Element = HTMLElement>(parent: Element, selector: string) {
    const item = parent.querySelector<T>(selector);
    if (!item) throw new Error(`Missing light diagram element ${selector}`);
    return item;
  }
  let copy = 0;
  function sky() {
    const id = `light${++copy}`;
    const stars = repeat(178, (i) => {
      const p = Math.sin(662 * i + 41);
      const y = Math.abs(Math.sin(761 * i + 12) * 33179) % 276;
      return `<circle cx="${(i * 197) % 640}" cy="${y.toFixed(1)}" r="${i % 13 ? 0.68 : 1.36}" opacity="${0.6 + 0.35 * p}"/>`;
    });
    const rings = repeat(4, (i) => {
      const r = radius(blink * (i + 1));
      return `<circle r="${r}" stroke="#a7d9ec" stroke-dasharray="4 5" opacity=".78"/>
        <path d="M${r} -7v14" stroke="#daeff3" stroke-width="2"/>`;
    });
    return `<svg viewBox="0 0 640 276" role="img">
      <defs>
        <linearGradient id="${id}-space" x2=".86" y2="1">
          <stop stop-color="#091324"/><stop offset=".5" stop-color="#183047"/><stop offset="1" stop-color="#0b1729"/>
        </linearGradient>
        <radialGradient id="${id}-sea" cx=".73" cy=".2" r=".82">
          <stop stop-color="#b2edf4"/><stop offset=".32" stop-color="#439ebc"/>
          <stop offset=".76" stop-color="#18527e"/><stop offset="1" stop-color="#12253e"/>
        </radialGradient>
        <radialGradient id="${id}-shade" cx=".81" cy=".26" r=".78">
          <stop offset=".47" stop-color="#051231" stop-opacity="0"/>
          <stop offset="1" stop-color="#071229" stop-opacity=".92"/>
        </radialGradient>
        <radialGradient id="${id}-spark">
          <stop stop-color="#ffffd2"/><stop offset=".24" stop-color="#ffd779" stop-opacity=".85"/>
          <stop offset="1" stop-color="#ffc43d" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="640" height="276" fill="url(#${id}-space)"/>
      <g fill="#fff8da">${stars}</g>
      <g transform="translate(92 118)">
        <g fill="none" stroke-width="1.5">${rings}</g>
        <path d="M0 0H456" fill="none" stroke="#dcf2ff" stroke-width="1.6"/>
        <g aria-hidden="true">
          <circle r="44" fill="#67d4ef" opacity=".15"/>
          <circle r="41" fill="url(#${id}-sea)" stroke="#b4ebff" stroke-width="1.5"/>
          <path d="M-27 -23L-17 -29L-11 -25L-5 -28L4 -21L14 -22L16 -16L3 -11L8 -6L16 -4L21 5L13 16L8 29L2 35L-1 28L-4 13L-8 8L-7 2L-17 2L-23 -5L-20 -13L-10 -18L-16 -21L-21 -19Z
            M18 -26L24 -29L35 -15L39 -5L34 -2L30 -9L25 -8L20 -16L16 -17Z" fill="#96b58a"/>
          <path d="M-18 -12L0 -15L7 -8L15 -6L17 1L-2 3L-15 0Z" fill="#dcc27f"/>
          <path d="M-37 -13Q-33 -17 -28 -14T-8 -14M-24 -30Q-8 -38 12 -27T34 -19M-27 24Q-17 17 2 20T31 19M-35 11Q-18 9 -13 12T25 8" fill="none" stroke="#d5f9f5" stroke-width="2.6" opacity=".75"/>
          <circle r="40.5" fill="url(#${id}-shade)"/>
          <g transform="translate(456)">
            <circle r="20" fill="#e2d6be" stroke="#fff3d2"/>
            <path d="M-2 -16L9 -14L14 -8L9 -5L11 2L3 4L-4 -3L-10 -1L-10 -10Z" fill="#aaa59e"/>
            <circle cx="6" cy="10" r="3" fill="#969699"/>
            <circle cx="12" cy="3" r="2.5" fill="#f6eccf"/>
            <circle r="20" fill="url(#${id}-shade)"/>
          </g>
        </g>
        <g stroke="#ffcd70" fill="none">
          <circle data-lt-ring stroke-width="2.6"/>
          <line data-lt-ray stroke-width="3.4"/>
        </g>
        <circle r="4" fill="#fff5ce"/>
        <g data-lt-front>
          <circle r="25" fill="url(#${id}-spark)"/>
          <path d="M0 -15L3 -3L14 0L3 3L0 15L-3 3L-14 0L-3 -3Z" fill="#fff6d1"/>
        </g>
        <rect x="-92" y="81" width="640" height="77" fill="#101f32"/>
        <path d="M0 89H456M456 83v12" stroke="#a7d9ec" fill="none" stroke-width="1.5"/>
        ${repeat(5, (i) => `<g transform="translate(${radius(i * blink)} 0)" stroke="#a7d9ec"><path d="M0 ${i ? 12 : 46}V83" opacity=".56" stroke-dasharray="2 4"/><path d="M0 83v12" stroke-width="1.8"/></g>`)}
        <path data-lt-marker d="M-6 101L0 91L6 101Z" fill="#ffda90"/>
        <g class="lt-labels" text-anchor="middle" fill="#fff7e8">
          <text y="-64">Earth</text><text x="456" y="-64">Moon</text>
          ${repeat(5, (i) => `<text x="${radius(i * blink)}" y="134">${i ? (i * blink).toFixed(1) : 0} s</text>`)}
        </g>
      </g>
    </svg>`;
  }
  window.omniaTransit = (host) => {
    const root = document.createElement('div');
    root.className = 'lt';
    root.innerHTML = `<p>For this experiment, let a blink last 0.3 seconds. Drag the slider until the flash reaches the Moon. How many blinks does it take?</p>
      <figure>
        ${sky()}
        <div class="lt-reading"><span>Distance travelled</span><strong data-lt-distance></strong></div>
        <label><span>Time since the flash</span><span data-lt-time></span>
          <input name="light-seconds" type="range" min="0" max="${arrival}" step="any" aria-label="Time since the flash"></label>
        <div class="lr-tools" role="group" aria-label="Compare intervals">
          <button type="button" data-lt-preset="blink">One blink</button>
          <button type="button" data-lt-preset="twice">Two blinks</button>
          <button type="button" data-lt-preset="second">One second</button>
          <button type="button" data-lt-preset="moon">To the Moon</button>
        </div>
        <figcaption role="status"></figcaption>
      </figure>
      <p>The gold ring shows how far the flash has spread in every direction. The blue rings mark successive blinks. Each extra blink adds the same distance, about 90,000 km.</p>
      <p>Light travels at exactly 299,792,458 metres per second in a vacuum. Call that speed <i>c</i>. Multiply it by the elapsed time <i>t</i> to find the distance <i>d</i>.</p>
      <p class="lt-equation"><i>d</i> = <i>c</i> × <i>t</i> <span></span></p>
      <h2>Read the rings in the View</h2>
      <p>Imagine a flash at the centre of the picture. The time on each ring tells you when the flash would reach that radius. Zoom out to compare longer journeys. The scale changes while the speed of light stays the same.</p>
      <p class="lr-fine">Both rulers assume a vacuum in fixed space. The View gives distances in the plane through the centre of the picture. It ignores depth and cosmic expansion. The diagram uses the average distance between the centres of Earth and the Moon, with both bodies enlarged for clarity.</p>
      <div class="lt-check">
        <p>Imagine a mirror at the Moon’s average distance. How long before the flash returns if the mirror reflects it instantly?</p>
        <div class="lr-tools" role="group" aria-label="Round trip time">
          <button type="button" data-lt-answer="1">About 1.28 s</button>
          <button type="button" data-lt-answer="2">About 2.56 s</button>
        </div>
        <p class="lt-reply" role="status"></p>
      </div>
      <p class="lr-fine lt-links">Read further ·
        <a href="https://www.bipm.org/en/si-base-units/metre" target="_blank" rel="noopener noreferrer">BIPM on the metre</a> ·
        <a href="https://science.nasa.gov/moon/facts/" target="_blank" rel="noopener noreferrer">NASA on the Moon’s orbit</a></p>`;
    host.replaceChildren(root);
    const slider = get<HTMLInputElement>(root, 'input');
    const readout = get(root, '[data-lt-distance]');
    const presets = Object.entries(times).map(([key, time]) => {
      const button = get(root, `[data-lt-preset="${key}"]`);
      button.onclick = () => show(time);
      return { button, time };
    });
    function show(time: number) {
      slider.valueAsNumber = time;
      const seconds = `${Number(time.toFixed(3))} s`;
      const metres = time * c;
      const km = `${number.format(metres / 1000)} km`;
      const r = radius(time);
      const reached = time === arrival;
      const portion = Number(((time / arrival) * 100).toFixed(1));
      const summary = reached
        ? `The flash reaches the Moon in about ${seconds}, or ${(arrival / blink).toFixed(2)} blinks.`
        : `In ${seconds} the flash covers ${portion}% of the distance from Earth to the Moon.`;
      get(root, '[data-lt-time]').textContent = seconds;
      slider.setAttribute('aria-valuetext', seconds);
      readout.textContent = km;
      readout.dataset.metres = String(metres);
      get(root, '[data-lt-marker]').setAttribute('transform', `translate(${r} 0)`);
      get(root, '[data-lt-front]').setAttribute('transform', `translate(${r} 0)`);
      get(root, '[data-lt-ring]').setAttribute('r', String(r));
      get(root, '[data-lt-ray]').setAttribute('x2', String(r));
      get(root, 'svg').setAttribute('aria-label', summary);
      get(root, 'figcaption').textContent = summary;
      get(root, '.lt-equation span').textContent = `≈ ${km}`;
      for (const preset of presets) preset.button.setAttribute('aria-pressed', String(time === preset.time));
    }
    slider.oninput = () => show(slider.valueAsNumber);
    const answers = root.querySelectorAll<HTMLButtonElement>('[data-lt-answer]');
    const reply = get(root, '.lt-reply');
    answers.forEach((button) => {
      button.setAttribute('aria-pressed', 'false');
      button.onclick = () => {
        const right = button.dataset.ltAnswer === '2';
        answers.forEach((other) => {
          other.setAttribute('aria-pressed', String(button === other));
        });
        reply.dataset.correct = String(right);
        reply.textContent = right
          ? 'Exactly. The return journey adds another 1.28 seconds at the same speed.'
          : 'That gets the flash to the mirror. It still has the same distance to travel back.';
      };
    });
    show(blink);
  };
})();

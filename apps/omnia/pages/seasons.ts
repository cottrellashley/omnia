/// <reference types="vite/client" />
import './seasons.css';

const degree = Math.PI / 180;
const tilt = Math.sin(23.4 * degree);
const quarters = [
  'March equinox',
  'June solstice',
  'September equinox',
  'December solstice',
  'March equinox',
];
let sequence = 0;

// Two views of one circular orbit. From above the north pole of the orbit, the
// projected north axis always points right. In the enlarged view north is up,
// and the observer looks along the equator at right angles to the sunlight.
function plate(id: string): string {
  const rays = [-54, -27, 0, 27, 54].map((y) => {
    const x = -Math.sqrt(84 ** 2 - y ** 2);
    return `<path d="M-174 ${y} H${x - 8} m-8 -4 8 4 -8 4" opacity="${y === 0 ? 1 : 0.54}"/>`;
  });
  const parallels = [-60, -30, 30, 60].map((latitude) => {
    const x = 84 * Math.cos(latitude * degree);
    return `<path d="M${-x} ${84 * Math.sin(latitude * degree)} h${2 * x}"/>`;
  });
  return `<svg class="season-plate" viewBox="0 0 540 238" aria-hidden="true" fill="none">
  <defs>
    <radialGradient id="${id}-sun" cx=".38" cy=".32" r=".7">
      <stop stop-color="#fff9d9"/><stop offset=".72" stop-color="#f8d593"/><stop offset="1" stop-color="#dc9146"/>
    </radialGradient>
    <radialGradient id="${id}-glow">
      <stop stop-color="#fcb467" stop-opacity=".45"/><stop offset="1" stop-color="#faaf52" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${id}-sea" cx=".25" cy=".5" r=".76">
      <stop stop-color="#91cfcc"/><stop offset=".66" stop-color="#41899a"/><stop offset="1" stop-color="#183849"/>
    </radialGradient>
  </defs>
  <g transform="translate(106 119)">
    <circle r="77" stroke="#9cb9c8" stroke-width="1.2" opacity=".65"/>
    <circle r="77" stroke="#c9dadb" stroke-width="6" stroke-dasharray="1 39.317" opacity=".52"/>
    <path d="M-44 -57 L-54.45 -54.45 -52 -65 M44 57 L54.45 54.45 52 65" stroke="#bed1d9" stroke-width="1.6"/>
    <circle r="64" fill="url(#${id}-glow)"/>
    <circle r="29" stroke="#f6b95e" stroke-dasharray="1 4" stroke-width="4" opacity=".6"/>
    <circle r="23" fill="url(#${id}-sun)" stroke="#ffe6b7"/>
    <g class="season-earth">
      <circle r="14" fill="#193646"/>
      <path class="season-phase" d="M0 -14 A14 14 0 0 0 0 14Z" fill="#89c9ca"/>
      <circle r="14" stroke="#b6dcdc"/>
      <path d="M-19 0H22 m-5 -3 5 3 -5 3" stroke="#f6ecce" stroke-width="1.5"/>
      <text x="31" y="6">N</text>
    </g>
  </g>
  <g transform="translate(423 119)">
    <circle r="88" stroke="#92d3d6" stroke-opacity=".15" stroke-width="3"/>
    <circle r="84" fill="url(#${id}-sea)"/>
    <g class="season-light">
      <path d="M0 -84 A84 84 0 0 1 0 84Z" fill="#102436" opacity=".93"/>
      <path d="M0 -84V84" stroke="#d7f8ea" opacity=".58"/>
      <g stroke="#e9c58b" stroke-width="1.7" stroke-linejoin="round">${rays.join('')}</g>
    </g>
    <g stroke="#e3fbff" opacity=".3">
      ${parallels.join('')}
      <ellipse rx="42" ry="84"/><ellipse rx="72.746" ry="84"/>
      <path d="M0 -84V84"/>
    </g>
    <circle r="84" stroke="#9fd6d5" stroke-width="1.3"/>
    <path d="M-84 0H84" stroke="#f3f3dc" stroke-width="1.5" stroke-dasharray="5 4"/>
    <path d="M0 -97V-84 M0 84V97" stroke="#c3d4db" stroke-width="1.5"/>
    <text y="-102">N</text><text y="115">S</text>
    <circle class="season-noon" r="5" fill="#ffe5ac" stroke="#634a27" stroke-width="1.5"/>
  </g>
</svg>`;
}

/** A self-contained illustration. Its year has no connection to the world's clock. */
export function seasons(start = 90, remember: (degrees: number) => void = () => {}): HTMLElement {
  const figure = document.createElement('figure');
  figure.className = 'seasons';
  figure.innerHTML = `${plate(`season-${++sequence}`)}
    <div class="season-views"><span>Orbit from above</span><span>Earth, north up</span></div>
    <div class="season-controls">
      <button type="button" class="season-play" aria-label="Play one year">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">
          <path d="M5 2L16 9 5 16Z"/><path d="M4 2H7V16H4ZM11 2H14V16H11Z"/>
        </svg>
      </button>
      <div class="season-year">
        <input type="range" min="0" max="360" step="1" value="90" aria-label="Earth’s position in its orbit">
        <div>${quarters.map((name, i) => `<button type="button" aria-label="${name}" title="${name}" style="left:${i * 25}%">${name.slice(0, 3)}</button>`).join('')}</div>
      </div>
    </div>
    <figcaption>
      <strong></strong>
      <span></span>
    </figcaption>`;
  const range = figure.querySelector('input') as HTMLInputElement;
  const play = figure.querySelector('.season-play') as HTMLButtonElement;
  const stops = figure.querySelectorAll<HTMLButtonElement>('.season-year button');
  const earth = figure.querySelector('.season-earth') as SVGElement;
  const phase = figure.querySelector('.season-phase') as SVGElement;
  const light = figure.querySelector('.season-light') as SVGElement;
  const noon = figure.querySelector('.season-noon') as SVGElement;
  const overhead = figure.querySelector('strong') as HTMLElement;
  const detail = figure.querySelector('figcaption span') as HTMLElement;
  let last = -1;

  function show(angle: number) {
    if (angle === last) return;
    last = angle;
    remember(angle);
    // Solar declination is the latitude of the point directly under the Sun.
    const sine = tilt * Math.sin(angle * degree);
    const latitude = Math.asin(sine) / degree;
    const nearest = Math.round(angle);
    const equinox = nearest % 180 === 0;
    const north = latitude > 0;
    const where = equinox ? 'the equator' : `${Math.abs(latitude).toFixed(1)}° ${north ? 'N' : 'S'}`;
    const message = equinox
      ? 'Both hemispheres receive equal light. Day and night are nearly the same length.'
      : `The ${north ? 'Northern' : 'Southern'} Hemisphere has longer days and more direct sunlight. Days are shorter in the ${north ? 'south' : 'north'}.`;
    earth.setAttribute(
      'transform',
      `translate(${-77 * Math.sin(angle * degree)} ${-77 * Math.cos(angle * degree)})`,
    );
    phase.setAttribute('transform', `rotate(${-90 - angle})`);
    light.setAttribute('transform', `rotate(${latitude})`);
    noon.setAttribute('cx', String(-84 * Math.cos(latitude * degree)));
    noon.setAttribute('cy', String(-84 * sine));
    if (range.valueAsNumber !== nearest) range.valueAsNumber = nearest;
    const event = quarters[nearest / 90];
    const words = `Noon Sun overhead at ${where}`;
    range.setAttribute('aria-valuetext', `${event ? `${event}. ` : ''}${words}. ${message}`);
    if (overhead.textContent !== words) overhead.textContent = words;
    if (detail.textContent !== message) detail.textContent = message;
    stops.forEach((button, i) => {
      button.toggleAttribute('data-current', i * 90 === nearest);
    });
  }

  let frame = 0;
  const visible = new IntersectionObserver(([entry]) => {
    if (!entry?.isIntersecting) pause();
  });
  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    visible.disconnect();
    document.removeEventListener('visibilitychange', pause);
    play.removeAttribute('data-playing');
    play.setAttribute('aria-label', 'Play one year');
  }
  play.addEventListener('click', () => {
    if (frame) return pause();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = performance.now();
    const from = range.valueAsNumber % 360;
    function advance(now: number) {
      if (!figure.isConnected || document.hidden || !figure.checkVisibility({ visibilityProperty: true }))
        return pause();
      const fraction = Math.max(0, Math.min(1, (now - start) / 20000));
      const arc = reduced ? Math.floor(fraction * 4) * 90 : fraction * 360;
      show((from + arc) % 360);
      if (fraction === 1) return pause();
      frame = requestAnimationFrame(advance);
    }
    document.addEventListener('visibilitychange', pause);
    visible.observe(figure);
    play.setAttribute('data-playing', '');
    play.setAttribute('aria-label', 'Pause');
    frame = requestAnimationFrame(advance);
  });
  range.addEventListener('input', () => {
    pause();
    show(range.valueAsNumber);
  });
  stops.forEach((button, i) => {
    button.addEventListener('click', () => {
      pause();
      show(i * 90);
    });
  });
  show(start);
  return figure;
}

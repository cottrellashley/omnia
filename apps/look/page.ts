import { startInPage, startInWorker } from '../../engine/run/threads.ts';
import { draws, type FromDraws, type ToDraws } from './draws.ts';
import { type Held, SCENES, type SceneName } from './scenes.ts';

/*
 * The page that shows the look: two films that can be stopped and turned back, and a globe and a sky that a hand can
 * turn. `?show=cloud&at=32` opens a scene that stands still at that second, `&bare` leaves the strip away, and
 * `&size=tiny` draws a small town only to show that the page works.
 */

const asked = new URLSearchParams(location.search);
const isTiny = asked.get('size') === 'tiny';
const stage = byId('stage');
const said = byId('said');
const says = byId('says');
const play = byId<HTMLButtonElement>('play');
const slider = byId<HTMLInputElement>('at');
const own = byId<HTMLInputElement>('own');

/** After so many milliseconds without a hand on anything, the strip goes away while a film plays. */
const QUIET_AFTER = 2600;
const STILL: Held = { round: 0, high: 0, closer: 1 };

let shown: SceneName = SCENES.find((name) => name === asked.get('show')) ?? 'town';
let seconds = Number(asked.get('at') ?? 0);
let isPlaying = !asked.has('at') && !matchMedia('(prefers-reduced-motion: reduce)').matches;
let held = STILL;
/** The thread that draws the scene, as long as it is the one that is shown. */
let drawing: { say(message: ToDraws): void; end(): void } | undefined;

function open(): void {
  drawing?.say({ isOver: true });
  drawing?.end();
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(stage.clientWidth * devicePixelRatio);
  canvas.height = Math.round(stage.clientHeight * devicePixelRatio);
  stage.replaceChildren(canvas);
  said.textContent = 'It is being drawn.';
  document.body.removeAttribute('data-shown');

  const { port, end } = start(canvas);
  drawing = { say: (message) => port.postMessage(message), end };
  port.onmessage = ({ data }: MessageEvent<FromDraws>) => {
    if ('failed' in data) said.textContent = data.failed;
    else if ('isOpen' in data) slider.max = String(data.length ?? 1);
    else {
      said.textContent = '';
      seconds = data.at;
      slider.value = String(seconds);
      says.textContent = data.says ?? '';
      document.body.dataset.shown = `${shown} ${seconds.toFixed(2)}`;
    }
  };
  drawing.say({ open: shown, at: seconds, isPlaying, isTiny });
  drawing.say({ held });
  tellStrip();
}

/** Starts the thread that draws. A browser that cannot draw from a worker draws from the page. */
function start(canvas: HTMLCanvasElement): { port: MessagePort; end(): void } {
  if ('transferControlToOffscreen' in canvas) {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.addEventListener('error', () => {
      said.textContent = 'The part of the page that draws did not start. Open the page again.';
    });
    return { port: startInWorker(canvas, worker), end: () => worker.terminate() };
  }
  return { port: startInPage(canvas, draws), end: () => {} };
}

/** Shows on the strip what is on the stage. */
function tellStrip(): void {
  const isTurned = shown === 'globe' || shown === 'sky';
  const isTown = shown.startsWith('town');
  for (const button of document.querySelectorAll<HTMLElement>('[data-scene]')) {
    const { scene } = button.dataset;
    button.setAttribute('aria-pressed', String(scene === shown || (scene === 'town' && isTown)));
  }
  byId('film').hidden = isTurned;
  says.hidden = isTurned;
  byId('hint').hidden = !isTurned;
  byId('sharp').hidden = !isTown;
  own.checked = shown !== 'town-enlarged';
  play.textContent = isPlaying ? 'Stop' : 'Play';
  stage.classList.toggle('held', isTurned);
}

function setPlaying(playing: boolean): void {
  isPlaying = playing;
  drawing?.say({ isPlaying });
  tellStrip();
}

function goTo(second: number): void {
  seconds = Math.max(0, Math.min(Number(slider.max), second));
  drawing?.say({ at: seconds });
}

for (const button of document.querySelectorAll<HTMLElement>('[data-scene]')) {
  button.addEventListener('click', () => {
    shown = SCENES.find((name) => name === button.dataset.scene) ?? 'town';
    [seconds, held, isPlaying] = [0, STILL, true];
    open();
  });
}
own.addEventListener('change', () => {
  shown = own.checked ? 'town' : 'town-enlarged';
  open();
});
play.addEventListener('click', () => setPlaying(!isPlaying));
slider.addEventListener('input', () => {
  setPlaying(false);
  goTo(Number(slider.value));
});
addEventListener('keydown', (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement) return;
  if (event.key === ' ') setPlaying(!isPlaying);
  else if (event.key === 'ArrowRight') goTo(seconds + 1);
  else if (event.key === 'ArrowLeft') goTo(seconds - 1);
  else return;
  event.preventDefault();
});

stage.addEventListener('pointerdown', ({ pointerId }) => stage.setPointerCapture(pointerId));
stage.addEventListener('pointermove', ({ buttons, movementX, movementY }) => {
  if (buttons === 0 || !stage.classList.contains('held')) return;
  const degrees = 90 / (held.closer * stage.clientHeight);
  hold({ ...held, round: held.round + movementX * degrees, high: held.high + movementY * degrees });
});
stage.addEventListener(
  'wheel',
  (event) => {
    event.preventDefault();
    if (!stage.classList.contains('held')) return;
    hold({ ...held, closer: Math.max(0.6, Math.min(8, held.closer * 2 ** (-event.deltaY / 400))) });
  },
  { passive: false },
);
function hold(next: Held): void {
  held = next;
  drawing?.say({ held });
}

let resting: ReturnType<typeof setTimeout> | undefined;
function wake(): void {
  document.body.classList.remove('quiet');
  clearTimeout(resting);
  resting = setTimeout(() => document.body.classList.toggle('quiet', isPlaying), QUIET_AFTER);
}
for (const event of ['pointermove', 'pointerdown', 'keydown'] as const) addEventListener(event, wake);

let sized: ReturnType<typeof setTimeout> | undefined;
addEventListener('resize', () => {
  clearTimeout(sized);
  sized = setTimeout(open, 300);
});

byId('strip').hidden = asked.has('bare');
wake();
open();

function byId<Kind extends HTMLElement>(id: string): Kind {
  const found = document.getElementById(id);
  if (found === null) throw new Error(`The page has lost its "${id}".`);
  return found as Kind;
}

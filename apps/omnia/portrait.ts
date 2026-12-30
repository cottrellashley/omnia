import { byId, write } from './by-id.ts';
import { daylight } from './daylight.ts';
import { paintSpace } from './filaments.ts';
import { travelTime } from './flash.ts';
import { clock, duration, type Sky, skyCanvas } from './horizon.ts';
import { lengthInWords } from './words.ts';

type Scene = Parameters<typeof paintSpace>[3];

/** A teaching illustration has no connection to the world's camera. Repaint only when visible. */
export function spaceCanvas(canvas: HTMLCanvasElement) {
  const pen = canvas.getContext('2d');
  let scene: Scene = 'web';
  let visible = false;
  let drawn = '';
  // Crossing a name and coming back should not scatter the same dust twice.
  const plates = new Map<Scene, HTMLCanvasElement>();
  let size = '';
  function paint() {
    if (!visible || !pen) return;
    const ratio = Math.min(2, devicePixelRatio);
    const { clientWidth: w, clientHeight: h } = canvas;
    const key = `${scene} ${w} ${h} ${ratio}`;
    if (!w || !h || key === drawn) return;
    const dimensions = `${w} ${h} ${ratio}`;
    if (size !== dimensions) {
      plates.clear();
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      size = dimensions;
    }
    let plate = plates.get(scene);
    if (!plate) {
      plate = document.createElement('canvas');
      plate.width = canvas.width;
      plate.height = canvas.height;
      const brush = plate.getContext('2d');
      if (!brush) return;
      brush.setTransform(plate.width / w, 0, 0, plate.height / h, 0, 0);
      paintSpace(brush, w, h, scene);
      plates.set(scene, plate);
    }
    pen.drawImage(plate, 0, 0);
    drawn = key;
  }
  let resize: ReturnType<typeof setTimeout>;
  new ResizeObserver(() => {
    clearTimeout(resize);
    resize = setTimeout(paint, 100);
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    paint();
  }).observe(canvas);
  return (next: Scene) => {
    if (next === scene) return;
    scene = next;
    paint();
  };
}

export function portrait() {
  const space = byId<HTMLCanvasElement>('here-space');
  const terrain = byId<HTMLCanvasElement>('here-sky');
  const sky = skyCanvas(terrain);
  const paint = spaceCanvas(space);
  const line = byId('across');
  const left = byId('here-hours');
  const right = byId('here-time');
  const input = byId<HTMLInputElement>('try-scene');
  let location: Sky | undefined;
  let span = 0;
  let atSubject = false;
  let trying = false;
  function draw() {
    const fraction = input.valueAsNumber / 1440;
    if (location) {
      const { latitude, month } = location;
      const hour = trying ? 24 * fraction : location.hour;
      sky({ latitude, month, hour });
      const { hours } = daylight(latitude, month, hour);
      write(left, `${duration(hours)} of daylight`);
      write(right, `${clock(hour)} solar time`);
      if (!trying) input.value = String(Math.round(location.hour * 60));
    } else {
      const part = trying ? fraction : 1;
      const distance = span * part;
      line.style.setProperty('--part', `${part * 100}%`);
      const length = distance ? lengthInWords(distance) : '0 m';
      write(left, trying || atSubject ? length : 'Light travel · fixed space');
      write(right, travelTime(distance));
      if (!trying) input.value = '1440';
    }
    input.setAttribute('aria-valuetext', `${left.textContent}, ${right.textContent}`);
  }
  function reset() {
    if (!trying) return;
    trying = false;
    draw();
  }
  input.oninput = () => {
    trying = true;
    draw();
  };
  input.onpointerup = reset;
  input.onpointercancel = reset;
  input.onblur = reset;
  input.onkeydown = (e) => {
    if (e.key === 'Escape' && trying) {
      reset();
      e.preventDefault();
    }
  };
  return (width: number, picture: Scene, subject: boolean, sky?: Sky) => {
    if (!sky) paint(picture);
    if (
      subject === atSubject &&
      span === width &&
      sky?.latitude === location?.latitude &&
      sky?.month === location?.month &&
      sky?.hour === location?.hour
    )
      return;
    if (!!location !== !!sky || !span) {
      trying = false;
      space.hidden = line.hidden = !!sky;
      terrain.hidden = !sky;
      const label = sky ? 'Preview a day here' : 'Trace light across this span in fixed space';
      input.setAttribute('aria-label', label);
      input.title = `${label} · Drag or use arrow keys`;
    }
    atSubject = subject;
    location = sky;
    span = width;
    draw();
  };
}

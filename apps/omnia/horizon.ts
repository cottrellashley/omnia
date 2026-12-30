import { daylight } from './daylight.ts';

export interface Sky {
  latitude: number;
  month: number;
  hour: number;
}

export function clock(hour: number) {
  const minutes = Math.round(hour * 60) % 1440;
  return [Math.floor(minutes / 60), minutes % 60].map((part) => String(part).padStart(2, '0')).join(':');
}

export function duration(hours: number) {
  const minutes = Math.round(hours * 60);
  return `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${String(minutes % 60).padStart(2, '0')}m` : ''}`;
}

/** One horizon for the live reading and the experiment. Hidden canvases have no running clock. */
export function skyCanvas(canvas: HTMLCanvasElement, draw = paint) {
  const pen = canvas.getContext('2d');
  let sky: Sky | undefined;
  let frame: number | undefined;
  let visible = false;
  let width = 0;
  let height = 0;
  function request() {
    if (frame !== undefined || !visible || !width || !height || !sky || !pen) return;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      if (!width || !height || !sky || !pen) return;
      const ratio = Math.min(devicePixelRatio, 2);
      const w = Math.round(width * ratio);
      const h = Math.round(height * ratio);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      pen.setTransform(w / width, 0, 0, h / height, 0, 0);
      draw(pen, width, height, sky);
    });
  }
  new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false;
    if (visible) request();
  }).observe(canvas);
  new ResizeObserver((entries) => {
    const bounds = entries[0]?.contentRect;
    width = bounds?.width ?? 0;
    height = bounds?.height ?? 0;
    request();
  }).observe(canvas);
  return (next: Sky) => {
    if (sky && next.latitude === sky.latitude && next.month === sky.month && next.hour === sky.hour) return;
    sky = { ...next };
    request();
  };
}

function unit(x: number) {
  return Math.max(0, Math.min(1, x));
}

/** The horizontal coordinate is time, so even a polar Sun can be followed for a whole rotation.
 * Light and the track follow the model. The lake and the ridges are an illustration. */
function paint(p: CanvasRenderingContext2D, w: number, h: number, { latitude, month, hour }: Sky) {
  const level = h * 0.71;
  const x = (time: number) => w * (0.052 + (0.896 * time) / 24);
  const y = (altitude: number) => level - (h * 0.59 * altitude) / 90;
  const { altitude, hours } = daylight(latitude, month, hour);
  const sx = x(hour);
  const sy = y(altitude);
  const dawn = unit((altitude + 14) / 15);
  const day = unit((altitude - 1) / 30);
  const mix = (night: number, rose: number, blue: number) => {
    const channel = (shift: number) => {
      const a = (night >> shift) & 255;
      const b = (rose >> shift) & 255;
      const c = (blue >> shift) & 255;
      return Math.round((a + (b - a) * dawn) * (1 - day) + day * c);
    };
    return `rgb(${[channel(16), channel(8), channel(0)].join(',')})`;
  };
  let seed = 314159;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const disk = (a: number, b: number, r: number, colour: string) => {
    p.fillStyle = colour;
    p.beginPath();
    p.arc(a, b, r, 0, Math.PI * 2);
    p.fill();
  };
  const halo = (a: number, b: number, r: number, colour: string) => {
    const shine = p.createRadialGradient(a, b, 0, a, b, r);
    shine.addColorStop(0, colour);
    shine.addColorStop(1, `${colour.slice(0, 7)}00`);
    p.fillStyle = shine;
    p.fillRect(a - r, b - r, 2 * r, 2 * r);
  };
  const zenith = mix(0x060c26, 0x394678, 0x145383);
  const high = mix(0x152650, 0xb56c83, 0x419cca);
  const low = mix(0x315586, 0xffad70, 0x93dce3);
  const rim = mix(0x668bb4, 0xffecab, 0xffefcc);
  const sky = p.createLinearGradient(0, 0, 0, level);
  for (const [pos, colour] of [
    [0, zenith],
    [0.47, high],
    [0.81, low],
    [1, rim],
  ] as const)
    sky.addColorStop(pos, colour);
  p.fillStyle = sky;
  p.fillRect(0, 0, w, h);
  p.save();
  p.globalAlpha = 1 - dawn;
  for (let i = 0; i < 145; i++) {
    const a = random() * w;
    const b = random() * level;
    if (i % 27 === 0) halo(a, b, 6, '#c4e3ff88');
    disk(a, b, random() ** 4 * 0.95 + 0.15, i % 3 ? '#e3edffbe' : '#ffedc1');
  }
  // Distant cirrus taper towards the Sun.
  for (let i = 0; i < 26; i++) {
    const a = random() * w;
    const b = (0.06 + 0.54 * random()) * h;
    const size = (0.03 + 0.26 * random()) * w;
    const drift = (w / 2 - a) * 0.022;
    p.globalAlpha = (0.035 + random() * 0.09) * (0.25 + 0.75 * dawn);
    p.fillStyle = rim;
    p.beginPath();
    p.moveTo(a - size, b);
    p.quadraticCurveTo(a, b - 0.047 * h, a + size, b + drift);
    p.quadraticCurveTo(a, b + 0.012 * h, a - size, b);
    p.fill();
  }
  p.globalAlpha = dawn;
  halo(sx, sy, h * 0.94, day > 0.65 ? '#fff6c89e' : '#ffcc64e0');
  halo(sx, sy, h * 0.28, '#fff5bcb3');
  p.restore();

  const lake = p.createLinearGradient(0, level, 0, h);
  lake.addColorStop(0, low);
  lake.addColorStop(0.42, mix(0x17315a, 0x965973, 0x2a7f98));
  lake.addColorStop(1, zenith);
  p.fillStyle = lake;
  p.fillRect(0, level, w, h - level);
  p.save();
  for (let j = 0; j < 350; j++) {
    const depth = random();
    p.globalAlpha = random() * 0.3;
    p.fillStyle = j % 3 ? high : rim;
    p.fillRect(random() * w, level + depth * (h - level), random() * w * 0.09, 0.5 + depth);
    p.globalAlpha = dawn * (1 - depth) * random();
    p.fillStyle = '#fff7d4';
    p.fillRect(
      sx + (random() - 0.5) * h * (0.11 + depth * 0.45) - 3,
      level + depth * (h - level),
      random() * 10 + 2,
      1,
    );
  }
  p.restore();

  // Four receding headlands. Preserve their outlines while a hand moves the Sun.
  const rock = mix(0x162541, 0x814e68, 0x538597);
  const near = mix(0x070e21, 0x27263f, 0x123750);
  for (const [layer, colour] of [
    mix(0x344977, 0xc67c77, 0x8eb8c4),
    rock,
    mix(0x111f38, 0x513555, 0x26566e),
    near,
  ].entries()) {
    for (const side of [-1, 1]) {
      const shore = level + (layer * 0.031 - 0.011) * h;
      const span = w * (0.61 - 0.109 * layer + random() * 0.065);
      p.save();
      p.translate(side === 1 ? 0 : w, shore);
      p.scale(side, 1);
      p.fillStyle = colour;
      p.beginPath();
      p.moveTo(0, 0);
      const a = random() * 6;
      const b = random() * 9;
      for (let i = 0; i <= 180; i++) {
        const t = i / 180;
        const ridge =
          0.79 +
          0.26 * Math.sin(t * 14 + a) +
          0.11 * Math.cos(t * 30 + b) +
          0.046 * Math.sin(t * 79) +
          random() * 0.055;
        const peak = ridge * (1 - t) ** 0.8 * h * (0.22 + 0.033 * layer);
        p.lineTo(span * t, -peak);
        if (layer === 3 && i % 3 === 0) p.lineTo(span * t - 0.8, -peak - random() * h * 0.046 * (1 - t));
      }
      p.fill();
      p.restore();
    }
  }
  // A single boat gives a sense of scale.
  const boat = w * 0.62;
  const hull = level + h * 0.094;
  p.fillStyle = near;
  p.fillRect(boat, hull - h * 0.089, 0.85, h * 0.089);
  p.beginPath();
  p.moveTo(boat - 7, hull);
  p.lineTo(boat + 8, hull - 1);
  p.lineTo(boat + 4, hull + 2);
  p.lineTo(boat - 5, hull + 2);
  p.fill();
  p.fillStyle = '#fff7d9cc';
  p.beginPath();
  p.moveTo(boat + 1, hull - h * 0.085);
  p.lineTo(boat + 1, hull - 2);
  p.lineTo(boat + 6, hull - 2);
  p.fill();
  halo(boat - 1, hull - 1, 5, '#ffd272b3');
  disk(boat - 1, hull - 1, 1, '#ffea98');

  p.save();
  p.setLineDash([1.5, 3]);
  p.strokeStyle = '#fff9e9bb';
  p.lineWidth = 1;
  p.beginPath();
  for (let step = 0; step <= 96; step++) {
    const time = step / 4;
    p.lineTo(x(time), y(daylight(latitude, month, time).altitude));
  }
  p.stroke();
  p.restore();
  if (hours > 0 && hours < 24) {
    for (const time of [12 - hours / 2, 12 + hours / 2]) disk(x(time), level, 2.1, '#fff4d5');
  }
  if (altitude >= 0) {
    halo(sx, sy, h * 0.143, '#fff49a');
    disk(sx, sy, h * 0.051, '#fffce3');
  } else if (sy < h - 3) {
    disk(sx, sy, 3, '#ffdf9f');
  }
}

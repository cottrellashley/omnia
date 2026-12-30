import { daylight } from './daylight.ts';
import type { Sky } from './horizon.ts';

const rad = Math.PI / 180;

/** Look across the day-night boundary. The Sun lies to the right, so the first
 * coordinate of every point is also the sine of its Sun altitude. Roll the view
 * 18° around that axis so you can see the back of each parallel. */
export function dayCircle(month: number) {
  const angle = rad * daylight(0, month, 12).declination;
  const tilt = Math.sin(angle);
  const level = Math.cos(angle);
  const up = Math.cos(18 * rad);
  const near = Math.sin(18 * rad);
  return (lat: number, hour: number) => {
    const turn = (hour - 12) * 15 * rad;
    const north = Math.sin(lat * rad);
    const noon = Math.cos(lat * rad) * Math.cos(turn);
    const west = Math.cos(lat * rad) * Math.sin(turn);
    const height = north * level - noon * tilt;
    return { x: north * tilt + noon * level, y: west * near - height * up, z: west * up + height * near };
  };
}

/** The gold path is at the latitude of the observer in the landscape. */
export function drawCircle(
  p: CanvasRenderingContext2D,
  w: number,
  h: number,
  { hour, latitude, month }: Sky,
) {
  const point = dayCircle(month);
  const r = Math.min(h * 0.38, w * 0.3);
  p.clearRect(0, 0, w, h);
  p.save();
  p.translate(w * 0.47, h * 0.51);
  const circle = (x: number, y: number, size: number) => {
    p.beginPath();
    p.arc(x, y, size, 0, Math.PI * 2);
  };
  const gold = '#ffdc96';
  const light = p.createRadialGradient(r * 0.8, -r * 0.25, 0, r * 0.8, -r * 0.25, r * 1.65);
  light.addColorStop(0, '#a7e1e822');
  light.addColorStop(1, '#3566a200');
  p.fillStyle = light;
  p.fillRect(-w / 2, -h / 2, w, h);
  for (let n = -2; n <= 2; n++) {
    const x = r * (1.07 - Math.abs(n) ** 2 * 0.041);
    const y = n * r * 0.275;
    p.strokeStyle = '#ffdf9e81';
    p.beginPath();
    p.moveTo(w * 0.49, y);
    p.lineTo(x, y);
    p.lineTo(x + 4, y - 3);
    p.moveTo(x, y);
    p.lineTo(x + 4, y + 3);
    p.stroke();
  }
  const sphere = p.createLinearGradient(-r, 0, r, 0);
  for (const [pos, colour] of [
    [0, '#243752'],
    [0.24, '#090e22'],
    [0.46, '#192947'],
    [0.5, '#935b5b'],
    [0.56, '#f0b574'],
    [0.62, '#60b1bf'],
    [0.86, '#2a7298'],
    [1, '#83d4e9'],
  ] as const)
    sphere.addColorStop(pos, colour);
  circle(0, 0, r);
  p.fillStyle = sphere;
  p.fill();
  p.strokeStyle = '#bddef899';
  p.stroke();
  const curve = (along: (t: number) => ReturnType<typeof point>, colour: string, back = false) => {
    p.beginPath();
    let connected = false;
    for (let i = 0; i <= 96; i++) {
      const { x, y, z } = along(i / 96);
      if (z >= 0 === back) {
        connected = false;
        continue;
      }
      if (connected) p.lineTo(r * x, r * y);
      else p.moveTo(r * x, r * y);
      connected = true;
    }
    p.strokeStyle = colour;
    p.stroke();
  };
  p.lineWidth = 0.75;
  for (let lat = -75; lat <= 75; lat += 15)
    curve((t) => point(lat, t * 24), lat === 0 ? '#d0f0fe8f' : '#b6dcff39');
  for (let i = 0; i < 16; i++) curve((t) => point(-90 + t * 180, hour + 1.5 * i), '#d3edff2e');
  p.font = '10px system-ui';
  p.textAlign = 'center';
  p.textBaseline = 'middle';
  for (const pole of [-90, 90]) {
    const { x, y } = point(pole, 0);
    p.strokeStyle = '#b5c8d9';
    p.beginPath();
    p.moveTo(r * x, r * y);
    p.lineTo(1.19 * r * x, 1.19 * r * y);
    p.stroke();
    p.fillStyle = '#ebf4ff';
    p.fillText(pole > 0 ? 'N' : 'S', 1.31 * r * x, 1.31 * r * y);
  }
  p.lineWidth = 1.65;
  p.setLineDash([2, 3]);
  curve((t) => point(latitude, 24 * t), gold, true);
  p.setLineDash([]);
  curve((t) => point(latitude, 24 * t), gold);
  const { x, y, z } = point(latitude, hour);
  circle(r * x, r * y, 4.8);
  p.strokeStyle = z > 0 ? '#0b1b2c' : gold;
  p.fillStyle = z > 0 ? gold : '#0b1b2c';
  p.fill();
  p.stroke();
  p.restore();
}

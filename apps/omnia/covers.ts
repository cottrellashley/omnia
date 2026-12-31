import { paintStop } from './miniatures.ts';

// Twelve illustrations in reading order, four columns by three rows. Match the
// subject, never the display name. A different New York keeps its own drawing.
const subjects = [
  'block:cosmos/universe',
  'block:cosmos/milky-way',
  'block:cosmos/near-stars',
  'block:cosmos/oort-cloud',
  'block:cosmos/solar-system',
  'block:cosmos/earth',
  'block:new-york/town',
  'block:new-york/soho',
  'block:new-york/house',
  'block:new-york/brick',
  'block:cosmos/sun',
  'block:cosmos/moon',
];

/** Load only for a visible stop with artwork. A slow or missing image leaves
 * the scale drawings usable. Revisit the current row when the sheet arrives. */
export function covers(refresh: () => void) {
  let sheet: HTMLImageElement | undefined;
  return (canvas: HTMLCanvasElement, thing: string, name: string, width: number) => {
    const at = subjects.indexOf(thing);
    if (at >= 0 && !sheet) {
      sheet = new Image();
      sheet.onload = refresh;
      sheet.src = new URL('./atlas-studies.webp', import.meta.url).href;
    }
    if (at < 0 || !sheet?.naturalWidth) {
      paintStop(canvas, name, width);
      return;
    }
    const w = sheet.naturalWidth / 4;
    const h = sheet.naturalHeight / 3;
    // Inset the crop to keep neighbouring scenes out of the downsampled edge.
    canvas.width = Math.floor(w - 6);
    canvas.height = Math.floor(h - 6);
    canvas
      .getContext('2d')
      ?.drawImage(
        sheet,
        (at % 4) * w + 3,
        Math.floor(at / 4) * h + 3,
        canvas.width,
        canvas.height,
        0,
        0,
        canvas.width,
        canvas.height,
      );
    canvas.dataset.illustrated = '';
  };
}

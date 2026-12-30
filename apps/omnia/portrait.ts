import { paintSpace } from './filaments.ts';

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

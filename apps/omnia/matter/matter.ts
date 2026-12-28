import { centre, type MatterAsset } from './relief.ts';

export { type MatterAsset, readMatter } from './relief.ts';

/** Scale a patch from fixed metres into the drawing. Bring out finer detail only as its grains become visible. */
export function layerAt(asset: MatterAsset, index: number, widthInMetres: number, seed: number) {
  const layer = asset.layers[index];
  if (!layer || !Number.isFinite(widthInMetres) || widthInMetres <= 0)
    throw new RangeError('Give a positive view width in metres and a layer in the material.');
  const span = layer.metres / widthInMetres;
  const t = Math.max(0, Math.min(1, (Math.log2(span) + 6.25) / 3.75));
  return { centre: centre(seed, index), span, alpha: layer.strength * t * t * (3 - 2 * t) };
}

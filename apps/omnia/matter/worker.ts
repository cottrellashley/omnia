import { type MatterAsset, patch } from './relief.ts';

/** A job belongs to one material. The page stops this worker if the surface changes. */
self.onmessage = ({ data }: { data: { asset: MatterAsset; size: number } }) => {
  for (const [index] of data.asset.layers.entries()) {
    const pixels = patch(data.asset, index, data.size);
    self.postMessage({ index, pixels }, { transfer: [pixels.buffer] });
  }
};

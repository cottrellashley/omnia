import { type PackedPage, type UnpackedGround, unpackGround } from '../shapes/page-of-ground.ts';

/** A page that is handed over, and what comes back for it. Several are away at once, so each has a number. */
export interface Handed extends PackedPage {
  readonly at: number;
}
export type HandedBack =
  { readonly at: number; readonly ground: UnpackedGround } | { readonly at: number; readonly failed: string };

/** A worker that unpacks pages of ground as they come. */
addEventListener('message', async ({ data }: MessageEvent<Handed>) => {
  const { at } = data;
  try {
    const ground = await unpackGround(data);
    const { heights, histories, sky } = ground;
    const answer: HandedBack = { at, ground };
    postMessage(answer, { transfer: [heights.buffer, histories.buffer, sky.buffer] });
  } catch (error) {
    const answer: HandedBack = { at, failed: error instanceof Error ? error.message : String(error) };
    postMessage(answer);
  }
});

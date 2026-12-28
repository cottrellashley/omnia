/** What the worker sends back: the page, and how long it worked on it, in milliseconds. */
export interface Unpacked {
  readonly page: ArrayBuffer;
  readonly ms: number;
}

/** A worker that unpacks one page at a time. */
addEventListener('message', async ({ data }: MessageEvent<ArrayBuffer>) => {
  const from = performance.now();
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const page = await new Response(stream).arrayBuffer();
  const answer: Unpacked = { page, ms: performance.now() - from };
  postMessage(answer, { transfer: [page] });
});

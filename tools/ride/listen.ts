/*
 * What is read inside the page and its workers while they are ridden. The engine and the page know nothing of it. Each
 * function here goes over to the browser as text, so it uses nothing from outside itself. All times are milliseconds
 * since the page was opened.
 */

/** One picture that the engine told of. */
export interface Heard {
  readonly at: number;
  /** It grows by one in each picture's time, so a step of more than 1 means pictures that were left out. */
  readonly picture: number;
  readonly settled: 'yes' | 'time runs' | 'on its way' | 'still coarse' | 'not here yet';
  /** The width of the view, in metres. */
  readonly width: number;
  /** How many pixels the chip drew. */
  readonly pixels: number;
}

/** Something that took time, by when it began. */
export type Took = readonly [at: number, lasted: number];

/**
 * When the chip began and ended each pass of a picture, by its own clock, in ns counted from the first of them. The first
 * is 1, because 0 is an instant that the chip never wrote down. Both are 0 for a pass that the picture went without. `at` is
 * when the picture was made.
 */
export type Stamped = readonly [at: number, passes: readonly string[], instants: readonly number[]];

/** A shader that was built for the chip, by its name. The browser builds several at once. */
export type Built = readonly [at: number, lasted: number, shader: string];

/** A file that came over the line. */
export type Came = readonly [at: number, lasted: number, bytes: number];

/** How many bytes the textures and the buffers on the chip take, each time that a new one is made. */
export type Room = readonly [at: number, bytes: number];

/** The instant of a refresh. */
export type Refresh = readonly [at: number];

export interface Gathered {
  readonly heard: readonly Heard[];
  /** The turns of the engine's thread that handed a picture over. */
  readonly turns: readonly Took[];
  /** From handing work over to the chip until it was done. A chip with little to do is slow to start. */
  readonly chip: readonly Took[];
  /** The same by the clock of the chip, for browsers that let a page read it. */
  readonly stamped: readonly Stamped[];
  readonly built: readonly Built[];
  readonly files: readonly Came[];
  readonly room: readonly Room[];
  /** When the thread of the page and that of the engine each had a refresh of the screen. A thread that is busy has none. */
  readonly page: readonly Refresh[];
  readonly engine: readonly Refresh[];
  /** What went wrong, and what the engine told of its chip. */
  readonly said: readonly string[];
}

/** A line that is slower than the one that the pages really come over. */
export interface Line {
  readonly megabitsASecond: number;
  /** From a question to the first of its answer, in milliseconds. */
  readonly roundTrip: number;
  /**
   * How long the host takes for an answer besides, in milliseconds. That is the middle of many. Each answer takes another
   * time, and the slowest 5 of 100 take more than three times as long, as at the host of the public page.
   */
  readonly host?: number;
}

/** The name of the channel on which the workers tell the page what they saw. */
export const CHANNEL = 'ride';

/**
 * Runs in each worker, before anything of ours does, and before `listenInWorker`. What the worker asks for comes as if over
 * such a line: a round trip and the time of the host after it was asked for, and one answer after the other, whichever worker asked. What the
 * browser still has comes at once.
 */
export function slowInWorker({ megabitsASecond, roundTrip, host = 0 }: Line): void {
  const plainFetch = fetch;
  const read = performance.getEntriesByType.bind(performance);
  const clear = performance.clearResourceTimings.bind(performance);
  const until = (time: number) => new Promise((then) => setTimeout(then, time - performance.now()));
  const hostTakes = () => {
    const even = Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
    return host * Math.exp(0.7 * even);
  };
  /**
   * The browser's record of each request, with the time of this line in it. The engine learns from that how fast the line
   * is. A record only shows once its answer is here. The browser's own is written far earlier than that.
   */
  let records: PerformanceResourceTiming[] = [];
  /** Those of the browser. It keeps 250, so all are taken out each time and wait here for their answer. */
  const real = new Map<string, PerformanceResourceTiming>();
  const realOf = (address: string) => {
    for (const record of read('resource')) real.set(record.name, record as PerformanceResourceTiming);
    clear();
    const record = real.get(address);
    real.delete(address);
    return record;
  };
  globalThis.fetch = async (asked, how) => {
    const from = performance.now() + roundTrip + hostTakes();
    const answer = await plainFetch(asked, how);
    const bytes = await answer.arrayBuffer();
    const record = realOf(answer.url);
    if (record?.transferSize !== 0) {
      await until(from);
      // The line is shared by all workers, and only one of them holds this lock at a time.
      await navigator.locks.request('the line', async () => {
        const size = record?.transferSize ?? bytes.byteLength;
        const end = performance.now() + (8 * size) / (1000 * megabitsASecond);
        await until(end - 2);
        // A timer comes a millisecond or two late, which is as long as a small page takes.
        while (performance.now() < end);
      });
    }
    how?.signal?.throwIfAborted();
    records.push({
      name: answer.url,
      responseEnd: performance.now(),
      transferSize: record?.transferSize ?? bytes.byteLength,
    } as PerformanceResourceTiming);
    const { status, statusText, headers } = answer;
    const slowed = new Response(status === 204 ? null : bytes, { status, statusText, headers });
    Object.defineProperty(slowed, 'url', { value: answer.url });
    return slowed;
  };
  performance.getEntriesByType = (kind) => (kind === 'resource' ? [...records] : read(kind));
  performance.clearResourceTimings = () => {
    records = [];
  };
}

/**
 * Runs in each worker, before anything of ours does. A machine keeps the shaders that it has built, so only the first visit
 * waits for them. With `salt`, a number from 1 to 9999, every shader is told a little differently from any before. So the
 * machine builds it once more, and what it draws looks the same.
 */
export function listenInWorker(name: string, salt?: number): void {
  const channel = new BroadcastChannel(name);
  const now = () => performance.timeOrigin + performance.now();
  const plainFetch = fetch;
  globalThis.fetch = async (...asked) => {
    const at = now();
    const answer = await plainFetch(...asked);
    const whole = answer.clone().arrayBuffer();
    whole.then(
      ({ byteLength }) => channel.postMessage({ files: [at, now() - at, byteLength] }),
      () => undefined,
    );
    return answer;
  };
  if (!('GPUQueue' in globalThis)) return;
  let handedOver = 0;
  const { submit } = GPUQueue.prototype;
  GPUQueue.prototype.submit = function (...work) {
    const at = now();
    handedOver += 1;
    submit.apply(this, work);
    this.onSubmittedWorkDone().then(
      () => channel.postMessage({ chip: [at, now() - at] }),
      () => undefined,
    );
    return undefined;
  };
  // The engine has its passes timed, and reads the times out of a few buffers. Here they are read along with it.
  const stamps = new Map<number, { readonly pass: string; readonly at: number }>();
  const note = ({ label = '', timestampWrites }: GPURenderPassDescriptor | GPUComputePassDescriptor = {}) => {
    const stamp = timestampWrites?.beginningOfPassWriteIndex;
    if (stamp !== undefined) stamps.set(stamp, { pass: label, at: now() });
  };
  const { beginRenderPass, beginComputePass } = GPUCommandEncoder.prototype;
  GPUCommandEncoder.prototype.beginRenderPass = function (asked) {
    note(asked);
    return beginRenderPass.call(this, asked);
  };
  GPUCommandEncoder.prototype.beginComputePass = function (asked) {
    note(asked);
    return beginComputePass.call(this, asked);
  };
  // Some chips write nothing down for a pass that has no work. Then the instant of an older picture still stands there, and
  // it counts as 0, as it does for the engine.
  const lastAt = new Map<number, bigint>();
  const newOnly = (instant: bigint, place: number) => {
    const isOld = lastAt.get(place) === instant;
    if (instant > 0n) lastAt.set(place, instant);
    return isOld ? 0n : instant;
  };
  const { getMappedRange } = GPUBuffer.prototype;
  GPUBuffer.prototype.getMappedRange = function (...part) {
    const range = getMappedRange.apply(this, part);
    const place = /^timers, on their way (\d+)$/.exec(this.label)?.[1];
    if (place === undefined) return range;
    const stood = [...new BigInt64Array(range)];
    const read = stood.map((instant, at) => newOnly(instant, Number(place) * stood.length + at));
    const first = read.find((instant) => instant > 0n) ?? 0n;
    // Two instants for each pass that has ever run. Both are 0 where this picture went without it.
    const own = read.flatMap((from, at) => {
      const stamp = stamps.get(Number(place) * read.length + at);
      return stamp ? [{ ...stamp, instants: [from, read[at + 1] ?? 0n] }] : [];
    });
    if (first > 0n) {
      const at = Math.max(...own.map((one) => one.at));
      const instants = own.flatMap((one) => {
        return one.instants.map((instant) => (instant > 0n ? Number(instant - first) + 1 : 0));
      });
      channel.postMessage({ stamped: [at, own.map(({ pass }) => pass), instants] });
    }
    return range;
  };
  const { createShaderModule, createRenderPipelineAsync, createComputePipelineAsync } = GPUDevice.prototype;
  if (salt !== undefined) {
    const half = (0.5 + salt / 1e7).toFixed(7);
    GPUDevice.prototype.createShaderModule = function (asked) {
      return createShaderModule.call(this, { ...asked, code: asked.code.replace(/\b0\.5\b/g, half) });
    };
  }
  const watched = <Asked extends GPUPipelineDescriptorBase, Pipeline>(
    build: (this: GPUDevice, asked: Asked) => Promise<Pipeline>,
  ) => {
    return function (this: GPUDevice, asked: Asked): Promise<Pipeline> {
      const at = now();
      const building = build.call(this, asked);
      const { label = 'a shader without a name' } = asked;
      building.then(
        () => channel.postMessage({ built: [at, now() - at, label] }),
        () => undefined,
      );
      return building;
    };
  };
  GPUDevice.prototype.createRenderPipelineAsync = watched(createRenderPipelineAsync);
  GPUDevice.prototype.createComputePipelineAsync = watched(createComputePipelineAsync);
  const plainRefresh = requestAnimationFrame;
  globalThis.requestAnimationFrame = (turn) =>
    plainRefresh((time) => {
      const [at, before] = [now(), handedOver];
      channel.postMessage({ engine: [at] });
      turn(time);
      if (handedOver > before) channel.postMessage({ turns: [at, now() - at] });
    });
  let held = 0;
  const count = <Made extends GPUTexture | GPUBuffer>(made: Made, bytes: number): Made => {
    held += bytes;
    channel.postMessage({ room: [now(), held] });
    const destroy: () => void = made.destroy;
    let isGone = false;
    made.destroy = () => {
      if (!isGone) held -= bytes;
      isGone = true;
      destroy.call(made);
    };
    return made;
  };
  const { createTexture, createBuffer } = GPUDevice.prototype;
  GPUDevice.prototype.createTexture = function (asked) {
    const made = createTexture.call(this, asked);
    const { format, width, height, depthOrArrayLayers, mipLevelCount, sampleCount } = made;
    const isPacked = /^(?:bc|etc|eac|astc)/.test(format);
    const deep = Number(/(?:8|16|32)/.exec(format)?.[0] ?? 32) / 8;
    const channels = /^(?:rgba|bgra)/.test(format) ? 4 : /^rg/.test(format) ? 2 : 1;
    const aPixel = isPacked ? 1 : /^(?:rgb10|rg11|rgb9)/.test(format) ? 4 : deep * channels;
    let pixels = 0;
    for (let level = 0; level < mipLevelCount; level += 1) {
      pixels += Math.max(1, width >> level) * Math.max(1, height >> level);
    }
    return count(made, pixels * depthOrArrayLayers * sampleCount * aPixel);
  };
  GPUDevice.prototype.createBuffer = function (asked) {
    return count(createBuffer.call(this, asked), asked.size);
  };
}

/** Runs in the page, before anything of ours does. The engine tells the page of each picture through a port. */
export function listenInPage(name: string): void {
  const fresh = () => {
    const lists = ['heard', 'turns', 'chip', 'stamped', 'built', 'files', 'room', 'page', 'engine', 'said'];
    return Object.fromEntries(lists.map((list) => [list, []]));
  };
  let gathered: Record<string, unknown[]> = fresh();
  let last: unknown;
  const own = Object.getOwnPropertyDescriptor(MessagePort.prototype, 'onmessage');
  if (!own?.set) throw new Error('This browser has no ports that can be listened at.');
  const { set } = own;
  Object.defineProperty(MessagePort.prototype, 'onmessage', {
    ...own,
    set(this: MessagePort, hear: ((event: MessageEvent) => void) | null) {
      set.call(this, (event: MessageEvent) => {
        const { data } = event;
        if (data?.settled !== undefined && data.view) {
          const { picture, settled, view, quality } = data;
          const pixels = quality.across * quality.down;
          last = { at: performance.now(), picture, settled, width: view.width, pixels };
          gathered.heard?.push(last);
        } else if (data?.chip === 'open') {
          const { vendor, architecture, isSoftware } = data.about;
          gathered.said?.push(`chip ${isSoftware ? 'software' : 'real'} ${vendor} ${architecture}`);
        } else if (data?.broken ?? data?.why) gathered.said?.push(`fault ${JSON.stringify(data)}`);
        hear?.call(this, event);
      });
    },
  });
  new BroadcastChannel(name).onmessage = ({ data }: MessageEvent<Record<string, [number, ...unknown[]]>>) => {
    for (const [kind, [at, ...rest]] of Object.entries(data)) {
      gathered[kind]?.push([at - performance.timeOrigin, ...rest]);
    }
  };
  const refresh = (): undefined => {
    gathered.page?.push([performance.now()]);
    requestAnimationFrame(refresh);
  };
  requestAnimationFrame(refresh);
  Object.assign(globalThis, {
    ridden: {
      /** The last picture that was told of. */
      last: () => last,
      take() {
        const taken = gathered;
        // What the chip holds stays as it was until something else is made.
        gathered = { ...fresh(), room: taken.room?.slice(-1) ?? [] };
        return taken;
      },
    },
  });
}

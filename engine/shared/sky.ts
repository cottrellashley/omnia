import { SKY } from '../../kit/looks/sky.ts';
import type { Chip } from '../gpu/chip.ts';
import { makeCubeMap } from '../gpu/pools.ts';

/** So often the map is asked for when the line fails, with twice as long a wait after each time, in ms. */
const [TRIES, WAIT] = [8, 1000] as const;
/** For how long clouds come in, in ms, where a picture was shown without them. */
const COMES_IN = 700;
/**
 * So many bytes of the file go to the chip for one picture while the view moves, and while it rests. A browser hands over four
 * for each pixel. All 36 MiB of them at once would hold up the pictures for as long as several of them take. It is as much as
 * docs/limits.md allows. A software chip takes far longer for a picture than for all of them, so there they go at once.
 */
const [WHILE_MOVING, AT_REST] = [2 ** 20, 2 ** 22];

/** The file, once it is here. A chip that is lost takes the map along, and the next one gets it from this. */
let file: Blob | undefined;

/**
 * The map of a sky on the chip. It is fetched once a picture has clouds in it, because many never do. No picture waits for
 * it. Until it is here the sky is clear, and then the clouds come in.
 */
export class SkyMap {
  readonly map: GPUTexture;
  readonly #chip: Chip;
  #coming: Promise<void> | undefined;
  #state: 'not here' | 'on its way' | 'here' | 'lost' = 'not here';
  /** The file while it goes to the chip, some rows for each picture. */
  #laying: Laying | undefined;
  /** When they began to come in, by the clock of the page. */
  #since: number | undefined;
  /** How much of its clouds the last picture showed, from 0 to 1. */
  #shown = 0;

  constructor(chip: Chip) {
    this.#chip = chip;
    this.map = makeCubeMap(chip, 'sky', { side: SKY.side, copies: SKY.copies });
  }

  /** Whether the last picture had all of its clouds, or as many as it will ever have. */
  get isWhole(): boolean {
    return this.#coming === undefined || this.#state === 'lost' || this.#shown === 1;
  }

  /** Whether a picture that is drawn now shows more of them than the last one did, or takes in more of the map. */
  get hasMore(): boolean {
    return this.#state === 'on its way' || (this.#state === 'here' && this.#shown < 1);
  }

  /**
   * How much of its clouds a picture shows that is drawn now. It takes the next rows of the map in as well. `isMoving` is for
   * a picture of a view that moves.
   */
  next(isMoving = false): number {
    if (this.#laying) {
      const { width, height } = this.#laying.sides;
      const bytes = isMoving ? WHILE_MOVING : AT_REST;
      this.#lay(this.#laying, this.#chip.about.isSoftware ? height : Math.floor(bytes / 4 / width));
    } else if (this.hasMore) {
      const now = performance.now();
      this.#since ??= now;
      this.#shown = Math.min(1, (now - this.#since) / COMES_IN);
    }
    return this.#shown;
  }

  /** Told that there are clouds in the picture. The first time that sets off the fetching. */
  want(): void {
    this.#coming ??= this.#fetch();
  }

  /** Fetches the clouds, and waits for them. From then on every picture has all of them at once. */
  async whole(): Promise<void> {
    this.want();
    await this.#coming;
    if (this.#laying) this.#lay(this.#laying, this.#laying.sides.height);
    if (this.#state === 'here') this.#shown = 1;
  }

  async #fetch(): Promise<void> {
    try {
      file ??= await fetched(SKY.address);
      // The browser is to hand over the numbers as they stand in the file, and not as colours of its own screen.
      const sides = await createImageBitmap(file, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      this.#laying = { sides, flat: placeFor(this.#chip, sides), rows: 0 };
      this.#state = 'on its way';
    } catch (error) {
      this.#state = 'lost';
      console.error(`The map of the sky did not come, so no picture has any clouds. ${error}`);
    }
  }

  /** Hands over so many more rows of the file. After the last of them the chip lays the sides out. */
  #lay(laying: Laying, rows: number): void {
    const { sides, flat } = laying;
    const next = Math.min(rows, sides.height - laying.rows);
    const origin = [0, laying.rows];
    this.#chip.device.queue.copyExternalImageToTexture({ source: sides, origin }, { texture: flat, origin }, [
      sides.width,
      next,
    ]);
    laying.rows += next;
    if (laying.rows < sides.height) return;
    layOut(this.#chip, flat, this.map);
    flat.destroy();
    sides.close();
    this.#laying = undefined;
    this.#state = 'here';
  }
}

/** The file on its way to the chip: as the browser took it apart, where it goes, and how many of its rows are there. */
interface Laying {
  readonly sides: ImageBitmap;
  readonly flat: GPUTexture;
  rows: number;
}

async function fetched(address: string): Promise<Blob> {
  for (let tried = 1; ; tried += 1) {
    try {
      // The browser may have kept the word that there is no such file. So from the second time on the host itself is asked.
      const answer = await fetch(address, { priority: 'low', cache: tried === 1 ? 'default' : 'reload' });
      if (!answer.ok) throw new Error(`${address} gave ${answer.status}.`);
      return await answer.blob();
    } catch (error) {
      if (tried === TRIES) throw error;
      await new Promise((then) => setTimeout(then, WAIT * 2 ** (tried - 1)));
    }
  }
}

/** Room on the chip for the file as it is. It is needed only until the sides are laid out. */
function placeFor({ device }: Chip, { width, height }: ImageBitmap): GPUTexture {
  const { RENDER_ATTACHMENT, COPY_DST, COPY_SRC } = GPUTextureUsage;
  return device.createTexture({
    label: 'the file of the sky',
    size: [width, height],
    format: 'r8unorm',
    usage: RENDER_ATTACHMENT | COPY_DST | COPY_SRC,
  });
}

/** Copies the sides out of the file to their places. The chip does all of it. */
function layOut({ device }: Chip, flat: GPUTexture, map: GPUTexture): void {
  const { side, copies } = SKY;
  const encoder = device.createCommandEncoder({ label: 'sky' });
  let top = 0;
  for (let copy = 0; copy <= copies; copy += 1) {
    const across = side / 2 ** copy;
    const left = copy === 0 ? 0 : 3 * side;
    for (let face = 0; face < 6; face += 1) {
      encoder.copyTextureToTexture(
        { texture: flat, origin: [left + (face % 3) * across, top + Math.floor(face / 3) * across] },
        { texture: map, mipLevel: copy, origin: [0, 0, face] },
        [across, across],
      );
    }
    // The first copy stands beside the sides themselves, and each next one under the one before.
    if (copy > 0) top += 2 * across;
  }
  device.queue.submit([encoder.finish()]);
}

import type { Offset } from '../../../contract/plane.ts';
import type { Stretch, TreeStood } from '../../../kit/templates/crowd/packed.ts';
import type { randomWholes } from '../../random.ts';

/* Trees and stretches of lines by chance, on the steps that a page has, so that they come back as they are. */

type Random = ReturnType<typeof randomWholes>;

export function someTrees(random: Random): readonly TreeStood[] {
  return Array.from({ length: random(1, 60) }, () => ({
    at: [random(-360, 361) / 4, random(-360, 361) / 4] as const,
    up: random(-60, 61) / 4,
    high: random(1, 160) / 4,
    wide: random(1, 100) / 4,
  }));
}

/** A stretch of a line that is up to 5 km long. */
export function someStretch(random: Random): Stretch {
  const corners = [{ at: [random(-900, 901) / 16, random(-900, 901) / 16] as Offset, up: 0 }];
  for (let more = random(1, 23); more > 0; more -= 1) {
    const [right, ahead] = (corners.at(-1) as (typeof corners)[0]).at;
    const step = () => (random(0, 2) ? 1 : -1) * random(16, 500);
    corners.push({ at: [right + step() / 16, ahead + step() / 16], up: random(-80, 81) / 16 });
  }
  const own = lengthOf(corners.map(({ at }) => at));
  const long = Math.ceil(own * 16 + random(0, 40_000)) / 16;
  return {
    long,
    begins: random(0, Math.floor((long - own) * 16) + 1) / 16,
    rounds: random(0, 3) ? random(1, 900) : 0,
    isRound: random(0, 2) === 1,
    chance: random(0, 256),
    files: Array.from({ length: random(1, 4) }, () => ({
      aside: random(-160, 161) / 16,
      many: random(1, 200),
    })),
    corners,
  };
}

export function lengthOf(line: readonly Offset[]): number {
  return line.slice(1).reduce((sum, [right, ahead], at) => {
    const [x, y] = line[at] as Offset;
    return sum + Math.hypot(right - x, ahead - y);
  }, 0);
}

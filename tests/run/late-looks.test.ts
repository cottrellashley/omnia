import { afterEach, expect, test, vi } from 'vitest';
import type { Pools } from '../../engine/draw/draw.ts';
import { Slots } from '../../engine/gpu/slots.ts';
import type { Screen } from '../../engine/run/screen.ts';
import { coarser, cooked } from '../cook/cooked.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { Host, pagesOn } from './host.ts';
import { Visitor } from './visitor.ts';

/*
 * What looks are made of can come after the first picture, as the clouds do. No page tells of it, so the engine has to
 * draw again on its own.
 */

afterEach(() => vi.unstubAllGlobals());

const [ALL, SOME] = [8, 100];

/** A screen that counts its pictures. What it lacks comes when it is told so, and then goes over some pictures. */
class MadeUpScreen implements Screen {
  readonly pools = {
    tiles: { pool: { write() {} }, across: 1 },
    looks: { pool: { slots: new Slots(64), write() {} }, across: 1 },
    stays: { write() {} },
  } as unknown as Pools;
  readonly drawnAt = (size: { across: number; down: number }) => size;
  readonly often = 'as a rule';
  readonly leansBack = false;
  late() {}
  readonly canDraw = () => true;
  drawn = 0;
  isHere = false;
  #shown = 0;

  get isWhole(): boolean {
    return this.#shown === ALL;
  }

  get hasMore(): boolean {
    return this.isHere && this.#shown < ALL;
  }

  prepareForSamples(): void {}

  draw(): void {
    this.drawn += 1;
    if (this.hasMore) this.#shown += 1;
  }
}

test('a picture is drawn again until it has all that came late, and only then it is settled', {
  timeout: 60_000,
}, async () => {
  const world = coarser(tinyWorld('one'), 3);
  const { shelf } = await cooked(world);
  const screen = new MadeUpScreen();
  const visitor = new Visitor(new Host(await pagesOn(shelf)), world.release.name, { screen });
  visitor.goOn(3000);
  expect(visitor.parts.plan?.needs).toEqual([]);
  expect(visitor.shown?.settled).toBe('still coarse');

  // While nothing comes, there is nothing to draw.
  const before = screen.drawn;
  visitor.goOn(SOME);
  expect(screen.drawn).toBe(before);

  screen.isHere = true;
  visitor.goOn(10 * SOME);
  expect(screen.drawn).toBe(before + ALL);
  expect(visitor.shown?.settled).toBe('yes');
});

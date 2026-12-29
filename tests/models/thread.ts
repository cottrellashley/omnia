import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { nameAt } from '../../contract/pages.ts';
import type { View, Window } from '../../contract/view.ts';
import type { CookedPage } from '../../engine/load/fetcher/cooked.ts';
import type { Errand, Told } from '../../engine/load/fetching.ts';
import { HomeLine } from '../home-line.ts';

/*
 * How long the engine's own thread takes for each picture of a zoom, with real pages and without a chip or a browser. The
 * brain and the loader are the real ones. The line, the host and the fetchers are imitated in steps of 1 ms.
 *
 *     node tests/models/thread.ts --pages cooked/cosmos/pages --from 20000 --to 200
 *
 * `--line 100,20,40` is a line of 100 Mbit/s with a round trip of 20 ms and a host that takes 40 ms for a file. `--engine`
 * is the root of another working tree. Run both at the same time, or one after the other a few times: the times of a
 * machine in the cloud change by half from one minute to the next. `--cpu-prof` of Node says which functions take them.
 */

const { values: asked } = parseArgs({
  options: {
    pages: { type: 'string', default: 'cooked/cosmos/pages' },
    release: { type: 'string', default: 'cosmos' },
    from: { type: 'string', default: '20000' },
    to: { type: 'string', default: '200' },
    line: { type: 'string', default: '100,20,40' },
    engine: { type: 'string', default: '.' },
  },
});

/** How fast the wheel goes in doublings a second, and how many pictures come in one. */
const [DOUBLINGS, PICTURES] = [3.3, 120];
/** How many threads unpack, and how many bytes one of them unpacks in a ms. */
const [FETCHERS, UNPACKS] = [3, 150_000];

const engine = resolve(asked.engine);
const { wire } = (await import(
  join(engine, 'engine/run/wire.ts')
)) as typeof import('../../engine/run/wire.ts');
const { cookedForm } = (await import(
  join(engine, 'engine/load/fetcher/cooked.ts')
)) as typeof import('../../engine/load/fetcher/cooked.ts');

interface Job extends Errand {
  readonly name: string;
  readonly file: Uint8Array<ArrayBuffer> | undefined;
}

const [megabits = 100, roundTrip = 20, atHost = 0] = asked.line.split(',').map(Number);
const line = new HomeLine<Job>(megabits, roundTrip);
let clock = 1e6;
/** When the engine's own thread began to work, by the clock of this machine. While it works, its time goes on as well. */
let began: number | undefined;
let hear: (news: readonly Told<CookedPage>[]) => void = () => {};
const sent: Promise<void>[] = [];
let waiting: { readonly at: number; readonly job: Job }[] = [];
let news: { readonly at: number; readonly told: Told<CookedPage> }[] = [];
const kept = new Set<string>();
const free = Array.from({ length: FETCHERS }, () => 0);

const parts = wire({
  release: asked.release,
  now: () => clock + (began === undefined ? 0 : performance.now() - began),
  fetchersFor: (told) => {
    hear = told;
    return { send: (errand) => void sent.push(send(errand)), callBack: () => {} };
  },
});

async function send(errand: Errand): Promise<void> {
  const { get } = errand;
  const name = 'page' in get ? get.page : await nameAt(get.address);
  const path = join(asked.pages, name);
  const job = { ...errand, name, file: existsSync(path) ? new Uint8Array(readFileSync(path)) : undefined };
  if (kept.has(name)) await arrives(job, false);
  else waiting.push({ at: clock + atHost, job });
}

/** A page is here, and one of the threads that unpack takes it. */
async function arrives({ errand, get, name, file }: Job, cameOverLine: boolean): Promise<void> {
  kept.add(name);
  if (!file) {
    news.push({ at: clock, told: { errand, failed: 'not there', why: 'The cook has not made it.' } });
    return;
  }
  news.push({ at: clock, told: { errand, here: clock, cameOverLine } });
  const { unpacked, bytes } =
    'page' in get ? await cookedForm.content(file, name) : await cookedForm.directory(file, get.address);
  const own = errand % FETCHERS;
  const at = Math.max(free[own] ?? 0, clock) + 1 + bytes / UNPACKS;
  free[own] = at;
  news.push({ at, told: { errand, unpacked, bytes } });
}

/** Lets 1 ms go by. Gives how long the engine's own thread took for what came in it. */
async function goOn(): Promise<number> {
  await Promise.all(sent.splice(0));
  clock += 1;
  for (const { job } of waiting.filter(({ at }) => at <= clock)) line.ask(job, job.file?.byteLength ?? 300);
  waiting = waiting.filter(({ at }) => at > clock);
  for (const job of line.step()) await arrives(job, true);
  const due = news.filter(({ at }) => at <= clock);
  news = news.filter(({ at }) => at > clock);
  return due.length === 0 ? 0 : timed(() => hear(due.map(({ told }) => told)));
}

function timed(work: () => void): number {
  began = performance.now();
  work();
  const took = performance.now() - began;
  began = undefined;
  return took;
}

const size = { across: 3024, down: 1720 };
const window: Window = { ...size, quality: { ...size, pictures: PICTURES }, beat: 0 };
let pictures = 0;

interface Took {
  readonly width: number;
  readonly plan: number;
  readonly order: number;
  readonly all: number;
  readonly isLacking: boolean;
}

async function picture(view: View, isMoving: boolean, hasJumped = false): Promise<Took> {
  const takeIn = timed(() => parts.takeIn());
  let held: ReturnType<typeof parts.show> | undefined;
  const plan = timed(() => {
    held = parts.show(view, window, 'paper' as never);
  });
  const order = timed(() => parts.moved(isMoving, hasJumped));
  pictures += 1;
  let told = 0;
  for (const next = Math.round((1000 * pictures) / PICTURES); clock - 1e6 < next; ) told += await goOn();
  const isLacking = isMoving ? (parts.plan?.needs.length ?? 0) > 0 : held !== 'all';
  return { width: view.width, plan, order, all: takeIn + plan + order + told, isLacking };
}

async function rest(view: View): Promise<void> {
  await picture(view, false, true);
  for (let still = 0, tries = 0; still < 10 && tries < 2_000; tries += 1) {
    still = (await picture(view, false)).isLacking ? 0 : still + 1;
  }
}

async function zoom(from: View, to: number): Promise<{ view: View; took: Took[] }> {
  const took: Took[] = [];
  let view = from;
  while (Math.abs(Math.log2(view.width / to)) > 0.02 && took.length < 10_000) {
    const left = Math.log2(to / view.width);
    const step = Math.sign(left) * Math.min(Math.abs(left), DOUBLINGS / PICTURES);
    view = parts.moves.zoomed(view, view.width * 2 ** step) ?? view;
    took.push(await picture(view, true));
  }
  return { view, took };
}

/** The middle, 95 of 100 and the longest. */
function said(of: readonly number[]): string {
  const row = of.toSorted((a, b) => a - b);
  return [0.5, 0.95, 1].map((share) => row[Math.floor(share * (row.length - 1))]?.toFixed(1)).join(', ');
}

function tell(way: string, took: readonly Took[]): void {
  for (const [power, own] of Map.groupBy(took, ({ width }) => Math.floor(Math.log10(width)))) {
    const of = (what: 'plan' | 'order' | 'all') => said(own.map((one) => one[what]));
    const lacking = own.filter(({ isLacking }) => isLacking).length;
    console.log(
      `${way} 1e${power} m, ${own.length} pictures: ${of('all')} ms (plan ${of('plan')}; what to ask for ${of('order')}), ${lacking} lack a page`,
    );
  }
}

while (!parts.release) {
  parts.takeIn();
  parts.moved(false, false);
  await goOn();
}
const start: View = { ...parts.release.firstView, width: Number(asked.from) };
await rest(start);
console.log('Middle, 95 of 100 and longest, for one picture:');
const there = await zoom(start, Number(asked.to));
tell('In ', there.took);
await rest(there.view);
tell('Out', (await zoom(there.view, Number(asked.from))).took);
process.exit(0);

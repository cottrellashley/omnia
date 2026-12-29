import { describe, expect, test } from 'vitest';
import { keyOf, type Wanted } from '../../engine/load/fetching.ts';
import { randomWholes } from '../random.ts';
import { pages, Rehearsal } from './rehearsal.ts';

const directory = (piece: number) => ({ address: { release: 'pretend', holds: 'names', piece } as const });

describe('what is asked for', () => {
  test('it asks in the order of what is wanted, and once for each page', () => {
    const one = new Rehearsal();
    one.wanted = pages(0, 100);
    expect(one.untilHeld()).toBeLessThan(1500);
    one.goOn(1000);
    expect(one.sent.map(({ key }) => key)).toEqual(
      one.wanted.map((wanted) => 'page' in wanted && wanted.page),
    );
  });

  test('what is held is not asked for again, also when the view comes back to it', () => {
    const one = new Rehearsal();
    for (const from of [0, 10, 0]) {
      one.jumpTo(pages(from, 20));
      one.untilHeld();
    }
    expect(one.sent).toHaveLength(30);
  });

  test('a page of the directory is taken in at once, and what it names is asked for in the same moment', () => {
    const one = new Rehearsal();
    one.wanted = [directory(0)];
    let named = 0;
    one.goOn(200, () => {
      if (named > 0 || !one.loader.isComing(directory(0)) || one.held.size === 0) return;
      named = one.now;
    });
    expect(named).toBeGreaterThan(60);
    expect(named).toBeLessThan(80);
  });

  test('while the view moves no more than one order begins for each picture, whatever comes in between', () => {
    // The directory of a town: dozens of its pages come one by one, and each may name others.
    const directories = Array.from({ length: 80 }, (_, piece) => directory(piece));
    for (const isMoving of [true, false]) {
      const one = new Rehearsal([10, 40]);
      one.isMoving = isMoving;
      one.wanted = directories;
      let [most, before, pictures] = [0, 0, 0];
      one.goOn(1_000, () => {
        if (one.pictures.length === pictures) return;
        most = Math.max(most, one.orders - before);
        [before, pictures] = [one.orders, one.pictures.length];
      });
      expect(one.held.size).toBe(80);
      // The first of the two may begin right before a picture, and the second with it.
      if (isMoving) expect(most).toBeLessThanOrEqual(2);
      else expect(most).toBeGreaterThan(4);
      expect(one.orders <= one.pictures.length + 1).toBe(isMoving);
    }
  });

  test('while the view moves, 8 MB come as fast as the line brings them, and no 20 s bring more than 48 MB', () => {
    const one = new Rehearsal([1_000, 5]);
    one.isMoving = true;
    one.wanted = pages(0, 4_500);
    one.goOn(45_000);
    const cameIn = (from: number, seconds: number) => one.sentIn(from, from + 1_000 * seconds) * 0.024;
    expect(cameIn(0, 1.5)).toBeGreaterThan(8);
    const in20 = Array.from({ length: 251 }, (_, at) => cameIn(100 * at, 20));
    expect(Math.max(...in20)).toBeLessThan(48.1);
    expect(Math.min(...in20)).toBeGreaterThan(39);
    // At rest it uses the whole line.
    one.wanted = pages(5_000, 1_000);
    one.isMoving = false;
    one.goOn(2_000);
    expect(cameIn(45_000, 2)).toBeCloseTo(24, 6);
  });

  test('what the fetchers have kept takes nothing of the bytes that may be asked for while the view moves', () => {
    const one = new Rehearsal([1_000, 5]);
    one.isMoving = true;
    // They weigh three times as much as may come at once.
    one.wanted = pages(0, 1_000);
    for (const wanted of one.wanted) one.kept.add(keyOf(wanted));
    expect(one.untilHeld()).toBeLessThan(2_500);
  });

  test.for([{ isMoving: true }, { isMoving: false }])(
    'where the order pauses it goes on after the next picture, and leaves nothing out, where isMoving is $isMoving',
    ({ isMoving }) => {
      const one = new Rehearsal([1_000, 5]);
      one.isMoving = isMoving;
      one.wanted = pages(0, 6);
      one.pauses = new Set([2, 4]);
      one.goOn(100);
      const at = one.wanted.map((wanted) => one.sent.find(({ key }) => key === keyOf(wanted))?.at ?? 0);
      // A picture comes 60 times a second. What comes over the line in between is no reason to go on sooner.
      expect(at).toEqual([0, 0, 17, 17, 34, 34]);
    },
  );

  // A house says what it is made of once its page is held, and nobody can ask for that any sooner.
  test.for([{ pauses: [] }, { pauses: [1] }, { pauses: [1, 2, 3, 4] }])(
    'what only a page that is held can name is asked for, whichever page came last, with pauses at $pauses',
    ({ pauses }) => {
      const [named] = pages(10, 1) as [Wanted];
      for (const names of [0, 1, 2]) {
        const one = new Rehearsal();
        one.pauses = new Set(pauses);
        one.wanted = pages(0, 3);
        one.names = new Map([[`page ${names}`, named]]);
        one.goOn(2_000);
        expect([...one.held]).toContain(keyOf(named));
        // Once all of it is here nobody looks for more.
        const { orders } = one;
        one.goOn(1_000);
        expect(one.orders).toBe(orders);
      }
    },
  );

  test('while the view moves the order is made anew all the time, and half as often where nothing is missing', () => {
    const one = new Rehearsal();
    one.isMoving = true;
    // So much is missing that it takes far longer than a second to come.
    one.wanted = pages(0, 400);
    one.goOn(1_000);
    expect(one.orders).toBeGreaterThanOrEqual(18);
    one.wanted = pages(0, 3);
    one.untilHeld();
    one.goOn(500);
    const { orders } = one;
    one.goOn(1_000);
    expect(one.orders - orders).toBeLessThanOrEqual(10);
    // What the view comes to next is asked for within a tenth of a second all the same.
    const { now } = one;
    one.wanted = pages(500, 1);
    one.goOn(110);
    expect(one.sent.at(-1)).toMatchObject({ key: 'page 500' });
    expect((one.sent.at(-1)?.at ?? 0) - now).toBeLessThanOrEqual(101);
  });

  // On a slow machine over a town, one look at what lies ahead takes longer than a picture has.
  test('an order that takes long is spread over the pictures while the view moves, and comes to its end all the same', () => {
    for (const isMoving of [true, false]) {
      const one = new Rehearsal([1_000, 5]);
      one.isMoving = isMoving;
      one.looking = 2;
      // Each page of the directory that comes in would begin the order anew.
      const directory = Array.from({ length: 6 }, (_, at): Wanted => {
        return { address: { release: 'a release', holds: 'thing', of: `thing ${at}` } };
      });
      one.wanted = [...directory, ...pages(0, 6)];
      one.goOn(400);
      expect(one.sent.map(({ key }) => key)).toEqual(one.wanted.map(keyOf));
      expect(one.held.size).toBe(12);
      // One look after the picture, and one more where pages come before the next picture.
      if (isMoving) expect(one.longest).toBeLessThanOrEqual(4);
      // What comes in meanwhile leads to one more order, and that is not put off for ever.
      else expect(one.longest).toBeGreaterThan(12);
      const { now } = one;
      one.wanted = pages(20, 1);
      one.goOn(110);
      expect((one.sent.at(-1)?.at ?? 0) - now).toBeLessThanOrEqual(101);
    }
  });

  test('a page that finds no place is not asked for', () => {
    const one = new Rehearsal([30, 60], 10);
    one.wanted = pages(0, 40);
    one.goOn(3_000);
    expect(one.held.size).toBe(10);
    // What was under way when the last place was taken came for nothing, and nothing after it.
    expect(one.sent.length).toBeLessThan(30);
    expect(one.sentIn(1_000, 3_000)).toBe(0);
  });
});

describe('what is taken in', () => {
  test.for([
    { does: 'moves on a quick machine', isMoving: true, sending: 0.05, most: 2 ** 21 },
    {
      does: 'moves on a machine that needs all the time for 1 MiB',
      isMoving: true,
      sending: 0.25,
      most: 2 ** 20,
    },
    { does: 'rests, whatever the machine', isMoving: false, sending: 0.25, most: 2 ** 22 },
  ])('no more than $most bytes go to the chip for one picture where the view $does', (row) => {
    const one = new Rehearsal([1_000, 10]);
    one.isMoving = row.isMoving;
    one.sending = row.sending;
    one.wanted = pages(0, 200);
    one.goOn(3_000);
    expect(one.held.size).toBe(200);
    expect(Math.max(...one.pictures)).toBe(row.most);
  });

  test('what is held changes between two pictures only', () => {
    const one = new Rehearsal();
    one.wanted = pages(0, 100);
    let [held, pictures] = [0, 0];
    one.goOn(1_500, () => {
      if (one.pictures.length === pictures) expect(one.held.size).toBe(held);
      [held, pictures] = [one.held.size, one.pictures.length];
    });
    expect(held).toBe(100);
  });

  test('a page that comes after the view has gone elsewhere is dropped', () => {
    const one = new Rehearsal();
    one.wanted = pages(0, 60);
    one.goOn(150);
    const elsewhere = pages(100, 60);
    one.jumpTo(elsewhere);
    const before = new Set(one.held);
    one.untilHeld();
    const names = new Set(elsewhere.map((wanted) => 'page' in wanted && wanted.page));
    expect([...one.held].filter((key) => !before.has(key) && !names.has(key))).toEqual([]);
  });
});

describe('what fails', () => {
  test('a wrong page is asked for again at once and from the host, and then less and less often', () => {
    const one = new Rehearsal();
    one.wanted = pages(0, 1);
    one.fateOf = () => 'wrong';
    one.goOn(8_500);
    const [first, second, ...later] = one.sent;
    expect(first?.from).toBe('anywhere');
    expect(second?.from).toBe('host');
    // A first page takes two round trips, because a new connection starts slowly.
    expect((second?.at ?? 0) - (first?.at ?? 0)).toBeLessThan(130);
    const waits = one.sent.slice(1).map(({ at }, before) => at - (one.sent[before]?.at ?? 0));
    expect(later.length).toBe(3);
    for (const [at, wait] of waits.slice(1).entries()) {
      expect(wait).toBeGreaterThanOrEqual(1_000 * 2 ** at);
      expect(wait).toBeLessThan(1_000 * 2 ** at + 160);
    }
    one.fateOf = () => 'sound';
    expect(one.untilHeld()).toBeLessThan(8_000);
  });

  test('a page that the host does not have holds up no other', () => {
    const [whole, one] = [new Rehearsal(), new Rehearsal()];
    for (const each of [whole, one]) each.wanted = pages(0, 100);
    one.fateOf = (key) => (key === 'page 3' ? 'not there' : 'sound');
    const time = whole.untilHeld();
    one.goOn(time + 50);
    expect(one.held.size).toBe(99);
    one.goOn(60_000);
    // It is asked for 0.5, 1.5, 3.5, 7.5, 15.5, 31.5 s after the first time, and then every half minute.
    expect(one.sent.filter(({ key }) => key === 'page 3').length).toBeLessThanOrEqual(8);
    one.fateOf = () => 'sound';
    expect(one.untilHeld()).toBeLessThan(31_000);
  });

  test.for([500, 2_000, 10_000, 60_000])(
    'a line that is cut for %i ms is tried now and then, and used in full soon after it is back',
    (ms) => {
      const one = new Rehearsal();
      one.wanted = pages(0, 1_000);
      one.goOn(500);
      const underWay = one.line.underWay / 24_000;
      one.isCut = true;
      one.goOn(ms);
      // Whatever was under way fails, and after that there is one try at a time, no more than one a second.
      expect(one.sentIn(500, 500 + ms)).toBeLessThanOrEqual(underWay + 3 + ms / 1_000);
      one.isCut = false;
      const from = one.now;
      one.goOn(2_500);
      expect(one.sentIn(from + 1_500, from + 2_500) * 24_000).toBeGreaterThan(3.3e6);
    },
  );

  test.for([300, 2_000, 10_000, 60_000])(
    'once a line is back that was cut for %i ms, all that is wanted comes as if it had never been away',
    (ms) => {
      const [whole, one] = [new Rehearsal(), new Rehearsal()];
      for (const each of [whole, one]) each.wanted = pages(0, 144);
      const time = whole.untilHeld();
      one.isCut = true;
      one.goOn(ms);
      one.isCut = false;
      // The next try comes after a second at most.
      expect(one.untilHeld()).toBeLessThan(time + 1_100);
    },
  );

  test('a view that goes elsewhere is reason enough to try a dead line at once', () => {
    const one = new Rehearsal();
    one.wanted = pages(0, 100);
    one.isCut = true;
    one.goOn(20_000);
    one.isCut = false;
    one.jumpTo(pages(200, 20));
    expect(one.untilHeld()).toBeLessThan(600);
  });

  test('while the line is dead, what the fetchers have kept comes at once, whatever else is missing', () => {
    const one = new Rehearsal([30, 60], 144);
    const [seen, elsewhere] = [pages(0, 72), pages(1_000, 144)];
    for (const each of [seen, elsewhere]) {
      one.jumpTo(each);
      one.untilHeld();
    }
    one.isCut = true;
    // Every other page of this view was never here.
    const never = pages(2_000, 72);
    one.jumpTo(seen.flatMap((page, at) => [never[at] as Wanted, page]));
    one.goOn(500);
    expect(seen.filter((wanted) => one.held.has(keyOf(wanted)))).toHaveLength(72);
    const from = one.now;
    one.goOn(5_000);
    expect(one.sentIn(from, one.now)).toBeLessThanOrEqual(6);
  });

  test('a chip that is lost while the line is cut gets back all that it held', () => {
    const one = new Rehearsal();
    one.wanted = pages(0, 144);
    one.untilHeld();
    one.isCut = true;
    one.held.clear();
    one.jumpTo(one.wanted);
    // Four MiB go to the chip for each picture, so 36 MiB take nine pictures at least.
    expect(one.untilHeld()).toBeLessThan(500);
  });

  test('where nothing lies at an address, the room is told once, and it is not asked for again', () => {
    const one = new Rehearsal();
    one.wanted = [directory(0), ...pages(0, 10)];
    one.fateOf = (key) => (key.startsWith('page') ? 'sound' : 'not there');
    one.goOn(5_000);
    expect(one.nothing).toEqual([keyOf(directory(0))]);
    expect(one.held.size).toBe(10);
    expect(one.sent).toHaveLength(11);
  });

  test('a dead line, a broken answer and a late one are never taken for an address with nothing at it', () => {
    const one = new Rehearsal();
    one.wanted = [directory(0)];
    one.isCut = true;
    one.goOn(5_000);
    one.isCut = false;
    one.fateOf = () => 'wrong';
    one.goOn(5_000);
    one.line.become(0, 60);
    one.goOn(30_000);
    expect(one.nothing).toEqual([]);
    one.fateOf = () => 'sound';
    one.line.become(30, 60);
    expect(one.untilHeld()).toBeLessThan(31_000);
  });

  test('it says in plain words why a page does not come, and no longer than that is so', () => {
    const one = new Rehearsal();
    one.wanted = pages(0, 30);
    const [third, last] = [one.wanted[3] as Wanted, one.wanted[29] as Wanted];
    one.fateOf = (key) => (key === 'page 3' ? 'not there' : 'sound');
    one.goOn(100);
    expect([third, last].map((page) => one.loader.whyNot(page))).toEqual([undefined, undefined]);
    one.goOn(3_000);
    expect([third, last].map((page) => one.loader.whyNot(page))).toEqual(['It is not there.', undefined]);
    one.isCut = true;
    one.jumpTo(pages(100, 30));
    one.goOn(1_000);
    expect(one.wanted.map((page) => one.loader.whyNot(page))).toEqual(Array(30).fill('The line is cut.'));
    one.isCut = false;
    one.untilHeld();
    expect(one.wanted.map((page) => one.loader.whyNot(page))).toEqual(Array(30).fill(undefined));
  });

  test('a line that brings nothing for a second is told of, until it brings something or nothing is missing', () => {
    const one = new Rehearsal();
    expect(one.loader.line).toBeUndefined();
    one.wanted = pages(0, 5);
    one.untilHeld();
    expect(one.loader.line).toEqual({ line: 'sound' });
    const dead = { line: 'dead', why: 'The line is cut.' };
    one.isCut = true;
    one.jumpTo(pages(5, 5));
    one.goOn(900);
    expect(one.loader.line).toBeUndefined();
    one.goOn(200);
    expect(one.loader.line).toEqual(dead);
    // The view goes back to where all of it is here. Nobody waits for the line there.
    one.jumpTo(pages(0, 5));
    one.goOn(1_100);
    expect(one.loader.line).toEqual({ line: 'sound' });
    one.jumpTo(pages(5, 5));
    one.goOn(1_100);
    expect(one.loader.line).toEqual(dead);
    one.isCut = false;
    one.untilHeld();
    expect(one.loader.line).toEqual({ line: 'sound' });
  });

  test('a line that falls silent is told of once a page is given up, and a kept page says nothing of the line', () => {
    const one = new Rehearsal();
    one.line.become(0, 60);
    one.wanted = pages(0, 5);
    one.goOn(9_900);
    expect(one.loader.line).toBeUndefined();
    one.goOn(200);
    expect(one.loader.line).toMatchObject({ line: 'dead' });
    one.kept.add('page 0');
    one.goOn(2_000);
    expect(one.held).toEqual(new Set(['page 0']));
    expect(one.loader.line).toMatchObject({ line: 'dead' });
  });

  test('what never comes is given up, called back and asked for again. If it comes after all, nobody looks at it', () => {
    const one = new Rehearsal();
    one.wanted = pages(0, 5);
    one.line.become(0, 60);
    one.goOn(9_900);
    expect(one.calledBack.size).toBe(0);
    one.goOn(200);
    expect([...one.calledBack]).toEqual([1, 2, 3, 4, 5]);
    one.line.become(30, 60);
    expect(one.untilHeld()).toBeLessThan(5_000);
    expect(one.held.size).toBe(5);
  });
});

test('whatever goes wrong, all that is wanted is here soon after it is over, and nothing is asked for twice at once', () => {
  const whole = randomWholes(69n);
  for (let go = 0; go < 30; go += 1) {
    const one = new Rehearsal([whole(5, 300), whole(10, 200)], 300);
    const fates = ['sound', 'sound', 'sound', 'wrong', 'not there'] as const;
    for (let event = 0; event < 12; event += 1) {
      const what = whole(0, 5);
      if (what === 0) one.isCut = !one.isCut;
      if (what === 1) one.jumpTo(pages(whole(0, 2_000), whole(0, 250)));
      if (what === 2) one.isMoving = !one.isMoving;
      if (what === 3) one.line.become(whole(5, 300), whole(10, 200));
      if (what === 4) one.fateOf = () => fates[whole(0, fates.length)] ?? 'sound';
      if (what === 5) one.fateOf = () => 'sound';
      one.goOn(whole(1, 3_000));
      expect(one.held.size).toBeLessThanOrEqual(300);
    }
    one.isCut = false;
    one.isMoving = false;
    one.fateOf = () => 'sound';
    // The longest wait before a page is asked for again is half a minute.
    expect(one.untilHeld(), `the ${go}th go`).toBeLessThan(35_000);
  }
});

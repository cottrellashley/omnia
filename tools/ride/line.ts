import { execFileSync } from 'node:child_process';
import { createHash, X509Certificate } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { request as askPlainly, type IncomingMessage } from 'node:http';
import { createSecureServer, type Http2Session, type ServerHttp2Stream } from 'node:http2';
import { request as askSafely } from 'node:https';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/*
 * A server that stands between a browser and a site, and sends everything as if over a slow line. The browser speaks HTTP/2
 * with it, as it does with the host of the public page. So any number of files can be on their way at once, and the browser
 * keeps them and times them as it always does. Over plain HTTP it would ask for six at a time.
 */

export interface Line {
  readonly megabitsASecond: number;
  /** From a question to the first of its answer, in milliseconds. */
  readonly roundTrip: number;
  /**
   * How long the host takes for an answer besides, in milliseconds. That is the middle of many. Each answer takes another
   * time, and the slowest 5 of 100 take about twice as long, as at the host of the public page.
   */
  readonly host?: number;
}

export interface SlowSite {
  readonly address: string;
  /** What a browser has to be started with to trust this server. */
  readonly flags: readonly string[];
  close(): Promise<void>;
}

/** How far the times of the host lie apart: so many times the natural logarithm. */
const UNEVEN = 0.4;
/** A new connection takes so many round trips before the first question can go over it. */
const TO_CONNECT = 2;
/** So many bytes of one answer go over the line before those of the next have their turn. */
const IN_TURN = 4_096;
/** Headers that belong to one connection, and may not go on to another. */
const OF_A_CONNECTION = ['connection', 'keep-alive', 'transfer-encoding', 'upgrade'];

/** Serves the site that lies at an address, as if it lay behind such a line. */
export async function serveOverLine(site: string, line: Line): Promise<SlowSite> {
  const { key, cert } = certificate();
  const server = createSecureServer({ key, cert });
  const sharing = new Sharing((line.megabitsASecond * 1000) / 8);
  const sessions = new Set<Http2Session>();
  const isConnected = new WeakMap<Http2Session, number>();
  server.on('session', (session) => {
    sessions.add(session);
    isConnected.set(session, performance.now() + TO_CONNECT * line.roundTrip);
    session.on('close', () => sessions.delete(session));
  });
  server.on('stream', (stream, asked) => {
    // A browser that gives a question up ends its stream, and that is no fault.
    stream.on('error', () => undefined);
    const canGo = Math.max(performance.now(), isConnected.get(stream.session as Http2Session) ?? 0);
    const from = canGo + line.roundTrip + hostTakes(line.host);
    void answerOf(new URL(`${asked[':path']}`, site), asked['accept-encoding'])
      .then(async ({ status, headers, bytes }) => {
        await until(from);
        if (stream.destroyed) return;
        stream.respond({ ':status': status, ...headers });
        sharing.send(stream, bytes);
      })
      .catch(() => stream.destroy());
  });
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
  const { port } = server.address() as AddressInfo;
  const known = new X509Certificate(cert).publicKey.export({ type: 'spki', format: 'der' });
  const print = createHash('sha256').update(known).digest('base64');
  return {
    address: `https://127.0.0.1:${port}/`,
    // A browser that only overlooks a wrong certificate keeps nothing of what it is sent. With this it trusts this one.
    flags: [`--ignore-certificate-errors-spki-list=${print}`],
    close: () =>
      new Promise((closed) => {
        server.close(() => closed());
        for (const session of sessions) session.destroy();
      }),
  };
}

/** All answers share the line, and each has its turn. */
class Sharing {
  readonly #bytesAMillisecond: number;
  #waiting: { readonly stream: ServerHttp2Stream; readonly bytes: Buffer; sent: number }[] = [];
  #isRunning = false;

  constructor(bytesAMillisecond: number) {
    this.#bytesAMillisecond = bytesAMillisecond;
  }

  send(stream: ServerHttp2Stream, bytes: Buffer): void {
    if (bytes.length === 0) {
      stream.end();
      return;
    }
    this.#waiting.push({ stream, bytes, sent: 0 });
    if (!this.#isRunning) void this.#run();
  }

  async #run(): Promise<void> {
    this.#isRunning = true;
    /** When the last byte that went over the line had come. */
    let came = performance.now();
    for (let next = this.#waiting.shift(); next; next = this.#waiting.shift()) {
      if (next.stream.destroyed) continue;
      const part = next.bytes.subarray(next.sent, next.sent + IN_TURN);
      came += part.length / this.#bytesAMillisecond;
      // A clock that only counts milliseconds must not hold up a fast line, on which many parts come within one of them.
      if (came > performance.now()) await until(came);
      next.sent += part.length;
      if (next.sent === next.bytes.length) next.stream.end(part);
      else {
        next.stream.write(part);
        this.#waiting.push(next);
      }
    }
    this.#isRunning = false;
  }
}

interface Answer {
  readonly status: number;
  readonly headers: Readonly<Record<string, string | readonly string[]>>;
  readonly bytes: Buffer;
}

/** What the site itself answers. It lies near, so that takes next to no time. */
async function answerOf(address: URL, encoding: string | readonly string[] | undefined): Promise<Answer> {
  const ask = address.protocol === 'https:' ? askSafely : askPlainly;
  const answer = await new Promise<IncomingMessage>((done, fail) => {
    const headers = { ...(encoding !== undefined && { 'accept-encoding': `${encoding}` }) };
    ask(address, { headers }, done).on('error', fail).end();
  });
  const parts: Buffer[] = [];
  for await (const part of answer) parts.push(part as Buffer);
  const headers = Object.entries(answer.headers).flatMap(([name, value]) =>
    value === undefined || OF_A_CONNECTION.includes(name) ? [] : [[name, value] as const],
  );
  return {
    status: answer.statusCode ?? 502,
    headers: Object.fromEntries(headers),
    bytes: Buffer.concat(parts),
  };
}

function hostTakes(middle = 0): number {
  const even = Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
  return middle * Math.exp(UNEVEN * even);
}

function until(time: number): Promise<void> {
  return new Promise((then) => setTimeout(then, time - performance.now()));
}

/** A certificate for this machine alone, made anew each time and kept nowhere. */
function certificate(): { readonly key: Buffer; readonly cert: Buffer } {
  const folder = mkdtempSync(join(tmpdir(), 'omnia-line-'));
  try {
    const [key, cert] = [join(folder, 'key.pem'), join(folder, 'cert.pem')];
    const kind = ['-newkey', 'rsa:2048', '-nodes'];
    const about = ['-subj', '/CN=127.0.0.1', '-days', '2'];
    execFileSync('openssl', ['req', '-x509', ...kind, ...about, '-keyout', key, '-out', cert], {
      stdio: 'pipe',
    });
    return { key: readFileSync(key), cert: readFileSync(cert) };
  } catch (error) {
    throw new Error(`A ride over a slow line needs the program "openssl", and that failed here: ${error}`);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** The workers that fetch the pages of a release. */
export interface KeptFetchers {
  /** A port to each of them, for an engine that starts. */
  ports(): MessagePort[];
  end(): void;
}

/** So many share the work. It is the number that the rig times. */
const COUNT = 3;

/**
 * Starts the workers that fetch pages. The page starts them, and not the worker of the engine, so that they outlive one
 * that loses its chip. They still have the pages of that one, and the next engine needs no line for them (D-0069).
 */
export function keepFetchers(broke: (how: string, more: string) => void): KeptFetchers {
  const workers = Array.from({ length: COUNT }, () => {
    const worker = new Worker(new URL('../load/fetcher/worker.ts', import.meta.url), { type: 'module' });
    // A browser that cannot load a worker gives no message.
    worker.onerror = ({ message }) => {
      if (message) broke('broke while it fetched a page', message);
      else broke('could not be loaded', 'Load the page again.');
    };
    return worker;
  });
  return {
    ports() {
      return workers.map((worker) => {
        const { port1, port2 } = new MessageChannel();
        worker.postMessage({ engine: port2 }, [port2]);
        return port1;
      });
    },
    end() {
      for (const worker of workers) worker.terminate();
    },
  };
}

import { afterEach, expect, test, vi } from 'vitest';
import { openChip } from '../../engine/gpu/chip.ts';

afterEach(() => vi.unstubAllGlobals());

/** What a browser tells of its chip. */
interface Told {
  readonly vendor?: string;
  readonly architecture?: string;
  readonly description?: string;
  readonly isFallbackAdapter?: boolean;
}

/** Opens the chip of a browser that tells this of it. Older browsers tell some of it outside of `info`. */
async function opened(info: Told, outside: Told = {}) {
  const device = {
    createBuffer: ({ size }: GPUBufferDescriptor) => ({ getMappedRange: () => new ArrayBuffer(size) }),
  };
  const adapter = {
    info: { vendor: '', architecture: '', device: '', description: '', ...info },
    ...outside,
    features: new Set(['timestamp-query', 'shader-f16']),
    limits: { maxTextureDimension2D: 8192 },
    requestDevice: async () => device,
  };
  vi.stubGlobal('GPUBufferUsage', { MAP_WRITE: 1, COPY_SRC: 2 });
  vi.stubGlobal('navigator', { gpu: { requestAdapter: async () => adapter } });
  return (await openChip()).about;
}

test.for<{ what: string; info: Told; outside?: Told; isSoftware: boolean | undefined }>([
  { what: 'Chrome on its own', info: { vendor: 'google', architecture: 'swiftshader' }, isSoftware: true },
  { what: 'Linux', info: { description: 'llvmpipe (LLVM 19.1.0, 256 bits)' }, isSoftware: true },
  { what: 'Windows', info: { description: 'Microsoft Basic Render Driver' }, isSoftware: true },
  // The name of a known one counts more than what the browser says.
  {
    what: 'a browser that is wrong',
    info: { architecture: 'swiftshader', isFallbackAdapter: false },
    isSoftware: true,
  },
  { what: 'a browser that says so', info: { isFallbackAdapter: true }, isSoftware: true },
  { what: 'an older browser that says so', info: {}, outside: { isFallbackAdapter: true }, isSoftware: true },
  {
    what: 'a Mac',
    info: { vendor: 'apple', architecture: 'metal-3', isFallbackAdapter: false },
    isSoftware: false,
  },
  { what: 'a browser that does not say', info: { vendor: 'apple' }, isSoftware: undefined },
])('a software chip is told from a real one: $what', async ({ info, outside, isSoftware }) => {
  const about = await opened(info, outside);
  expect(about.isSoftware).toBe(isSoftware);
  expect('isSoftware' in about).toBe(isSoftware !== undefined);
});

test('what the chip could give is told by the names of WebGPU', async () => {
  const { hasTimer, offers } = await opened({});
  expect(hasTimer).toBe(true);
  expect(offers).toEqual({
    features: ['shader-f16', 'timestamp-query'],
    limits: { maxTextureDimension2D: 8192 },
  });
});

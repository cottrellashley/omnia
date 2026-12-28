import { expect, test, vi } from 'vitest';
import { guardMaking } from '../../engine/gpu/guard.ts';

/** A device that makes nothing, and only counts what it is asked for. */
function pretend() {
  const make = vi.fn(() => 'made');
  const device = { createBuffer: make, createTexture: make, createCommandEncoder: () => 'an encoder' };
  return { make, device: device as unknown as GPUDevice };
}

test('nothing can be made on the chip while a picture is drawn, and an encoder can be had', () => {
  const { make, device } = pretend();
  const drawing = guardMaking(device);
  expect(() => drawing(() => device.createBuffer({ size: 4, usage: 0 }))).toThrow(
    'createBuffer was called while a picture was being drawn',
  );
  expect(make).not.toHaveBeenCalled();
  drawing(() => expect(device.createCommandEncoder()).toBe('an encoder'));
});

test('everything can be made between pictures, even after one that broke', () => {
  const { make, device } = pretend();
  const drawing = guardMaking(device);
  const texture: GPUTextureDescriptor = { size: [1], format: 'r8unorm', usage: 0 };
  expect(device.createTexture(texture)).toBe('made');
  const broken = () => {
    throw new Error('This picture broke.');
  };
  expect(() => drawing(broken)).toThrow('This picture broke.');
  expect(device.createTexture(texture)).toBe('made');
  expect(make).toHaveBeenCalledTimes(2);
});

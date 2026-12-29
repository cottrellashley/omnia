import { expect, test } from 'vitest';
import type { Chip } from '../../engine/gpu/chip.ts';
import { buildShader } from '../../engine/gpu/shaders.ts';

/** A chip that takes its time to read a shader. Each is read once `read` says so, with the faults that it then has. */
function slowChip(isSoftware = false) {
  const given: string[] = [];
  const reads: ((faults: readonly Partial<GPUCompilationMessage>[]) => void)[] = [];
  const device = {
    pushErrorScope: () => undefined,
    popErrorScope: async () => null,
    createShaderModule({ label }: GPUShaderModuleDescriptor) {
      given.push(`${label}`);
      const messages = new Promise<readonly Partial<GPUCompilationMessage>[]>((read) => reads.push(read));
      return { label, getCompilationInfo: async () => ({ messages: await messages }) };
    },
  };
  const read = async (...faults: readonly Partial<GPUCompilationMessage>[]) => {
    reads.shift()?.(faults);
    await new Promise((then) => setTimeout(then, 0));
  };
  return { chip: { device, about: { isSoftware } } as unknown as Chip, given, read };
}

test('a browser is never given a shader before it has read the last one', async () => {
  const { chip, given, read } = slowChip();
  const built = ['one', 'two', 'three'].map((name) => buildShader(chip, name, ''));
  // Nobody waits longer than that for the first.
  expect(given).toEqual(['one']);
  await read();
  expect(given).toEqual(['one', 'two']);
  await read();
  await read();
  expect((await Promise.all(built)).map(({ label }) => label)).toEqual(['one', 'two', 'three']);
  // Another chip has a browser's thread to itself.
  const other = slowChip();
  void buildShader(other.chip, 'four', '');
  expect(other.given).toEqual(['four']);
  const software = slowChip(true);
  void buildShader(software.chip, 'five', '');
  void buildShader(software.chip, 'six', '');
  expect(software.given).toEqual(['five', 'six']);
});

test('one that is wrong names its file and its line, and holds none of the others up', async () => {
  const { chip, given, read } = slowChip();
  const wrong = buildShader(chip, 'one', 'a\nb', { file: 'its piece', code: 'c\nd' });
  const told = expect(wrong).rejects.toThrow('its piece:2:7 No such thing.');
  const next = buildShader(chip, 'two', '');
  await read({ type: 'error', lineNum: 4, linePos: 7, message: 'No such thing.' });
  await told;
  expect(given).toEqual(['one', 'two']);
  await read();
  expect((await next).label).toBe('two');
});

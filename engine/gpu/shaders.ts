import type { Chip } from './chip.ts';

/** Builds a shader from the text of its file. One that does not build is told of by its file, its line and its fault. */
export async function buildShader({ device }: Chip, file: string, code: string): Promise<GPUShaderModule> {
  device.pushErrorScope('validation');
  const shader = device.createShaderModule({ label: file, code });
  const [{ messages }] = await Promise.all([shader.getCompilationInfo(), device.popErrorScope()]);
  const faults = messages
    .filter(({ type }) => type === 'error')
    .map(({ lineNum, linePos, message }) => `${file}:${lineNum}:${linePos} ${message}`);
  if (faults.length > 0) throw new Error(faults.join('\n'));
  return shader;
}

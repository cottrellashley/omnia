import type { Chip } from './chip.ts';

/** A file of a shader, by its place in the repository, and what stands in it. */
export interface ShaderPiece {
  readonly file: string;
  readonly code: string;
}

/**
 * Builds a shader from the text of its file, and from the pieces that it uses. One that does not build is told of by the
 * file with the fault in it, the line there, and the fault.
 */
export async function buildShader(
  { device }: Chip,
  file: string,
  code: string,
  ...pieces: readonly ShaderPiece[]
): Promise<GPUShaderModule> {
  const all = [{ file, code }, ...pieces];
  device.pushErrorScope('validation');
  const shader = device.createShaderModule({ label: file, code: all.map(({ code }) => code).join('\n') });
  const [{ messages }] = await Promise.all([shader.getCompilationInfo(), device.popErrorScope()]);
  const faults = messages
    .filter(({ type }) => type === 'error')
    .map(({ lineNum, linePos, message }) => `${placeOf(all, lineNum)}:${linePos} ${message}`);
  if (faults.length > 0) throw new Error(faults.join('\n'));
  return shader;
}

/** The file that a line of the whole comes from, and the line in it. */
function placeOf(pieces: readonly ShaderPiece[], line: number): string {
  let before = 0;
  for (const { file, code } of pieces) {
    const lines = code.split('\n').length;
    if (line <= before + lines) return `${file}:${line - before}`;
    before += lines;
  }
  return `${pieces[0]?.file}:${line}`;
}

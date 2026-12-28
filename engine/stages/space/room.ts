/** Room for the numbers that a shader reads. Each view writes into the same bytes. */
export interface Room {
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly real: Float32Array<ArrayBuffer>;
  readonly whole: Uint32Array<ArrayBuffer>;
  readonly signed: Int32Array<ArrayBuffer>;
}

export function roomFor(bytes: number): Room {
  const buffer = new ArrayBuffer(bytes);
  return {
    bytes: new Uint8Array(buffer),
    real: new Float32Array(buffer),
    whole: new Uint32Array(buffer),
    signed: new Int32Array(buffer),
  };
}

/** Room for the numbers of one picture that a shader reads. It is made once, and written anew for every picture. */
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

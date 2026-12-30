/** Geometry is solved in metres before this conversion. One code step in plan is
 * at most 1/65535 of the buffered page span. Height is in 1/32 m steps. */
export interface Packed {
  data: Uint16Array;
  bounds: [number, number, number, number];
}
export const stride = 14;
const unit = 65535;

// Only the material coordinates need signed floating-point values, e.g. a road
// length and the direction of a vehicle. Round to binary16 and saturate finite.
function half(bits: number) {
  const sign = (bits >>> 16) & 0x8000;
  const e = (bits >>> 23) & 255;
  const m = bits & 0x7fffff;
  if (e < 102) return sign;
  if (e < 113) {
    const shift = 126 - e;
    return sign | (((m | 0x800000) + (1 << (shift - 1))) >>> shift);
  }
  if (e > 142) return sign | 0x7bff;
  return sign | Math.min(0x7bff, ((e - 112) << 10) + ((m + 4096) >>> 13));
}

export function packed(vertices: Float32Array): Packed {
  const n = vertices.length;
  if (n % 8) throw Error('An incomplete vertex cannot be uploaded.');
  const data = new Uint16Array((n / 8) * 7);
  const bytes = new Uint8Array(data.buffer);
  if (n === 0) return { data, bounds: [0, 0, 0, 0] };
  let left = Infinity,
    north = Infinity,
    right = -Infinity,
    south = -Infinity;
  for (let i = 0; i < n; i += 8) {
    const x = vertices[i] as number,
      y = vertices[i + 1] as number;
    left = Math.min(left, x);
    right = Math.max(right, x);
    north = Math.min(north, y);
    south = Math.max(south, y);
  }
  const dx = right - left,
    dy = south - north;
  const xScale = dx === 0 ? 0 : unit / dx,
    yScale = dy === 0 ? 0 : unit / dy;
  const bits = new Uint32Array(vertices.buffer, vertices.byteOffset, n);
  for (let i = 0, j = 0; i < n; i += 8, j += 7) {
    data[j] = Math.round(((vertices[i] as number) - left) * xScale);
    data[j + 1] = Math.round(((vertices[i + 1] as number) - north) * yScale);
    data[j + 2] = Math.max(0, Math.min(unit, Math.round((vertices[i + 2] as number) * 32)));
    data[j + 3] = Math.round((vertices[i + 5] as number) * unit);
    bytes[j * 2 + 8] = vertices[i + 3] as number;
    bytes[j * 2 + 9] = vertices[i + 4] as number;
    data[j + 5] = half(bits[i + 6] as number);
    data[j + 6] = half(bits[i + 7] as number);
  }
  return { data, bounds: [left, north, dx / unit, dy / unit] };
}

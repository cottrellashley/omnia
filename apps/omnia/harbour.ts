import type { Pair } from '../../contract/places.ts';
import type { Camera } from './ground.ts';

export interface Harbour {
  routes: { line: Pair[]; since: number; density: number }[];
  ports: { from: Pair; to: Pair; out: Pair; since: number; until: number; length: number; count: number }[];
}

function sample(line: Pair[], fraction: number) {
  const arc = [0];
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1],
      b = line[i];
    if (a && b) arc.push((arc[i - 1] ?? 0) + Math.hypot(a[0] - b[0], a[1] - b[1]));
  }
  const goal = fraction * (arc.at(-1) ?? 0);
  for (let i = 1; i < arc.length; i++) {
    const a = line[i - 1],
      b = line[i],
      before = arc[i - 1] ?? 0,
      after = arc[i] ?? 0;
    if (!a || !b || after < goal || after === before) continue;
    const x = (b[0] - a[0]) / (after - before),
      y = (b[1] - a[1]) / (after - before);
    return { x: a[0] + (goal - before) * x, y: a[1] + (goal - before) * y, u: x, v: y };
  }
  return undefined;
}

/** Small planar hulls, wakes and wharves. A date always gives the same traffic. */
export function portAt(data: Harbour, year: number) {
  const vertices: number[] = [];
  let boats = 0,
    piers = 0;
  function shape(x: number, y: number, u: number, v: number) {
    function draw(colour: number, points: number[]) {
      const r = (colour >> 16) / 255,
        g = ((colour >> 8) & 255) / 255,
        b = (colour & 255) / 255;
      for (let i = 4; i < points.length; i += 2) {
        for (const index of [0, i - 2, i]) {
          const a = points[index] ?? 0,
            c = points[index + 1] ?? 0;
          vertices.push(x + u * a - v * c, y + v * a + u * c, r, g, b);
        }
      }
    }
    return draw;
  }
  for (const [j, port] of data.ports.entries()) {
    if (year < port.since || year >= port.until) continue;
    for (let i = 0; i < port.count; i++) {
      if (port.count > 1 && year < port.since + ((13 * i + j) % 24)) continue;
      const f = (i + 0.5) / port.count;
      const x = port.from[0] * (1 - f) + port.to[0] * f,
        y = port.from[1] * (1 - f) + port.to[1] * f;
      const d = port.length * (0.67 + 0.1 * ((i + j) % 4)),
        w = year < 1850 ? 7 : year < 1970 ? 12 : 15;
      const draw = shape(x, y, port.out[0], port.out[1]);
      draw(0x384657, [-34, -w - 7, d + 6, -w - 7, d + 6, w, -34, w]);
      draw(0xbe9061, [-32, -w, d, -w, d, w, -32, w]);
      draw(0xf4d095, [-22, w - 4, d, w - 4, d, w, -22, w]);
      if (year >= 1840 && (i + j) % 3 !== 0)
        draw(0x798793, [8, -w + 3, d * 0.87, -w + 3, d * 0.87, w - 3, 8, w - 3]);
      piers++;
    }
  }
  for (const [j, route] of data.routes.entries()) {
    if (year < route.since) continue;
    const sail = year < 1830,
      steam = year < 1960;
    for (let i = 0; i < route.density; i++) {
      if (year < route.since + ((i * 73 + j * 31) % 146)) continue;
      const f = (i + ((0.39 + 0.147 * year + 0.193 * j + 0.211 * i) % 1)) / route.density;
      const point = sample(route.line, f);
      if (!point) continue;
      const { x, y, u, v } = point;
      const draw = shape(x, y, u, v);
      const length = (sail ? 32 : steam ? 52 : 48) + ((i + 2 * j) % 3) * (sail ? 4 : 15);
      const w = length * 0.157;
      draw(0x4bced6, [
        -length * 0.37,
        w * 0.46,
        -length * 1.84,
        w * 2.27,
        -length * 1.25,
        w * 0.96,
        -length * 0.41,
        0,
      ]);
      draw(0x49c2d2, [
        -length * 0.37,
        -w * 0.46,
        -length * 1.72,
        -w * 2.21,
        -length * 1.25,
        -w * 0.96,
        -length * 0.41,
        0,
      ]);
      draw(0x274162, [
        -length * 0.53,
        -w,
        length * 0.24,
        -w,
        length * 0.59,
        0,
        length * 0.24,
        w,
        -length * 0.53,
        w,
      ]);
      draw(0xffdc95, [
        -length * 0.48,
        -w * 0.71,
        length * 0.22,
        -w * 0.71,
        length * 0.49,
        0,
        length * 0.22,
        w * 0.71,
        -length * 0.48,
        w * 0.71,
      ]);
      if (sail) {
        draw(0xfffae2, [-length * 0.39, -w * 1.45, length * 0.39, -w * 0.62, -length * 0.08, w * 1.33]);
      } else {
        draw(steam ? 0xb84e2a : 0xed673b, [
          -length * 0.13,
          -w * 0.62,
          length * 0.27,
          -w * 0.62,
          length * 0.27,
          w * 0.6,
          -length * 0.13,
          w * 0.6,
        ]);
        draw(0xffffe2, [
          -length * 0.38,
          -w * 0.68,
          -length * 0.16,
          -w * 0.68,
          -length * 0.16,
          w * 0.68,
          -length * 0.38,
          w * 0.68,
        ]);
      }
      boats++;
    }
  }
  return { vertices: new Float32Array(vertices), boats, piers };
}

const vertex = `#version 300 es
layout(location=0) in vec2 position;
layout(location=1) in vec3 tint;
uniform vec2 span,angle;
uniform vec3 at;
out vec3 colour;
void main(){
  vec3 p=vec3(position,0.)-at;
  gl_Position=vec4(2.*vec2(p.x,dot(p.yz,angle))/span,0.,1.);
  colour=tint;
}`;
const fragment = `#version 300 es
precision highp float;
in vec3 colour;
layout(location=0) out vec4 frag;
layout(location=1) out vec4 geography;
layout(location=2) out vec4 architecture;
void main(){
  frag=vec4(colour,1.);
  geography=vec4(0.);
  architecture=vec4(.216,0.,.85,1.);
}`;
export function harbour(
  gl: WebGL2RenderingContext,
  data: Harbour,
  program: (g: WebGL2RenderingContext, v: string, f: string) => WebGLProgram,
) {
  const p = program(gl, vertex, fragment);
  const vao = gl.createVertexArray(),
    buffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.enableVertexAttribArray(0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 20, 8);
  gl.bindVertexArray(null);
  let last: number | undefined, batch: ReturnType<typeof portAt> | undefined;
  return {
    draw(year: number, camera: Camera, bind: (p: WebGLProgram, c: Camera) => void) {
      if (
        camera.width > 46000 ||
        camera.width < 220 ||
        Math.hypot(camera.at[0], camera.at[1]) > camera.width * 2 + 6000
      )
        return;
      if (!batch || last !== year) {
        batch = portAt(data, year);
        last = year;
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, batch.vertices, gl.DYNAMIC_DRAW);
      }
      bind(p, camera);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, batch.vertices.length / 5);
      gl.bindVertexArray(null);
      return batch;
    },
    dispose() {
      gl.deleteBuffer(buffer);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(p);
    },
  };
}

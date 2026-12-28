import { ink } from './ink.ts';
import { sunbeam } from './sunbeam.ts';
import { diorama, nocturne } from './worlds.ts';

export const paints = [
  {
    id: 'survey',
    title: 'Survey',
    body: 'vec3 paint(Art a){return a.rgb;}',
    swatch: ['#314c6e', '#729077', '#d7bea4'],
  },
  { id: 'ink', title: 'Ink & wash', body: ink, swatch: ['#33344b', '#a6c2cf', '#f3deb7'] },
  { id: 'sunbeam', title: 'Sunbeam', body: sunbeam, swatch: ['#139fd2', '#8bd483', '#ff925a'] },
  { id: 'diorama', title: 'Diorama', body: diorama, swatch: ['#54958c', '#f0b499', '#f6e9c6'] },
  { id: 'nocturne', title: 'Nocturne', body: nocturne, swatch: ['#29265d', '#8773d3', '#ffbd63'] },
] as const;
export interface Painting {
  right: number;
  left: number;
  split: number;
  compare: boolean;
}
export function choice(s: string | null, otherwise: number) {
  const i = paints.findIndex((p) => p.id === s);
  return i < 0 ? otherwise : i;
}

const setup = `#version 300 es
precision highp float;
uniform sampler2D scene,geography,architecture;
uniform vec2 size,origin;
uniform float span,orbit,substance,rise;
out vec4 outputColor;
struct Art {
 vec2 uv;vec2 px;vec3 rgb;
 float lum;float edge;float line;float sky;float globe;
 float water;float cloud;float shore;float street;float avenues;float roof;
 float wall;float pane;float sun;float seed;float material;
 vec2 ground;
};
vec3 sampleAt(vec2 pixelOffset){return texture(scene,(gl_FragCoord.xy+pixelOffset)/size).rgb;}
float waterAt(vec2 offset){return texture(geography,(gl_FragCoord.xy+offset)/size).g;}
vec3 structureAt(vec2 offset){return texture(architecture,(gl_FragCoord.xy+offset)/size).rgb;}
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float noise(vec2 p){
 vec2 q=floor(p),t=fract(p);t=t*t*(3.-2.*t);
 return mix(mix(hash(q),hash(q+vec2(1.,0.)),t.x),mix(hash(q+vec2(0.,1.)),hash(q+1.),t.x),t.y);
}
float luma(vec3 c){return dot(c,vec3(.254,.672,.074));}
float contour(vec3 here,vec3 there){
 // Group panes with their façade for silhouettes. The fine window lines come from luminance.
 float side=abs(min(.7,here.r)-min(.7,there.r));
 return smoothstep(.04,.18,max(side,abs(here.g-there.g)));
}
Art readArt(){
 Art a;
 a.px=gl_FragCoord.xy;a.uv=a.px/size;
 a.ground=origin+(a.px-.5*size)*span/min(size.x,size.y);
 a.rgb=sampleAt(vec2(0.));a.lum=luma(a.rgb);
 vec4 land=texture(geography,a.uv);
 vec3 kind=structureAt(vec2(0.));
 a.sky=land.r;a.water=land.g;a.cloud=land.b;
 a.globe=orbit;a.sun=kind.b;a.seed=kind.g;
 float onHouse=step(.32,kind.r);
 a.street=(1.-onHouse)*clamp(kind.r*5.,0.,1.);
 a.roof=onHouse*(1.-step(.58,kind.r))*rise;
 a.pane=smoothstep(.70,.955,kind.r)*rise;
 a.avenues=land.a*(1.-onHouse)*(1.-a.sky);
 a.wall=max(0.,rise*onHouse-a.roof-a.pane);
 a.material=substance;
 vec2 x=vec2(1.08,0.),y=x.yx;
 vec2 gradient=vec2(luma(sampleAt(x))-luma(sampleAt(-x)),luma(sampleAt(y))-luma(sampleAt(-y)));
 a.edge=smoothstep(.047,.42,length(gradient));
 vec3 left=texture(geography,a.uv-x/size).rgb;
 vec3 top=texture(geography,a.uv+y/size).rgb;
 vec3 right=texture(geography,a.uv+x/size).rgb;
 vec3 bottom=texture(geography,a.uv-y/size).rgb;
 a.shore=smoothstep(.12,.85,length(vec2(left.g-right.g,top.g-bottom.g)))*(1.-a.sky);
 float rim=max(abs(left.r-right.r),abs(top.r-bottom.r));
 a.line=max(rim,rise*max(max(contour(kind,structureAt(x)),contour(kind,structureAt(-x))),max(contour(kind,structureAt(y)),contour(kind,structureAt(-y)))));
 return a;
}
`;

export function studio(
  gl: WebGL2RenderingContext,
  quad: string,
  program: (gl: WebGL2RenderingContext, v: string, f: string) => WebGLProgram,
) {
  // All styles read the same depth-tested world. Moving the divider never requests a second view.
  const framebuffer = gl.createFramebuffer(),
    depth = gl.createRenderbuffer();
  const planes = Array.from({ length: 3 }, () => gl.createTexture());
  const programs = paints.map((p) =>
    program(
      gl,
      quad,
      `${setup}\n${p.body}\nvoid main(){outputColor=vec4(clamp(paint(readArt()),0.,1.),1.);}`,
    ),
  );
  let width = 0,
    height = 0;
  function begin(w: number, h: number) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    if (w === width && h === height) return;
    width = w;
    height = h;
    const outputs: number[] = [];
    for (const [i, texture] of planes.entries()) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const out = gl.COLOR_ATTACHMENT0 + i;
      gl.framebufferTexture2D(gl.FRAMEBUFFER, out, gl.TEXTURE_2D, texture, 0);
      outputs.push(out);
    }
    gl.drawBuffers(outputs);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw new Error('The illustration buffers are incomplete.');
  }
  function finish(
    style: Painting,
    span: number,
    radius: number,
    rise: number,
    material: number,
    x: number,
    y: number,
  ) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.enable(gl.SCISSOR_TEST);
    for (const [i, texture] of planes.entries()) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, texture);
    }
    function side(index: number, start: number, end: number) {
      const p = programs[index];
      if (!p || end <= start) return;
      gl.useProgram(p);
      gl.scissor(start, 0, end - start, height);
      const location = (k: string) => gl.getUniformLocation(p, k);
      gl.uniform1i(location('scene'), 0);
      gl.uniform1i(location('geography'), 1);
      gl.uniform1i(location('architecture'), 2);
      gl.uniform2f(location('size'), width, height);
      gl.uniform2f(location('origin'), x, y);
      gl.uniform1f(location('span'), span);
      gl.uniform1f(location('rise'), rise);
      gl.uniform1f(location('substance'), material);
      const t = Math.max(0, Math.min(1, (span / radius - 0.1) / 1.65));
      gl.uniform1f(location('orbit'), t * t * (3 - 2 * t));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    const middle = style.compare ? Math.round(style.split * width) : 0;
    side(style.left, 0, middle);
    side(style.right, middle, width);
    gl.disable(gl.SCISSOR_TEST);
    gl.activeTexture(gl.TEXTURE0);
  }
  function dispose() {
    for (const p of programs) gl.deleteProgram(p);
    for (const t of planes) gl.deleteTexture(t);
    gl.deleteRenderbuffer(depth);
    gl.deleteFramebuffer(framebuffer);
  }
  return { begin, finish, dispose };
}

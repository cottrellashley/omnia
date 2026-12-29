import type { Pair } from '../../contract/places.ts';
import { timeMap } from './aerial.ts';
import { globeCode, makeAtlas } from './atlas.ts';
import type { Sheet } from './footprints.ts';
import { distance } from './globe.ts';
import type { Target } from './ground.ts';
import { type Building, type Camera, ease, inFrame, type Journey, meshOf, SHADOW, STRIDE } from './ground.ts';
import { harbour } from './harbour.ts';
import { makeSurface, materialCode } from './matter/surface.ts';
import { studio } from './styles/studio.ts';
import { surveyFor } from './survey.ts';

// Keep one curve, a cool fill and a warm key as the field of view changes.
const film = `
vec3 finish(vec3 c){
 float value=dot(c,vec3(.265,.67,.065));
 c=mix(vec3(value),c,1.07);
 vec3 tones=mix(vec3(.81,.96,1.13),vec3(1.16,1.035,.91),smoothstep(.04,.75,value));
 c=c*tones*1.06+vec3(.009,.021,.034);
 return clamp((c-.42)*1.085+.42,0.,1.);
}`;

const quad = `#version 300 es
out vec2 uv;
void main(){
 vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 uv=p-.5;gl_Position=vec4(2.*p-1.,1.,1.);
}`;
const sphere = `#version 300 es
precision highp float;
in vec2 uv;
layout(location=0) out vec4 frag;
layout(location=1) out vec4 geography;
layout(location=2) out vec4 architecture;
uniform sampler2D picture0,picture1,picture2,picture3;
uniform vec4 bounds0,bounds1,bounds2,bounds3;
uniform float amount1,amount2,amount3;
uniform vec2 span,center,angle;
uniform vec3 at;
uniform float radius,ink,streetSize;
uniform sampler2D globalCoast,portCoast,avenues;
uniform float lineSpan,lineWeight;
uniform float coastWeight,portWeight,portSpan;
uniform sampler2D streets;
uniform sampler2D clouds;
uniform float cloudWeight,streetWeight,away;
${globeCode}
${film}
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
${timeMap}
vec3 layer(vec3 base,sampler2D pic,vec4 b,float strength,vec2 ll){
 vec2 p=(ll-b.xy)/vec2(b.z,-b.w);
 vec2 d=min(p,1.-p);
 return mix(base,texture(pic,p).rgb,strength*smoothstep(0.,.135,min(d.x,d.y)));
}
void main(){
 vec2 m=uv*span; m.y=(m.y+at.z*angle.y)/angle.x;
 vec2 p=m/radius;
 float r=length(p);
 float star=hash(floor(gl_FragCoord.xy*.66));
 vec3 space=vec3(.017,.032,.066)+vec3(.011,.022,.038)*(uv.y+.5)+vec3(.8)*pow(star,1100.)*.70;
 if(r>1.){
  vec3 halo=vec3(.066,.26,.52)*exp(-52.*(r-1.))+vec3(.35,.55,.73)*exp(-315.*(r-1.));
  frag=vec4(space+halo,1.);geography=vec4(1.,0.,0.,1.);architecture=vec4(0.,0.,0.,1.);return;
 }
 vec3 n=vec3(p,sqrt(max(0.,1.-dot(p,p))));
 float ca=cos(radians(center.y)),sa=sin(radians(center.y));
 vec2 ll=vec2(degrees(atan(n.x,n.z*ca-n.y*sa)),degrees(asin(clamp(n.y*ca+n.z*sa,-1.,1.)))-center.y);
 // Close to the ground a local angle keeps longitude and latitude precise within a pixel.
 if(r<.002&&ca>.15)ll=m*vec2(1./ca,1.)*(57.2957795/radius);
 vec2 globe=(ll-bounds0.xy)/vec2(bounds0.z,-bounds0.w);
 vec3 col=texture(picture0,vec2(fract(globe.x),globe.y)).rgb;
 if(away>0.)col=mix(col,globeDetail(col,ll),away);
 col=layer(col,picture1,bounds1,amount1,ll);
 col=layer(col,picture2,bounds2,amount2,ll);
 col=layer(col,picture3,bounds3,amount3,ll);
 // Retain the original colours for small features below the world mask's resolution.
 float depthHint=1.-smoothstep(.20,.40,dot(col,vec3(.25,.65,.10)));
 float waterHint=depthHint*smoothstep(.001,.066,max(col.g,col.b)-col.r)*smoothstep(-.061,.013,col.b-col.g);
 float rim=pow(1.-n.z,3.4);
 float lit=dot(n,normalize(vec3(-.88,-.36,.81)));
 float global=smoothstep(radius*.22,radius*1.6,span.y);
 float veil=cloudWeight*smoothstep(radius*.25,radius*1.7,min(span.x,span.y));
 float cloud=0.;
 if(veil>0.){
   float cloudsHere=texture(clouds,globe).r;
   cloud=cloudsHere*veil;
   float shade=texture(clouds,globe+vec2(.0011,.00084)).r;
   col*=1.-.35*veil*shade;
   col=mix(col,vec3(.895,.932,1.),veil*.88*pow(cloudsHere,1.45));
 }
 vec3 light=vec3(.095,.15,.22)+vec3(1.16,1.13,1.05)*smoothstep(-.28,.67,lit);
 col=mix(col,col*light,global);
 col=mix(col,vec3(.2,.46,.72),rim*.83*global)+vec3(.25,.44,.66)*pow(rim,3.)*global;
 float grain=(hash(gl_FragCoord.xy)-.5)*.027;
 float grey=dot(col,vec3(.27,.56,.17));
 vec3 street=mix(col,vec3(grey),.24)*vec3(.76,.81,.82);
 vec2 place=m+at.xy;
 float approach=1.-smoothstep(.42,.96,max(abs(place.x),abs(place.y))/max(streetSize*.5,700.));
 float block=hash(floor(place*.3))*.04+hash(floor(place*.021))*.052;
 vec3 ground=vec3(.219,.242,.251)+block+grain;
 float road=0.;
 if(streetSize>0.&&ink>0.){
   vec2 st=place*vec2(1.,-1.)/streetSize+.5;
   vec3 plan=texture(streets,st).rgb*streetWeight;
   road=plan.r*approach*ink;
   vec3 paving=vec3(.49,.464,.411)+.036*hash(floor(place*1.5));
   ground=mix(ground,paving,plan.g);
   ground=mix(ground,vec3(.155,.18,.198)+grain*.45,plan.r);
   ground=mix(ground,vec3(.79,.73,.59),plan.b*.78);
 }
 col=mix(col,mix(street,ground,approach),ink);
 // Retain geographic classes before the photographic detail is abstracted.
 float wet=smoothstep(.012,.112,col.b-col.r)*smoothstep(.01,.13,col.b-col.g*.85);
 float coarse=1.-texture(globalCoast,globe).r;
 float regional=1.-smoothstep(14000.,360000.,min(span.x,span.y));
 float separated=smoothstep(.025,.83,waterHint+.36*(coarse-.5));
 wet=mix(wet,mix(coarse,separated,regional*.89),coastWeight);
 if(portSpan>0.&&portWeight>0.){
   vec2 d=place*vec2(1.,-1.)/portSpan;
   float close=(1.-smoothstep(.39,.5,max(abs(d.x),abs(d.y))))*(1.-smoothstep(1.,2.8,min(span.x,span.y)/portSpan));
   float river=1.-texture(portCoast,d+.5).r;
   wet=mix(wet,mix(river,smoothstep(.24,.76,river),regional),portWeight*close);
 }
 float grid=0.;
 if(lineSpan>0.&&lineWeight>0.){
   vec2 d=place*vec2(1.,-1.)/lineSpan;
   float fade=(1.-smoothstep(.41,.50,max(abs(d.x),abs(d.y))))*(1.-smoothstep(1.,2.25,min(span.x,span.y)/lineSpan));
   grid=texture(avenues,d+.5).r*fade*lineWeight*(1.-approach*ink);
 }
 vec2 roof=vec2(0.);
 if(metres.x>0.) chronology(place,min(span.x,span.y),wet,grid,road,col,roof);
 geography=vec4(0.,wet,cloud,grid);
 architecture=vec4(roof.x>.01?.24+roof.x*.06:.2*road,roof.y,mix(.81,smoothstep(-.28,.67,lit),global),1.);
 frag=vec4(finish(col)*(1.-.23*dot(uv,uv))+grain*.4,1.);
}`;

const block = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 base;
layout(location=3) in vec2 facet;
layout(location=4) in vec3 features;
uniform vec2 span,angle;
uniform vec3 at;
uniform float shadow,depthRange;
out vec3 coord,colour,world,facing,relative;
out vec2 tile;
void main(){
 vec3 p=position-at;
 relative=p;
 if(shadow>.5) {p.xy+=position.z*vec2(${SHADOW.join(',')});p.z=-at.z;}
 vec2 v=vec2(p.x,dot(p.yz,angle));
 float z=shadow>.5?.999:(p.y*angle.y-p.z*angle.x)/depthRange;
 gl_Position=vec4(v*2./span,z,1.);
 coord=features;colour=base;world=position;facing=normal;tile=facet;
}`;

const detail = `#version 300 es
precision highp float;
in vec3 coord,colour,world,facing,relative;
in vec2 tile;
layout(location=0) out vec4 frag;
layout(location=1) out vec4 geography;
layout(location=2) out vec4 architecture;
uniform float shadow,strength,selected;
uniform float nearSurface;
${materialCode}
${film}
float noise(vec2 p){return fract(sin(dot(p,vec2(11.553,24.13)))*4242.47);}
void main(){
 float grain=noise(gl_FragCoord.xy)-.5;
 if(shadow>.5){
  frag=vec4(.018,.053,.105,.49*strength);geography=vec4(0.);architecture=vec4(0.);return;
 }
 float sun=max(0.,dot(normalize(facing),normalize(vec3(-.79,-.45,1.))));
 vec3 stone=vec3(.99,.85,.69);
 vec3 ink=vec3(.045,.081,.11);
 vec3 blue=vec3(.17,.294,.366);
 vec3 light=mix(colour,stone,.14);
 float seed=coord.y,kind=coord.x,glazing=0.;
 vec3 col;
 if(kind==0.){
  vec2 at=mat2(.867,-.498,.498,.867)*tile;
  vec2 seam=abs(fract(at/vec2(5.,2.3))-.5);
  float metal=step(.493,max(seam.x,seam.y));
  col=mix(colour,stone,.29)+.057*noise(floor(at/vec2(5.,2.3))+seed)-metal*.07;
  col+=.047*grain;
 }else if(kind==4.){
  col=mix(mix(blue,ink,.1),stone,sun*.83+.05);
 }else{
  vec3 shade=mix(colour*.53,blue,.59);
  col=mix(shade,light,min(1.,sun*1.6+.08));
  vec2 t=fract(tile);
  float randomness=noise(floor(tile)+seed);
  float fine=1.-smoothstep(.25,1.08,max(fwidth(tile).x,fwidth(tile).y));
  if(kind==1.){
   // Bring mortar and the courses of a brick wall out only when they can be resolved.
   vec2 course=vec2(dot(world.xy,vec2(facing.y,-facing.x))/.225,world.z/.076);
   course.x+=mod(floor(course.y),2.)*.5;
   vec2 joint=abs(fract(course)-.5);
   float resolve=1.-smoothstep(.09,.56,fwidth(course.y));
   float mortar=smoothstep(.425,.49,max(joint.x,joint.y));
   col+=resolve*(.12*mortar+.105*(noise(floor(course)+seed)-.5));
  }
  if(kind!=2.){
   vec2 q=abs(t-.5);
   vec2 frame=kind==3.?vec2(.453,.425):vec2(.288,.30);
   if(kind==5.)frame=vec2(.336,.37);
   if(kind==6.)frame=vec2(.49,.297);
   if(kind==7.)frame=vec2(.41,.345);
   if(kind==8.)frame=vec2(.4,.41);
   float pane=1.-smoothstep(-.018,.028,max(q.x-frame.x,q.y-frame.y));
   // The glass mask also drives the illustrated finishes. Integrate its edges
   // over a pixel before narrow mullions turn into speckles at block scale.
   vec2 halfPixel=clamp(fwidth(tile)*.52,vec2(.01),vec2(.46));
   vec2 cover=1.-smoothstep(frame-halfPixel,frame+halfPixel,q);
   glazing=cover.x*cover.y*fine;
   vec3 glass=mix(ink,blue,.18+randomness*.83);
   glass+=.18*step(.55,t.y)*sun+.07*step(.5,t.x);
   if(kind==3.){
    float band=sin(.092*world.z+.29*sin(tile.x*.62));
    glass=mix(glass,vec3(.58,.75,.85),.4*sun+.08+.13*band);
    glass+=vec3(.20,.127,.062)*pow(max(0.,band),8.)*sun;
   }
   else if(randomness>.931)glass=mix(glass,vec3(.9,.67,.4),.4);
   float sill=step(.16,t.y)*step(t.y,.21)*step(q.x,.34);
   col=mix(col,glass,mix(.23,pane,fine));
   if(kind==5.||kind==8.)col+=fine*step(.378,q.x)*mix(-.095,.11,step(.5,t.x));
   if(kind==7.)col-=fine*.09*step(.88,t.y);
   col+=.13*sill*fine;
   col-=fine*.14*(1.-smoothstep(.014,.062,t.y));
   col+=fine*.06*step(.91,t.y);
  }else{col-=.05*step(.948,fract(tile.y*4.));}
  col-=.18*exp(-max(world.z,0.)*.33);
  col+=.06*step(coord.z-.45,world.z);
 }
 bool roof=kind==0.||kind==4.;
 bool sampleHere=selected>0.&&((selected>1.5)==roof);
 if(sampleHere&&nearSurface>0.){
   vec2 metres=roof?relative.xy:vec2(dot(relative.xy,vec2(facing.y,-facing.x)),relative.z);
   vec3 grainColour=matterAt(metres);
   vec3 key=mix(vec3(.56,.7,.84),vec3(1.14,1.05,.94),smoothstep(0.,.78,sun));
   col=mix(col,grainColour*key,nearSurface);
 }
 col=mix(col,vec3(.97,.63,.30),.12*step(2.5,selected));
 geography=vec4(0.,0.,0.,strength);
 architecture=vec4(roof?.44:.7+.26*glazing,fract(seed*.61803),sun,1.);
 frag=vec4(finish(col)+grain*.015,strength);
}`;
function program(gl: WebGL2RenderingContext, v: string, f: string) {
  const p = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, v],
    [gl.FRAGMENT_SHADER, f],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('The browser could not create a shader.');
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader setup failed.');
    gl.attachShader(p, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(p) ?? 'Could not link the drawing program.');
  return p;
}
export function landscape(
  canvas: HTMLCanvasElement,
  route: Journey,
  base: string,
  changed: () => void,
  fail: (s: string) => void,
) {
  const context = canvas.getContext('webgl2', {
    alpha: false,
    antialias: true,
    depth: true,
    preserveDrawingBuffer: false,
  });
  if (!context) throw new Error('This view needs WebGL 2. Enable hardware acceleration and reopen it.');
  const gl = context;
  const art = studio(gl, quad, program);
  const marine = route.aerial?.harbour ? harbour(gl, route.aerial.harbour, program) : undefined;
  const photos = surveyFor(gl, route, base, changed, fail);
  const atlas = makeAtlas(gl, base, route.planet, changed);
  const matter = makeSurface(gl, changed);
  const globe = program(gl, quad, sphere),
    houses = program(gl, block, detail);
  const residents = new Map<string, { buffer: WebGLBuffer; vao: WebGLVertexArrayObject; count: number }>();
  const locations = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  function uniform(p: WebGLProgram, key: string) {
    let names = locations.get(p);
    if (!names) {
      names = new Map();
      locations.set(p, names);
    }
    if (!names.has(key)) names.set(key, gl.getUniformLocation(p, key));
    return names.get(key) ?? null;
  }
  function bind(p: WebGLProgram, camera: Camera) {
    gl.useProgram(p);
    const w = camera.width;
    gl.uniform2f(uniform(p, 'angle'), Math.cos(camera.tilt), Math.sin(camera.tilt));
    gl.uniform2f(uniform(p, 'span'), w * Math.max(1, camera.aspect), w * Math.max(1, 1 / camera.aspect));
    gl.uniform3f(uniform(p, 'at'), ...camera.at);
  }
  function admit(building: Building) {
    const mesh = meshOf(building),
      buffer = gl.createBuffer(),
      vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
    let offset = 0;
    for (const [index, n] of [3, 3, 3, 2, 3].entries()) {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, n, gl.FLOAT, false, STRIDE * 4, offset);
      offset += n * 4;
    }
    gl.bindVertexArray(null);
    const resident = { buffer, vao, count: mesh.length / STRIDE };
    residents.set(building.slot, resident);
    return resident;
  }
  function drop(key: string) {
    const item = residents.get(key);
    if (!item) return;
    gl.deleteBuffer(item.buffer);
    gl.deleteVertexArray(item.vao);
    residents.delete(key);
  }
  function draw(
    camera: Camera,
    visible: readonly Building[],
    focus: Target | undefined,
    eye: Pair,
    local: boolean,
    loaded: boolean,
    paint: number,
    year: number,
    sheet?: Sheet,
  ) {
    const g = gl;
    art.begin(canvas.width, canvas.height);
    g.viewport(0, 0, canvas.width, canvas.height);
    g.clear(g.DEPTH_BUFFER_BIT);
    g.disable(g.DEPTH_TEST);
    g.disable(g.BLEND);
    const width = camera.width;
    bind(globe, camera);
    const stats = photos.bind(globe, width, eye, year, sheet);
    const gap = distance(eye, route.center, route.radius);
    const reach = Math.max(width * 0.23, route.across * 0.67);
    const away = ease(reach, reach * 2, gap);
    const tiles = atlas.bind(globe, eye, width, route.radius, camera.aspect, away === 0);
    g.uniform1f(uniform(globe, 'away'), away);
    g.uniform2f(uniform(globe, 'center'), ...eye);
    g.uniform1f(uniform(globe, 'radius'), route.radius);
    g.uniform1f(uniform(globe, 'ink'), local ? ease(3200, 820, width) : 0);
    g.drawArrays(g.TRIANGLES, 0, 3);
    const fleet = marine?.draw(year, camera, bind);
    const strength = ease(2100, 720, width);
    let drawn = 0;
    let blend = 0;
    if (strength > 0) {
      g.enable(g.DEPTH_TEST);
      g.depthFunc(g.LESS);
      g.enable(g.BLEND);
      g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA);
      bind(houses, camera);
      const ready = matter.bind(houses, width, focus?.seed ?? 0);
      if (ready && loaded) blend = ease(8, 0.28, width);
      g.uniform1f(uniform(houses, 'nearSurface'), blend);
      g.uniform1f(uniform(houses, 'strength'), strength);
      g.uniform1f(uniform(houses, 'depthRange'), route.across * 3);
      for (const shadow of [1, 0]) {
        g.uniform1f(uniform(houses, 'shadow'), shadow);
        for (const b of visible) {
          if (!inFrame(b, camera, shadow === 1)) continue;
          if (!shadow) drawn++;
          const mesh = residents.get(b.slot) ?? admit(b);
          g.uniform1f(
            uniform(houses, 'selected'),
            b.slot === focus?.slot ? (width > 65 ? 3 : focus.surface.startsWith('roof/') ? 2 : 1) : 0,
          );
          g.bindVertexArray(mesh.vao);
          g.drawArrays(g.TRIANGLES, 0, mesh.count);
        }
      }
      g.bindVertexArray(null);
    }
    art.finish(paint, width, route.radius, strength, blend, camera.at[0], camera.at[1]);
    return {
      ...stats,
      drawn,
      blend,
      tiles,
      meshes: residents.size,
      boats: fleet?.boats ?? 0,
      piers: fleet?.piers ?? 0,
    };
  }
  return {
    draw,
    drop,
    matter,
    dispose() {
      for (const key of residents.keys()) drop(key);
      photos.dispose();
      marine?.dispose();
      art.dispose();
      atlas.dispose();
      matter.dispose();
      gl.deleteProgram(globe);
      gl.deleteProgram(houses);
    },
  };
}

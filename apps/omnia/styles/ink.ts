// The washes, pens and shadow rows follow docs/look.md. At this stage the edges
// come from the face and colour buffers. They are not individual drawn paths.
export const ink = `
const vec3 inkPaper = vec3(1., .982, .925);
const vec3 inkPen = vec3(.075, .086, .146);
const vec3 inkBlue = vec3(.115, .303, .474);
const vec3 inkRust = vec3(.555, .223, .118);

// Rows are fixed to the plan. As their spacing halves, only the odd rows lift.
// Each indented line runs out of ink near the ends of its strokes.
float inkRows(vec2 place, vec2 normal, float pitch, float pen, float seed, float tooth){
  float octave = floor(pitch);
  vec2 p = place*exp2(-octave);
  float v = dot(p,normal);
  float row = floor(v+.5);
  float between = smoothstep(.06,.98,pitch-octave);
  float fade = 1. - mod(row,2.)*between;
  float u = dot(p,vec2(normal.y,-normal.x));
  vec2 mark = vec2(u*.28,row);
  float slit = mix(noise(mark+seed),noise(.5*mark+seed),between);
  float pressure = smoothstep(.15,.67,slit);
  float px = (v-row)*exp2(octave-pitch)*11.;
  float dist = abs(px + .44*tooth + .58*(slit-.5));
  float taper = (.2 + .36*pressure);
  return (1.-smoothstep(taper-.42/pen,taper+.45/pen,dist))*fade*pressure;
}

// A few of the brightest points get a pair of crossed strokes in gold leaf.
vec3 inkNight(Art a, vec2 p, float grain){
  vec2 cell = floor(p/88.);
  vec2 offset = vec2(hash(cell+3.),hash(cell+17.));
  vec2 d = abs((fract(p/88.)-.1-.8*offset)*88.);
  float nib = 1.-smoothstep(.16,.87,min(d.x,d.y));
  float glint = nib*(1.-smoothstep(.5,5.,max(d.x,d.y)));
  glint *= smoothstep(.52,.96,hash(cell));
  vec3 sheet = mix(vec3(.033,.043,.087),vec3(.082,.124,.195),a.uv.y*.55);
  return sheet+.017*grain+a.rgb*.84+vec3(.96,.83,.64)*glint;
}

// Read the water mask at four points on a small circle. Their inner envelope
// gives a second broken blue hairline just offshore, including around islands.
vec2 inkShelf(float radius){
  vec2 u = vec2(.961,.277)*radius;
  vec2 v = vec2(-u.y,u.x);
  float deep = min(min(waterAt(u),waterAt(-u)),min(waterAt(v),waterAt(-v)));
  return vec2(1.-deep,clamp(fwidth(deep)*.65+deep*(1.-deep)*2.,0.,1.));
}

vec3 paint(Art a){
  vec2 sheetSize = 1./abs(vec2(dFdx(a.uv.x),dFdy(a.uv.y)));
  float shorter = min(sheetSize.x,sheetSize.y);
  float pen = clamp(shorter/1320.,.75,1.75);
  vec2 p = a.px/pen;
  float grain = hash(a.px)-.5;
  float tooth = noise(p*.185)-.5;
  float tide = noise(p*.027)-.5;
  float stain = noise(p*.0093)-.5;
  float wet = .64*tide+.6*stain+.28*tooth;
  float detail = smoothstep(.1,.9,a.material);
  float built = clamp(a.wall+a.roof+a.pane,0.,1.);
  float local = 1.-smoothstep(1100.,5000.,span);
  float pitch = log2(11.*pen*span/shorter);
  float hatch = inkRows(a.ground,vec2(-.286,.958),pitch,pen,0.,tooth);
  float crossRow = inkRows(a.ground,vec2(.704,.71),pitch+.32,pen,a.seed*41.,tooth);
  vec2 shelf = inkShelf((5.6+tooth*.62)*pen);
  // Pull the wet brush short of the lit edge, and let it pool across the fold.
  vec2 drag = vec2(1.95,-1.36)*pen;
  float ridge = luma(sampleAt(drag))-luma(sampleAt(-drag));
  float reserve = smoothstep(.075,.48,ridge)*(.72+tooth*.46);
  float pool = smoothstep(.075,.48,-ridge);
  float dark = 1.-smoothstep(.07,.57,a.lum);
  float cold = smoothstep(-.02,.16,a.rgb.b-a.rgb.r);
  float light = smoothstep(.02,.7,a.sun);

  // The greens and ochres follow the survey, so city, park, mountain and desert
  // retain distinct values. Keep the pale white of snow and of bare paper.
  float leaf = smoothstep(.001,.086,a.rgb.g-.57*a.rgb.r-.43*a.rgb.b);
  float ochre = smoothstep(.023,.25,a.rgb.r-a.rgb.b);
  vec3 land = mix(vec3(.958,.93,.832),vec3(.981,.811,.565),ochre);
  land = mix(land,vec3(.629,.764,.564),leaf);
  land = mix(land,inkPaper,smoothstep(.43,.86,a.lum));
  land -= vec3(.132,.128,.091)*dark;
  vec3 paving = mix(vec3(.956,.928,.836),inkPaper,a.street);
  float shade = 1.-smoothstep(.054,.213,a.lum);
  paving = mix(paving,vec3(.733,.763,.843),shade);
  vec3 wash = mix(land,paving,local);

  vec3 sea = mix(vec3(.825,.912,.948),vec3(.488,.728,.856),
                 clamp(.19+shelf.x*.52+1.3*a.lum+wet*.24,0.,1.));
  sea = mix(sea,inkBlue,shelf.y*(.33+.28*tooth));
  wash = mix(wash,sea,a.water);
  vec3 lane = mix(inkPen,inkRust,smoothstep(.33,.72,a.avenues));
  wash = mix(wash,lane,(1.-pow(1.-a.avenues,1.9))*(.39+tooth*.12));

  // Small differences in the roof and plaster recipes belong to each house.
  float clay = smoothstep(.37,.43,a.seed);
  vec3 roof = mix(vec3(.688,.806,.894),vec3(.967,.723,.582),clay);
  roof = mix(roof,vec3(.935,.804,.534),smoothstep(.89,.96,a.seed));
  roof += .18*(a.lum-.45);
  vec3 wall = mix(vec3(.998,.974,.907),vec3(.986,.814,.717),a.seed);
  wall = mix(vec3(.722,.754,.837),wall,.12+.88*light);
  vec3 glass = mix(vec3(.166,.259,.39),vec3(.821,.893,.915),smoothstep(.035,.57,a.lum));
  glass = mix(glass,vec3(1.,.821,.536),smoothstep(.05,.32,a.rgb.r-a.rgb.b));
  wash = mix(wash,roof,a.roof);
  wash = mix(wash,wall,a.wall);
  wash = mix(wash,glass,a.pane);

  // At a pin retain the full relief of the source and the hue of the pigment.
  vec3 sampleWash = mix(vec3(.756,.462,.321),vec3(.353,.596,.731),cold);
  sampleWash = mix(inkPen,sampleWash,smoothstep(.012,.35,a.lum));
  sampleWash = mix(sampleWash,inkPaper,smoothstep(.22,.86,a.lum));
  wash = mix(wash,sampleWash,detail);
  wash = mix(wash,inkPaper,reserve*(.32+.33*built));
  wash -= max(inkPaper-wash,vec3(.055))*(wet*.273+tooth*.09+pool*.154);

  // The same light chooses the shaded faces, the twilight wash and the pen.
  float night = a.globe*(1.-smoothstep(.025,.42,a.sun));
  float dusk = a.globe*(1.-smoothstep(.012,.154,abs(a.sun-.25)));
  wash = mix(wash,vec3(1.,.648,.464),.37*dusk);
  wash = mix(wash,vec3(.041,.061,.149)+.156*wash,night);
  wash = mix(wash,mix(inkPaper,vec3(.313,.402,.578),night),a.cloud*.88);

  float groundShade = local*(1.-built)*shade;
  float rows = hatch*(.55*groundShade+.45*dusk+.38*a.water*(1.-a.globe));
  rows += crossRow*(.56*a.wall*(1.-light)+.18*a.pane+.25*a.roof);
  // A close surface is registered to its pin. At millimetres, adding a city
  // offset to this coordinate would round the space between strokes to zero.
  if(detail>0.){
    vec2 pin = (a.uv-.5)*sheetSize*span/shorter;
    float grooves = inkRows(pin,vec2(.704,.71),pitch-.11,pen,a.seed*41.,tooth);
    rows = mix(rows,grooves*.39*dark,detail);
  }
  vec3 nib = mix(inkPen,inkBlue,a.water);
  nib = mix(nib,mix(inkBlue,inkRust,clay),a.roof);
  nib = mix(nib,vec3(.638,.786,.956),night);
  wash = mix(wash,nib,clamp(rows,0.,.72)*(1.-a.cloud));
  float strength = .285+.33*built+.15*detail;
  float fine = smoothstep(.064,.77,a.edge)*strength*(.88+.3*tooth);
  float outline = max(.91*a.line,.895*a.shore);
  vec3 outlinePen = mix(inkPen,vec3(.635,.813,.96),night);
  wash = mix(wash,nib,fine*(1.-.75*a.cloud));
  wash = mix(wash,outlinePen,outline*(.965+.07*tooth));
  vec3 sheet = wash+.024*grain+.016*tooth;
  return clamp(mix(sheet,inkNight(a,p,grain),a.sky),0.,1.);
}
`;

/** Sunbeam. Warm, stepped light over blue-violet shadows. Four neighbours give both
 * the wash inside a shape and the narrow rim of light on its sunward edge. */
export const sunbeam = `
float solBands(float light, float steps) {
  float level = clamp(light, 0., 1.);
  float p = steps * level;
  return mix(level, (floor(p) + smoothstep(.39, .61, fract(p))) / steps, .82);
}

// Small four-point stars in the sky. Leave the scene itself free of screen-space grain.
vec3 solSky(Art a) {
  vec3 dusk = mix(vec3(.154,.128,.332), vec3(.035,.054,.167), smoothstep(.04,.95,a.uv.y));
  vec2 cell = floor(a.px/73.);
  float id = hash(cell);
  vec2 at = abs(fract(a.px/73.) - .21 - .58*vec2(hash(cell+45.3),hash(cell+88.2))) * 73.;
  at.x *= 1.42;
  float rays = max(at.x,at.y) + 6.*min(at.x,at.y);
  float gleam = (1.-smoothstep(.12,1.,rays/8.5))*smoothstep(.77,.94,id);
  vec3 star = mix(vec3(1.,.81,.47),vec3(.64,1.,1.),hash(cell+11.));
  vec3 glow = vec3(.27,.83,1.)*smoothstep(.055,.54,a.lum);
  return dusk + glow + star*(gleam + .8*smoothstep(.12,.53,a.lum-a.rgb.b*.3));
}

vec3 solLand(Art a, vec3 wash, float value, float light) {
  float green = smoothstep(.012,.087,wash.g-.56*wash.r-.44*wash.b);
  float dry = smoothstep(.007,.115,wash.r - .77*wash.g - .23*wash.b);
  float ice = smoothstep(.57,.86,min(wash.r,min(wash.g,wash.b)));
  float hills = solBands(.67*light+.68*value-.10,5.);
  vec3 glade = mix(vec3(.088,.26,.41),vec3(.138,.745,.49),smoothstep(.03,.52,hills));
  glade = mix(glade,vec3(.77,.95,.425),smoothstep(.45,.98,hills));
  vec3 sand = mix(vec3(.49,.28,.465),vec3(1.,.838,.50),hills);
  vec3 forest = mix(glade,sand,dry*(1.-.8*green));
  vec3 clay = mix(vec3(.27,.245,.454),vec3(.97,.69,.51),smoothstep(.08,.625,value));
  clay = mix(clay,vec3(1.,.936,.74),smoothstep(.60,.92,value));
  // At regional scale small neutral shapes become painted stone and terra cotta.
  vec3 land = mix(clay,forest,max(a.globe,max(dry,green)));
  return mix(land,vec3(.87,.99,1.),ice);
}

vec3 solSea(Art a, float value, float light) {
  float depth = solBands(.48*light + .97*value - .07,5.);
  vec3 sea = mix(vec3(.091,.136,.395),vec3(.055,.389,.815),smoothstep(.02,.54,depth));
  float bay=(1.-smoothstep(55000.,165000.,span))*smoothstep(.08,.27,value);
  sea=mix(sea,vec3(.035,.466,.776)+.24*(value-.23),bay*.75);
  sea = mix(sea,vec3(.02,.816,.829),smoothstep(.5,.86,depth));
  sea = mix(sea,vec3(.38,.98,.88),smoothstep(.79,1.,depth));
  // Let bright breaks in the original water catch light. The shore supplies the foam.
  float glint = smoothstep(.14,.33,a.lum-value)*a.edge;
  return mix(sea,vec3(.9,1.,.93),.78*glint);
}

vec3 solTown(Art a, float value, float light) {
  float id = a.seed;
  vec3 roof = mix(vec3(1.,.356,.285),vec3(1.,.655,.25),smoothstep(.21,.52,id));
  roof = mix(roof,vec3(.27,.86,.77),smoothstep(.545,.60,id));
  roof = mix(roof,vec3(.305,.538,.79),smoothstep(.745,.79,id));
  roof = mix(roof,vec3(1.,.791,.53),smoothstep(.90,.92,id));
  float paintValue = solBands(value,6.);
  roof = mix(vec3(.265,.198,.41),roof,.35+.42*light+.22*paintValue);
  roof = mix(roof,vec3(1.,.918,.632),.46*smoothstep(.56,.96,paintValue));
  vec3 stucco = mix(vec3(1.,.863,.592),vec3(1.,.646,.466),smoothstep(.12,.38,id));
  stucco = mix(stucco,vec3(1.,.946,.784),smoothstep(.43,.65,id));
  stucco = mix(stucco,vec3(.56,.916,.79),smoothstep(.92,.95,id));
  vec3 shade = mix(vec3(.229,.168,.374),vec3(.528,.547,.86),smoothstep(.09,.58,value));
  float facing = solBands(.74*light + .54*value - .095,4.);
  vec3 wall = mix(shade,stucco,smoothstep(.11,.74,facing));
  wall += vec3(.065,.095,.105)*(paintValue-.5);
  vec3 pane = mix(vec3(.096,.119,.32),vec3(.17,.71,.866),smoothstep(.115,.59,paintValue));
  pane = mix(pane,vec3(.85,1.,.97),smoothstep(.57,.86,paintValue));
  pane = mix(pane,vec3(1.,.786,.372),smoothstep(.10,.27,a.rgb.r-a.rgb.b));
  return (a.roof*roof+a.wall*wall+a.pane*pane)/max(.001,a.roof+a.wall+a.pane);
}

vec3 paint(Art a) {
  if(a.sky>.999) return clamp(solSky(a),0.,1.);
  vec3 nw = sampleAt(vec2(-1.,1.)), ne = sampleAt(vec2(1.,1.));
  vec3 sw = sampleAt(vec2(-1.,-1.)), se = sampleAt(vec2(1.,-1.));
  vec3 mean = (nw + ne + sw + se)*.25;
  float relief = clamp(a.roof+a.wall+a.pane,0.,1.);
  float aerial = smoothstep(1600.,12000.,span);
  float washAmount = (1.-a.line)*mix(.31,.72,aerial)*(1.-.63*a.material);
  vec3 wash = mix(a.rgb,mean,washAmount);
  float value = luma(wash);
  float light = solBands(a.sun,4.);
  vec3 scene = vec3(0.);
  if(relief<1.){
    vec3 land = solLand(a,wash,value,light);
    vec3 sea = solSea(a,value,light);
    scene = mix(land,sea,a.water);
    scene = mix(scene,mix(vec3(.382,.935,.866),vec3(1.,.958,.715),1.-a.water),a.shore*.82);
    vec3 cloud = mix(vec3(.58,.612,.93),vec3(1.,.987,.87),
                     smoothstep(.36,.77,solBands(.74*value+.33*light,4.)));
    scene = mix(scene,cloud,smoothstep(.14,.72,a.cloud));
    float paving = solBands(value,6.);
    vec3 street = mix(vec3(.19,.189,.365),vec3(.556,.596,.781),smoothstep(.065,.42,paving));
    street = mix(street,vec3(1.,.9,.61),smoothstep(.46,.72,value));
    scene = mix(scene,street,a.street);
    vec3 lane = mix(vec3(.54,.38,.47),vec3(1.,.965,.776),smoothstep(.33,.76,a.avenues));
    scene = mix(scene,lane,.87*(1.-pow(1.-a.avenues,1.78)));
  }
  if(relief>0.) scene = mix(scene,solTown(a,value,light),relief);
  // Keep colour differences between fired clay, flint, glass and metal at every scale.
  vec3 grain = mix(vec3(.144,.118,.318),vec3(1.,.914,.685),solBands(value,6.));
  vec3 mineral = grain + (wash-value)*1.19 + .22*(a.rgb-mean);
  scene = mix(scene,mineral,a.material*.87);
  float slope = luma(nw-se)*.83 + luma(ne-sw)*.25;
  float fill = smoothstep(.12,.66,a.edge)*(1.-aerial*.79);
  float stroke = max(a.line*.93,fill*mix(.46,.18,a.material));
  vec3 ink = mix(vec3(.099,.088,.237),vec3(.133,.296,.583),a.globe);
  scene = mix(scene,ink,stroke);
  float key = smoothstep(.025,.24,-slope)*max(a.line,fill);
  scene = mix(scene,vec3(1.,.89,.52),key*(.36+.54*light));
  if(a.sky>0.) scene = mix(scene,solSky(a),a.sky);
  return clamp(scene,0.,1.);
}
`;

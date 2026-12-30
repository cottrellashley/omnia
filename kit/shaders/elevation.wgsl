// A virtual height field shared by the globe and the close cover. The three
// rows of the index are coarse to fine, with each origin relative to the eye.
struct HeightIndex {
  rows: array<vec4f,3>,
  tiles: array<vec4f,36>,
  centre: vec3f,
  metres: f32,
  middle: vec3f,
  thing: f32,
  x: vec3f,
  show_under: f32,
  y: vec3f,
  width: f32,
  z: vec3f,
  present: f32,
  east: vec4f,
  atlas: vec4f,
  phase: vec4f,
}
@group(0) @binding(20) var<uniform> survey_grid: HeightIndex;
@group(0) @binding(21) var surveyed: texture_2d_array<f32>;
@group(0) @binding(22) var between_heights: sampler;

struct Relief {
  // rise per metre east and north, elevation, local convexity
  shape: vec4f,
  // The gradient at the coarsest level, and weight of the survey.
  broad: vec2f,
  weight: f32,
}

fn height_entry(i: u32, tile: vec2i) -> f32 {
  if any(tile<vec2i(0)) || any(tile>=vec2i(6)) { return -1; }
  let cell = vec2u(tile);
  return survey_grid.tiles[12*i+2*cell.y+cell.x/4][cell.x%4];
}

fn surveyed_height(at: vec2f, layer: i32) -> f32 {
  // Decode before interpolating. Filtering the two bytes separately on
  // some chips introduces a false cliff every time the low byte wraps.
  let coord = (floor(at + 0.5) + 1) / 258;
  let a = textureGather(0, surveyed, between_heights, coord, layer);
  let b = textureGather(1, surveyed, between_heights, coord, layer);
  let h = a * 32640 + (b * 127.5 - 16384);
  let t = fract(at + 0.5);
  return mix(mix(h.w, h.z, t.x), mix(h.x, h.y, t.x), t.y);
}

fn survey_near(own:vec3f, moved:vec3f) -> vec2f {
  // Subtract before projecting. In particular, atanh(a)-atanh(b) =
  // atanh((a-b)/(1-ab)). Taking the two large values first loses the
  // low bits on the way into a valley.
  let radius = survey_grid.metres;
  let toward = survey_grid.centre;
  let tangent = moved - dot(moved,toward)*toward;
  let separation=length(own-toward);
  let delta = mix(tangent,own-toward,smoothstep(0.00018,0.00046,max(separation,survey_grid.width/radius)));
  let east = survey_grid.east.xyz;
  let x = dot(own,vec3f(east.y,-east.x,0));
  // atanh on some chips loses the low bits near zero (a logarithm of
  // almost one). At metre scale this made horizontal terraces. Use the
  // first three nonzero terms of each projection around the local origin.
  let side=dot(delta,east);
  let ratio=side/max(0.00001,x);
  let small=ratio*ratio;
  let lon = select(atan2(side,x),ratio*(1+small*(-1.0/3+small*0.2)),x>0 && abs(ratio)<0.025);
  let sin_delta = delta.z/max(1-own.z*survey_grid.centre.z,0.00001);
  let sq=sin_delta*sin_delta;
  let lat = select(atanh(clamp(sin_delta,-0.99999,0.99999)),sin_delta*(1+sq*(1.0/3+sq*0.2)),abs(sin_delta)<0.025);
  return vec2f(lon,-lat)*0.159154943;
}

fn survey_uv(own:vec3f) -> vec2f { return survey_near(own,own-survey_grid.centre); }

fn local_relief(own:vec3f, moved:vec3f) -> Relief {
  var result = Relief();
  if survey_grid.rows[0].w <= 0 { return result; }
  let uv = survey_near(own,moved);
  let circumference = 6.2831853 * survey_grid.metres * length(own.xy);
  for(var i=0u; i<3; i++) {
    let row = survey_grid.rows[i];
    if row.w <= 0 { continue; }
    let p = uv * row.x + row.yz;
    let tile = vec2i(floor(p));
    let entry = height_entry(i,tile);
    if entry < 0 { continue; }
    let at = fract(p)*256;
    let sides = min(at,256-at);
    var came = 2*fract(entry);
    // At the join use the slower of the neighbours until both are ready.
    // Read through the gutter once the neighbours agree.
    let join = select(18.0,64.0,i==0u);
    if min(sides.x,sides.y)<join {
      let offset = select(vec2i(-1),vec2i(1),at>vec2f(128));
      let beside = vec2f(height_entry(i,tile+vec2i(offset.x,0)),height_entry(i,tile+vec2i(0,offset.y)));
      let speeds = mix(2*fract(beside),vec2f(1),smoothstep(vec2f(0),vec2f(join),sides));
      came = min(came,min(speeds.x,speeds.y));
    }
    if came <= 0 { continue; }
    let layer = i32(entry)%64;
    let step = circumference/(256*row.x);
    let h = surveyed_height(at,layer);
    let right = surveyed_height(at+vec2f(0.85,0),layer);
    let left = surveyed_height(at-vec2f(0.85,0),layer);
    let north = surveyed_height(at-vec2f(0,0.85),layer);
    let south = surveyed_height(at+vec2f(0,0.85),layer);
    let slope = vec2f(right-left,north-south)/(1.7*step);
    let bend = (4*h-(right+left+north+south))/step;
    let share = came * row.w;
    let total = result.weight + (1-result.weight)*share;
    if result.weight==0 { result.broad = slope; }
    else if i==1 {
      result.broad = mix(result.broad,slope,came*survey_grid.rows[2].w/max(0.00001,survey_grid.rows[1].w));
    }
    result.shape = mix(result.shape,vec4f(slope,h,bend),share/max(total,0.00001));
    result.weight = total;
  }
  result.weight *= survey_grid.present;
  return result;
}
// The survey covers the whole globe, including the poles. At a plate
// boundary the caller supplies coordinates on the winning sheet.
@group(0) @binding(23) var whole_heights: texture_2d<f32>;
@group(0) @binding(24) var old_heights: texture_2d_array<f32>;
@group(0) @binding(25) var around_globe: sampler;

fn earthward(own: vec3f) -> vec2f {
  let lon = atan2(own.y,own.x);
  let lat = atan2(own.z,length(own.xy));
  return vec2f(0.5,0.5)+vec2f(lon,-2*lat)*0.159154943;
}

fn globe_height(at: vec2f) -> f32 {
  let pair = textureSampleLevel(whole_heights,around_globe,at,0).xy;
  return dot(pair,vec2f(127.5,32640))-16384;
}

// Value and support are interpolated together, first across space, then
// across time. An unknown neighbour contributes neither height nor weight.
fn old_height(at: vec2f) -> vec2f {
  let a=textureSampleLevel(old_heights,around_globe,at,0,0).xy;
  let b=textureSampleLevel(old_heights,around_globe,at,1,0).xy;
  let pair=mix(a,b,survey_grid.atlas.z);
  return vec2f(8160*pair.x / max(0.0001,pair.y),pair.y);
}

fn whole_relief(own:vec3f) -> Relief {
  var result=Relief();
  let maps = survey_grid.atlas;
  if max(maps.x,maps.y)<=0 {return result;}
  let at=earthward(own);
  let d=1/vec2f(textureDimensions(whole_heights));
  let dx=vec2f(d.x,0);
  let dy=vec2f(0,d.y);
  let metres=6.2831853*survey_grid.metres*d.x;
  let h=globe_height(at);
  let l=globe_height(at-dx);
  let r=globe_height(at+dx);
  let n=globe_height(at-dy);
  let s=globe_height(at+dy);
  let slope = vec2f((r-l)/max(0.14,length(own.xy)),n-s)/(2*metres);
  let bend = (4*h-l-r-n-s)/metres;
  // True regional slopes are small in a map spanning a continent.
  // Exaggerate their lighting only. The elevation remains in metres.
  result.shape=vec4f(slope*6,h,bend*2);
  result.broad=result.shape.xy;
  result.weight=maps.x;
  return result;
}

fn ancient_relief(own:vec3f, modern:Relief) -> Relief {
  let maps=survey_grid.atlas;
  if survey_grid.east.w==0 {return modern;}
  let at=earthward(own);
  var ground=modern;
  let here=old_height(at);
  let confidence=maps.y*here.y;
  // A surface of the far past is not an exact modern topographic survey.
  // Retain drainage-scale shapes only where there is evidence for high land.
  let former = smoothstep(0,1,survey_grid.east.w);
  let leave = smoothstep(0.35,9,maps.w);
  let modern_h = max(0,modern.shape.z);
  // Outside the dated record, ease away the modern summits. Keep some
  // large folds for texture without claiming a modern ridge still stands.
  let known = mix(modern_h * (1-0.92*leave),here.x,confidence);
  let blend=former * (0.25+0.75*leave);
  let rugged=smoothstep(90,1450,known);
  let keeps=mix(1,0.055+0.81*rugged,blend*max(leave,confidence));
  let dx=vec2f(1/f32(textureDimensions(old_heights).x),0);
  let dy=vec2f(0,1/f32(textureDimensions(old_heights).y));
  let west=old_height(at-dx);
  let east=old_height(at+dx);
  let north=old_height(at-dy);
  let south=old_height(at+dy);
  let along=vec2f((east.x-west.x)*min(east.y,west.y)/max(length(own.xy),0.2),
    (north.x-south.x)*min(north.y,south.y));
  let slope=along*16/(6.2831853*survey_grid.metres*dx.x);
  ground.shape=vec4f(modern.shape.xy*keeps+slope*confidence*blend,
    mix(modern_h,known,blend),modern.shape.w*keeps);
  ground.broad=modern.broad*keeps+slope*confidence*blend;
  ground.weight=max(modern.weight,confidence);
  return ground;
}

fn relief_near(own:vec3f, moved:vec3f) -> Relief {
  let tile=local_relief(own,moved);
  var result=tile;
  if tile.weight<1 && survey_grid.atlas.x>0 {
    let globe=whole_relief(own);
    let total=tile.weight+(1-tile.weight)*globe.weight;
    let f=tile.weight/max(0.000001,total);
    result.shape=mix(globe.shape,tile.shape,f);
    result.broad=mix(globe.broad,tile.broad,f);
    result.weight=total;
  }
  return ancient_relief(own,result);
}

fn relief_at(own:vec3f) -> Relief {
  return relief_near(own,own-survey_grid.centre);
}

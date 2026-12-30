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
  // Both taps of the slope filter must see through the join, even at a corner.
  let size = f32(textureDimensions(surveyed, 0).x);
  let coord = (floor(at + 0.5) + (size - 256) * 0.5) / size;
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

fn relief_at(own:vec3f) -> Relief {
  return relief_near(own,own-survey_grid.centre);
}

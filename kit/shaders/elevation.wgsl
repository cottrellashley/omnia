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
  let pair = textureSampleLevel(surveyed,between_heights,(at+1)/258,layer,0).xy;
  return dot(pair,vec2f(16320,63.75))-4096;
}

fn survey_uv(own:vec3f) -> vec2f {
  // Subtract before projecting. In particular, atanh(a)-atanh(b) =
  // atanh((a-b)/(1-ab)). Taking the two large values first loses the
  // low bits on the way into a valley.
  let delta = own - survey_grid.centre;
  let east = survey_grid.east.xyz;
  let x = dot(own,vec3f(east.y,-east.x,0));
  let lon = atan2(dot(delta,east),x);
  let sin_delta = delta.z/max(1-own.z*survey_grid.centre.z,0.00001);
  let lat = atanh(clamp(sin_delta,-0.99999,0.99999));
  return vec2f(lon,-lat)*0.159154943;
}

fn relief_at(own:vec3f) -> Relief {
  var result = Relief();
  if survey_grid.rows[0].w <= 0 { return result; }
  let uv = survey_uv(own);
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

// Authored surveys keep their own cover. In rough country let the actual
// hillsides, their vegetation, water and snow show between individual assets.
fn visible_cover(at:vec2f) -> f32 {
  if survey_grid.show_under==0 || survey_grid.rows[0].w<=0 { return 1; }
  var survey = 0.0;
  var tone = 0.0;
  for(var i=0u;i<rims.many;i++){
    survey = max(survey,rims.each[i].survey);
    tone = max(tone,rims.each[i].toned);
  }
  if survey>=1 || tone<=0 { return 1; }
  let middle = survey_grid.middle;
  let axes = mat3x3f(survey_grid.x,survey_grid.y,survey_grid.z);
  let own = normalize(on_level_ground(at,middle) - middle)*axes;
  let ground = relief_at(own);
  let grade = max(length(ground.broad),length(ground.shape.xy));
  let up = ground.shape.z/survey_grid.metres;
  // Do not mistake a bench on a cliff or a bowl between ridges for a
  // lowland farm. Check a fixed distance along both axes across tile edges.
  let across = survey_uv(own);
  let reach = 0.000058;
  let step = reach/(6.2831853*length(own.xy));
  let row = survey_grid.rows[0];
  let middle_at = across*row.x + row.yz;
  var rough = grade;
  for (var i=0; i<4; i++) {
    let delta = select(vec2f(step,0),vec2f(0,step),i>=2)*select(1.0,-1.0,i%2==0);
    let p = middle_at + delta*row.x;
    let entry = height_entry(0,vec2i(floor(p)));
    if entry<0 { continue; }
    let neighbour = surveyed_height(fract(p)*256,i32(entry)%64);
    rough = max(rough,2*fract(entry)*abs(neighbour/survey_grid.metres-up)/reach);
  }
  let upland = smoothstep(0.00023,0.00036,up);
  let wild = max(upland,smoothstep(0.014,0.068,rough));
  // Keep the dated parent visible while the finer reading is in flight.
  return 1 - mix(0.58,wild,ground.weight)*(1-survey)*smoothstep(0,0.20,tone);
}

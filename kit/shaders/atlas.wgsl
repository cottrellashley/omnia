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

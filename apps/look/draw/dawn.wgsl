// One wash laid over the last, with a firm edge where a little of the colour has gathered.
fn washed(under: vec3f, wash: vec3f, from_edge: f32) -> vec3f {
  let gathered_at_edge = exp(-pow((from_edge - 0.016) / 0.011, 2.0));
  return mix(under, wash * (1 - 0.055 * gathered_at_edge), smoothstep(-0.006, 0.010, from_edge));
}

// The sheet between night and day. These are the colours of the dawn over a town, laid as four washes.
fn sheet_at(lit: f32) -> vec3f {
  var sheet = vec3f(0.040, 0.050, 0.098);
  sheet = washed(sheet, vec3f(0.130, 0.180, 0.330), lit - 0.05);
  sheet = washed(sheet, vec3f(0.420, 0.390, 0.530), lit - 0.22);
  sheet = washed(sheet, vec3f(0.870, 0.660, 0.620), lit - 0.40);
  sheet = washed(sheet, vec3f(0.990, 0.880, 0.710), lit - 0.60);
  return washed(sheet, vec3f(0.996, 0.994, 0.982), lit - 0.80);
}

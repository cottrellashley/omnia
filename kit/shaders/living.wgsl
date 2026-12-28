// Land that plants grow on. A satellite sees leaves, fields, roofs and streets through each other and through the air, and
// all of them come out greyer than they are. This gives each its own colour back: once for the land as an eye sees it from
// space, and once for ink. `seen` is how much of the light the land throws back, as the satellite saw it.

// How much of the land is leaves, told by how much more green they throw back than red and blue.
fn leaves_in(seen: vec3f) -> f32 {
  let greener = smoothstep(0.885, 1.2, seen.g / max(seen.r, 0.001));
  return greener * (1 - smoothstep(0.8, 1, seen.b / max(seen.g, 0.001)));
}

fn greyness(colour: vec3f) -> f32 {
  return dot(colour, vec3f(0.3, 0.55, 0.15));
}

// The land from space. Woods are dark, and under a veil of blue air an eye would hardly tell their green. Sand and snow are
// bright enough.
fn land_from_space(seen: vec3f) -> vec3f {
  let own = seen * mix(vec3f(1), vec3f(0.92, 1.05, 0.8), leaves_in(seen));
  let grey = greyness(own);
  let bright = smoothstep(0.07, 0.3, grey);
  return max(mix(vec3f(grey), own, mix(1.3, 1.08, bright)), vec3f(0)) * mix(1.5, 1, bright);
}

// The land in ink, before it becomes a wash. Snow and pale sand stay nearly as they are.
fn land_in_ink(seen: vec3f) -> vec3f {
  let fuller = mix(vec3f(1.31, 1.23, 1.15), vec3f(1.31, 1.18, 0.82), leaves_in(seen));
  return seen * mix(fuller, vec3f(1.1), smoothstep(0.3, 0.7, greyness(seen)));
}

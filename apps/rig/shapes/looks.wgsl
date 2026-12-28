// One of several looks for a small square of the picture. A look of the engine is about this long. Two constants are
// written after it: LOOK says which look it is, and SALT is a number that no shader had before.

struct Seen {
  @builtin(position) place: vec4f,
  // From the middle of the square, in halves of its side.
  @location(0) at: vec2f,
}

override ACROSS: f32;
override DOWN: f32;

@vertex
fn square(@builtin(vertex_index) corner: u32, @builtin(instance_index) which: u32) -> Seen {
  let at = vec2f(f32(corner & 1) * 2 - 1, f32(corner >> 1) * 2 - 1);
  let cell = vec2f(f32(which) % ACROSS, floor(f32(which) / ACROSS)) + 0.5;
  let middle = cell / vec2f(ACROSS, DOWN) * 2 - 1;
  return Seen(vec4f(middle + 0.92 * at / vec2f(ACROSS, DOWN), 0, 1), at);
}

fn scattered(cell: vec3f) -> f32 {
  let mixed = fract(cell * vec3f(0.1031, 0.103, 0.0973) + SALT);
  let turned = mixed + dot(mixed, mixed.yzx + 33.33);
  return fract((turned.x + turned.y) * turned.z);
}

fn noise(at: vec3f) -> f32 {
  let cell = floor(at);
  let within = fract(at);
  let ease = within * within * (3 - 2 * within);
  var sum = 0.0;
  for (var corner = 0u; corner < 8; corner += 1) {
    let step = vec3f(f32(corner & 1), f32((corner >> 1) & 1), f32(corner >> 2));
    let share = mix(1 - ease, ease, step);
    sum += share.x * share.y * share.z * scattered(cell + step);
  }
  return sum;
}

fn rough(at: vec3f, octaves: u32) -> f32 {
  var sum = 0.0;
  var strength = 0.5;
  var place = at;
  for (var octave = 0u; octave < octaves; octave += 1) {
    sum += strength * noise(place);
    place = place * 2.03 + vec3f(17.1, 9.2, 3.7);
    strength *= 0.5;
  }
  return sum;
}

fn stroke(at: f32, width: f32) -> f32 {
  let near = abs(fract(at) - 0.5) * 2;
  return smoothstep(1 - width, 1 - 0.4 * width, near);
}

fn lit(faces: vec3f, lamp: vec3f, paint: vec3f, gloss: f32) -> vec3f {
  let straight = max(dot(faces, lamp), 0);
  let between = normalize(lamp + vec3f(0, 0, 1));
  let shine = pow(max(dot(faces, between), 0), mix(4.0, 90.0, gloss)) * gloss;
  let edge = pow(1 - max(faces.z, 0), 4) * 0.4;
  return paint * (0.08 + 0.92 * straight) + shine + edge * vec3f(0.4, 0.55, 0.8);
}

@fragment
fn looked(seen: Seen) -> @location(0) vec4f {
  let away = length(seen.at);
  let up = vec3f(seen.at, sqrt(max(0, 1 - away * away)));
  let lamp = normalize(vec3f(-0.48, 0.6, 0.64));
  var colour = vec3f(0);
  if LOOK == 0 {
    // Rock with grain.
    let grain = rough(up * 5, 5);
    colour = lit(normalize(up + 0.35 * (vec3f(grain) - 0.5)), lamp, mix(vec3f(0.25, 0.2, 0.17), vec3f(0.7, 0.62, 0.5), grain), 0.1);
  } else if LOOK == 1 {
    // Water with a shine.
    let wave = rough(up * vec3f(9, 3, 6), 4);
    colour = lit(normalize(up + 0.12 * vec3f(wave, 1 - wave, 0)), lamp, vec3f(0.05, 0.2, 0.32), 0.9);
  } else if LOOK == 2 {
    // Bands of gas.
    let band = up.y * 6 + rough(up * vec3f(2, 7, 2), 5) * 2.4;
    colour = lit(up, lamp, mix(vec3f(0.72, 0.52, 0.36), vec3f(0.93, 0.86, 0.72), 0.5 + 0.5 * sin(band * 3)), 0);
  } else if LOOK == 3 {
    // Something that glows.
    let boil = rough(up * 7, 6);
    colour = mix(vec3f(0.9, 0.25, 0.05), vec3f(1, 0.92, 0.6), smoothstep(0.3, 0.62, boil)) * (0.6 + 0.6 * up.z);
  } else if LOOK == 4 {
    // Strokes along the shade.
    let shade = max(dot(up, lamp), 0);
    let ink = stroke((seen.at.x + seen.at.y) * 9 + 0.2 * noise(up * 8), 0.75 - 0.7 * shade);
    colour = mix(vec3f(0.93, 0.9, 0.82), vec3f(0.12, 0.11, 0.14), ink);
  } else if LOOK == 5 {
    // Land and sea.
    let height = rough(up * 2.6, 6);
    let land = smoothstep(0.47, 0.49, height);
    let paint = mix(vec3f(0.07, 0.17, 0.27), mix(vec3f(0.35, 0.42, 0.22), vec3f(0.75, 0.68, 0.5), (height - 0.48) * 5), land);
    colour = lit(up, lamp, paint, 0.5 * (1 - land)) * (1 - 0.5 * stroke(height * 14, 0.1) * land);
  } else if LOOK == 6 {
    // A thin cloud, walked through.
    var through = 1.0;
    for (var step = 0u; step < 20; step += 1) {
      let place = vec3f(seen.at * 2, f32(step) * 0.1);
      let gas = max(0, rough(place * 1.7, 4) - 0.35) * saturate(1.3 - length(vec3f(seen.at, f32(step) * 0.1 - 1)));
      colour += through * gas * mix(vec3f(0.4, 0.5, 0.9), vec3f(1, 0.6, 0.35), f32(step) / 20);
      through *= 1 - gas;
    }
  } else {
    // Many small lights.
    let cell = floor(seen.at * 12);
    let light = scattered(vec3f(cell, 1));
    let near = length(fract(seen.at * 12) - 0.5);
    colour = vec3f(0.9, 0.92, 1) * smoothstep(0.4 * light, 0, near) * step(0.55, light);
  }
  let inside = select(1.0, saturate((1 - away) * 40), LOOK < 6);
  return vec4f(colour * inside, 1);
}

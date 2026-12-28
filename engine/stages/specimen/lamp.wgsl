// The light in a sample: one lamp to the left, above and before it, and a soft light from all round in the colours of what
// fills the samples[which]. Each shader that uses this has a `picture` and `samples` of its own.

const PI = 3.141592654;
const LAMP = vec3f(1.0, 0.965, 0.90) * 3.1;

// What lies behind everything, at a point of the picture: brighter toward the lamp, and darker at the edges.
fn behind(point: vec2f) -> vec3f {
  let toward_lamp = dot(point, normalize(picture.lamp.xy)) * 0.95;
  let share = smoothstep(-0.75, 0.95, toward_lamp - 0.30 * dot(point, point));
  return mix(samples[which].dark, samples[which].light, share);
}

// The light that a surface throws to the eye. `reached` is how much of the lamp comes to it, and `open` how much of the
// light from all round.
fn thrown(wash: vec3f, rough: f32, facing: vec3f, eye: vec3f, reached: f32, open: f32) -> vec3f {
  let lamp = picture.lamp.xyz;
  // Soft matter lets light through, so its shade begins later, and glows a little in its own colour.
  let straight = dot(facing, lamp);
  let falls = saturate((straight + 0.18) / 1.18);
  let diffuse = LAMP * falls * falls * mix(0.10, 1.0, reached) / PI * 1.35;
  let all_round = mix(samples[which].dark, samples[which].light, 0.5 + 0.5 * dot(facing, normalize(lamp + vec3f(0, 0.6, -0.2)))) * 1.15 + 0.055;
  // Light that has been thrown to and fro in a narrow place takes on the colour of its walls.
  let shut = pow(vec3f(open), 1.25 - 0.75 * wash);
  var light = wash * (diffuse * mix(0.55, 1.0, open) + all_round * shut);

  // What shines: the lamp and the sky, as a surface of this roughness throws them back.
  let halfway = normalize(lamp + eye);
  let nh = saturate(dot(facing, halfway));
  let nv = max(dot(facing, eye), 0.02);
  let nl = saturate(straight);
  let a = rough * rough;
  let spread = nh * nh * (a * a - 1) + 1;
  let peak = a * a / (PI * spread * spread);
  let hides = 0.5 / mix(2 * nl * nv, nl + nv, a);
  let shines = 0.04 + 0.96 * pow(1 - saturate(dot(eye, halfway)), 5.0);
  light += LAMP * peak * hides * shines * nl * reached * 1.2;
  let edge = 0.04 + (1 - 0.6 * rough) * 0.96 * pow(1 - nv, 5.0);
  return light + from_way(reflect(-eye, facing), rough) * edge * mix(0.35, 1.0, open);
}

// The light that bare metal throws to the eye. It lets none in, so all of its colour lies in what it mirrors.
fn thrown_by_metal(wash: vec3f, rough: f32, facing: vec3f, eye: vec3f, reached: f32, open: f32) -> vec3f {
  let lamp = picture.lamp.xyz;
  let halfway = normalize(lamp + eye);
  let nh = saturate(dot(facing, halfway));
  let nv = max(dot(facing, eye), 0.02);
  let nl = saturate(dot(facing, lamp));
  let a = rough * rough;
  let spread = nh * nh * (a * a - 1) + 1;
  let peak = a * a / (PI * spread * spread);
  let hides = 0.5 / mix(2 * nl * nv, nl + nv, a);
  let shines = wash + (1 - wash) * pow(1 - saturate(dot(eye, halfway)), 5.0);
  let edge = wash + (1 - wash) * (1 - 0.6 * rough) * pow(1 - nv, 5.0);
  return LAMP * peak * hides * shines * nl * reached * 1.2 + from_way(reflect(-eye, facing), rough) * edge * mix(0.35, 1.0, open);
}

// The light that comes from one way: from the sky of the sample, and from a broad soft lamp with a warm edge.
fn from_way(way: vec3f, rough: f32) -> vec3f {
  let up = 0.5 + 0.5 * dot(way, normalize(picture.lamp.xyz + vec3f(0, 0.4, 0)));
  let sky = mix(samples[which].dark * 0.7, samples[which].light * 1.25 + 0.03, up * up);
  let toward = saturate(dot(way, picture.lamp.xyz));
  let wide = mix(0.94, 0.45, rough);
  let lamp = smoothstep(wide, mix(1.0, 1.35, rough), toward) * mix(5.5, 0.9, rough);
  // A second, dimmer lamp stands behind to the right, and draws a bright line along the far side of things.
  let back = pow(saturate(dot(way, normalize(vec3f(0.72, 0.12, -0.55)))), mix(40.0, 4.0, rough)) * mix(1.5, 0.35, rough);
  return sky + LAMP / 3.1 * lamp + samples[which].light * back * 1.6 + back * 0.12;
}

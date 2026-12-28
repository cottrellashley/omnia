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

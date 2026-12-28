// One lit ball, seen in parallel. Each pixel works out which point of the ball it sees.

struct Ball {
  // Half the width and half the height of the picture, counted in radii of the ball.
  reach: vec2f,
  // The light that comes from every side, as a share of all the light there is.
  soft: f32,
  // The way to the lamp: to the right, up, and toward the eye. Its length is 1.
  lamp: vec3f,
  dark: vec3f,
  bright: vec3f,
}

@group(0) @binding(0) var<uniform> ball: Ball;
@group(0) @binding(1) var patterns: texture_2d_array<f32>;
@group(0) @binding(2) var smooth_out: sampler;

const TURN = 6.283185307179586;

struct Seen {
  @builtin(position) place: vec4f,
  // From the middle of the ball, in radii: to the right, and up.
  @location(0) at: vec2f,
}

@vertex
fn square(@builtin(vertex_index) corner: u32) -> Seen {
  // A little larger than the ball, so that its soft edge has room.
  let at = 1.1 * vec2f(f32(corner & 1) * 2 - 1, f32(corner >> 1) * 2 - 1);
  return Seen(vec4f(at / ball.reach, 0, 1), at);
}

@fragment
fn lit(seen: Seen) -> @location(0) vec4f {
  let away = length(seen.at);
  let cover = saturate(0.5 + (1 - away) / fwidth(away));
  let up = vec3f(seen.at, sqrt(max(0, 1 - away * away)));
  let round_and_down = vec2f(atan2(up.x, up.z) / TURN + 0.5, 0.5 - asin(clamp(up.y, -1, 1)) / (TURN / 2));
  let paint = textureSampleLevel(patterns, smooth_out, round_and_down, 0, 0).r;
  let light = ball.soft + (1 - ball.soft) * max(dot(up, ball.lamp), 0);
  return vec4f(mix(ball.dark, ball.bright, paint) * light, 1) * cover;
}

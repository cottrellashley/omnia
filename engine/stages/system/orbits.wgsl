// Draws the orbits that things go round on, circles and ellipses. An orbit is the trail of its thing: bright where that is, and
// fainter the longer ago it was there.

struct Orbit {
  // Where the thing is, counted from the middle of the picture. The orbit is counted from there.
  at: vec3f,
  // How strong the ring round the thing is drawn. The line stays out of it.
  ring: f32,
  // From the middle of the orbit to the thing, and beside that the way that it goes there.
  out: vec3f,
  // How wide the line is, in widths of the picture.
  wide: f32,
  along: vec3f,
  // How much is left of the line where the thing was one whole turn ago.
  faded: f32,
  // The light of the line, and how much it hides of what lies behind it.
  light: vec4f,
  // The orbit is drawn with so many straight pieces.
  pieces: f32,
}

@group(0) @binding(3) var<storage, read> orbits: array<Orbit>;

// How far the ring of a mark lies from its middle, in widths of the picture.
override SIGN: f32;
// Close beside the eye the line ends: where that is nearer than so many of the ways from the eye to the middle.
override LINE_ENDS: f32;

const WHOLE_TURN = 6.2831855;

struct OnLine {
  @builtin(position) position: vec4f,
  // How far aside of the middle of the line, in pixels.
  @location(0) @interpolate(linear) aside: f32,
  // How long ago the thing was here, as a share of its whole turn.
  @location(1) ago: f32,
  @location(2) @interpolate(flat) orbit: u32,
  // How many times as far from the eye as the middle of the picture.
  @location(3) away: f32,
}

@vertex
fn line(@builtin(vertex_index) corner: u32, @builtin(instance_index) which: u32) -> OnLine {
  let orbit = orbits[which];
  let ago = f32(corner >> 1) / orbit.pieces;
  let turn = -WHOLE_TURN * ago;
  // Both parts are small near the thing, so the line meets it exactly however large the orbit is.
  let half = sin(turn / 2);
  let point = orbit.at - 2 * half * half * orbit.out + sin(turn) * orbit.along;
  let goes = cos(turn) * orbit.along - sin(turn) * orbit.out;
  // Which way the line goes in the picture, and so which way is aside of it.
  let seen = goes.xy * (1 - eye.perspective * point.z) + eye.perspective * goes.z * point.xy;
  let long = length(seen);
  let aside = select(vec2f(0, 1), vec2f(-seen.y, seen.x) / long, long > 1e-9 * length(orbit.out));
  let side = select(-1.0, 1.0, (corner & 1) == 1);
  let pixel = pixel_at(0, eye);
  // One pixel more on both sides, in which the line ends softly.
  let reach = side * (max(orbit.wide / pixel, 1) / 2 + 1);
  var position = in_picture(point, eye);
  position += vec4f(reach * pixel * aside / eye.reach * position.w, 0, 0);
  return OnLine(position, reach, ago, which, position.w);
}

@fragment
fn draw(seen: OnLine) -> @location(0) vec4f {
  let orbit = orbits[seen.orbit];
  let wide = orbit.wide / pixel_at(0, eye);
  // A line that is thinner than a pixel is drawn as wide as one, and so much fainter.
  let cover = saturate(max(wide, 1) / 2 + 0.5 - abs(seen.aside)) * min(wide, 1);
  let trail = mix(orbit.faded, 1, pow(1 - seen.ago, 1.5));
  let middle = orbit.at.xy / (1 - eye.perspective * orbit.at.z);
  let far = distance(place_of(seen.position.xy, eye), middle);
  let is_out = 1 - orbit.ring * (1 - smoothstep(0.8 * SIGN, 1.1 * SIGN, far));
  let ends = smoothstep(LINE_ENDS, 2 * LINE_ENDS, seen.away);
  return orbit.light * cover * trail * is_out * ends * left_of(seen.position);
}

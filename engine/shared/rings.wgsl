// Lays the rings of a ball over the picture. Each is a sheet of rubble that stops a part of the light and throws a part of
// it back, by the law of light in a thin and even layer whose pieces shade each other once.

@group(0) @binding(4) var things: texture_2d<u32>;
@group(0) @binding(5) var rest: texture_2d<u32>;
@group(0) @binding(6) var depths: texture_depth_2d;

struct OnSheet {
  @builtin(position) position: vec4f,
  // The place in the plane of the rings, in radii of the ball.
  @location(0) on: vec2f,
  @location(1) @interpolate(flat) which: u32,
  // How many times as far from the eye as the middle of the picture.
  @location(2) away: f32,
}

@vertex
fn over_all(@builtin(vertex_index) corner: u32, @builtin(instance_index) which: u32) -> OnSheet {
  let sheet = sheets[which];
  let on = (vec2f(vec2u(corner, corner >> 1) & vec2u(1)) * 2 - 1) * sheet.reach * 1.01;
  let position = in_picture(place_on(sheet, on) + sheet.middle, eye);
  return OnSheet(position, on, which, position.w);
}

// A place in the plane, counted from the middle of the ball, in widths of the picture.
fn place_on(sheet: Sheet, on: vec2f) -> vec3f {
  return sheet.radius * (on.x * sheet.right + on.y * sheet.ahead);
}

@fragment
fn draw(at: OnSheet) -> @location(0) vec4f {
  let sheet = sheets[at.which];
  let out = length(at.on);
  let wide = max(length(vec2f(dpdx(out), dpdy(out))), 0.0000001);
  let shows = sheet.strength * left_here(at.position) * smoothstep(NEAREST, 3 * NEAREST, at.away);
  if shows <= 0 || out > sheet.reach + wide { return vec4f(0); }
  let point = place_on(sheet, at.on);
  let toward = -normalize(way_at(place_of(at.position.xy, eye), eye));
  let sees = dot(toward, sheet.up);
  var sum = vec4f(0);
  for (var next = 0u; next < sheet.rings.y; next += 1) {
    let ring = rings[sheet.rings.x + next];
    let share = share_in(ring, out, wide);
    if share <= 0 { continue; }
    let thick = thick_at(ring, out, wide);
    // Seen aslant, more of it lies on the way.
    let lets = exp(-thick / max(abs(sees), 0.001));
    sum += share * vec4f(light_of(sheet, ring, thick, point, toward, sees), 1 - lets);
  }
  return shows * vec4f(sum.rgb, min(sum.a, 1));
}

// Close beside the eye the sheet ends: where that is nearer than so many of the ways from the eye to the middle.
const NEAREST = 0.04;

// How much of a pixel is left for what lies as deep as this. A surface before it hides it, as far as that covers the pixel.
fn left_here(position: vec4f) -> f32 {
  let pixel = vec2u(position.xy);
  if textureLoad(depths, pixel, 0) <= position.z { return 1; }
  let thing = textureLoad(things, pixel, 0).r;
  return 1 - unpacked(thing, textureLoad(rest, pixel, 0)).cover;
}

// The light that a ring sends to the eye from a place.
fn light_of(sheet: Sheet, ring: Ring, thick: f32, point: vec3f, toward: vec3f, sees: f32) -> vec3f {
  // Close together, the pieces are brighter.
  let colour = mix(ring.thin, ring.close, smoothstep(-3.0, 2.2, log(max(thick, 0.0001))));
  var sum = vec3f(0);
  for (var next = 0u; next < sheet.lamps.y; next += 1) {
    let lamp = lamps[sheet.lamps.x + next];
    let way = normalize(lamp.way - point);
    let rise = dot(way, sheet.up);
    let lit = max(abs(rise), 0.0005);
    let eyed = max(abs(sees), 0.0005);
    // From the side that the lamp stands on, the light comes back. From the other side, what is left of it comes through.
    let comes = select(
      come_through(thick, lit, eyed),
      lit / (lit + eyed) * (1 - exp(-thick / lit - thick / eyed)),
      rise * sees >= 0,
    );
    let sent = thrown(dot(way, toward), ring.dust) / 4 * comes * left_past_ball(sheet, point, lamp, toward);
    // The lit side of the ball shines on its rings as well.
    let day = 0.5 + 0.5 * dot(normalize(point), normalize(lamp.way));
    let shine = SHINE * day * day * (1 - exp(-thick / eyed)) / max(dot(point, point) / (sheet.radius * sheet.radius), 1);
    sum += lamp.gives * colour * (sent + shine);
  }
  return sum;
}

// How much of the light of a lamp the ball throws on its rings where they are nearest to it. It is a guess.
const SHINE = 0.06;

// What is thrown on by pieces that stand behind others, for an eye on the far side of the sheet.
fn come_through(thick: f32, lit: f32, eyed: f32) -> f32 {
  let apart = lit - eyed;
  if abs(apart) < 0.001 * lit { return thick / lit * exp(-thick / lit); }
  return lit / apart * (exp(-thick / lit) - exp(-thick / eyed));
}

// How much a piece throws the way of the eye, against what it would throw if it did so evenly to all sides. Rubble throws
// most of it back to where it came from (the law and its two numbers: Dones, Cuzzi and Showalter 1993, for the rings of a
// planet of gas). Fine dust throws it onward.
fn thrown(cosine: f32, dust: f32) -> f32 {
  let turned = 3.1415927 - acos(clamp(cosine, -1, 1));
  let back = 0.153 * pow(turned, 3.301);
  let onward = 0.4375 / pow(max(1.5625 + 1.5 * cosine, 0.01), 1.5);
  return mix(back, onward, dust);
}

// How much of a lamp is to be seen past the ball from a place on its rings.
fn left_past_ball(sheet: Sheet, point: vec3f, lamp: RingLamp, toward: vec3f) -> f32 {
  // In the room where the ball is round.
  let from_middle = unpressed(point, sheet.pressed);
  let to_lamp = unpressed(lamp.way - point, sheet.pressed);
  let far = length(to_lamp);
  let way = to_lamp / far;
  let onward = -dot(from_middle, way);
  if onward <= 0 { return 1; }
  // How close the way to the lamp comes to the middle of the ball, and how wide the lamp looks from there.
  let nearest = from_middle + onward * way;
  let aside = length(nearest);
  let pixel = pixel_at(sheet.middle.z + point.z, eye) * stretch(nearest / max(aside, 1e-30), sheet.up, toward);
  let soft = max(onward * lamp.radius / far, 0.6 * pixel);
  return smoothstep(-soft, soft, aside - sheet.radius);
}

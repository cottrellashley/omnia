// The picture that every stage fills. A stage says of each pixel what is there, and nothing of how it looks in the end.
// Light, air, tone and ink are worked out from this picture, once, and the same for every stage.

struct Surface {
  // Which thing it is, by its number in the plan. 0 is nothing at all. What stands on the ground of a thing has the number
  // of that thing, together with ON_GROUND. The ground that is raised there has LAND besides.
  thing: u32,
  // Two shares from 0 to 1. The first says how much it sees of the sky and of the lamp, as `sky_and_lamp` tells it. Of what
  // stands on the ground, the second says where the nearest edge of its face runs, as `told_edge` does. Of a ball, and of the
  // ground itself, it says how strong the ink is that lies there. The ground sees all of the sky, so its first share says how
  // its hills face, as `told_hill` does. Open water that covers it has no ink, and there the second share says how much of the
  // waves in its own look shows through the strokes of the wind.
  spot: vec2f,
  // Which way it faces: to the right, up, and toward the eye. Its length is 1.
  faces: vec3f,
  // How much of the light it throws back, for red, green and blue.
  colour: vec3f,
  // How smooth it is: 0 is chalk, and 1 a mirror.
  gloss: f32,
  // The light that it gives by itself.
  gives: vec3f,
  // How much of the pixel it covers. Only the pixels on its outer edge have less than 1.
  cover: f32,
}

const ON_GROUND = 0x10000u;
// The ground itself has this as well, where it is raised by its heights. So it is lit as the ball is that it lies on. What
// shines there is water, and on all else it is glass.
const LAND = 0x20000u;
// It is made of many small parts, such as the leaves of a tree. No two of its pixels lie on one plane, so the ink goes by
// how deep they lie alone.
const ROUGH = 0x40000u;
// The ground has this where it looks like its ball: along its rim, where it goes over into it, and wherever its cover has yet
// to come in. So no line of ink runs between the two.
const GOES_OVER = 0x80000u;
// It is thinner than the pen, such as the twigs of a bare tree. So it is a line by itself, and no ink runs round it.
const THIN_AS_INK = 0x100000u;

// The thing that something is, or that it stands on, by its number in the plan.
fn thing_under(surface: Surface) -> u32 {
  return surface.thing & (ON_GROUND - 1);
}

// Whether something stands on the ground, and is no part of it.
fn is_standing(surface: Surface) -> bool {
  return surface.thing >= ON_GROUND && (surface.thing & LAND) == 0;
}

// How much of the sky something sees, and how much of the lamp its own shapes leave to it, as one share that 16 bits hold.
// Each of the two goes from 0 to 1, and two times 1 give 1.
fn sky_and_lamp(sky: f32, lamp: f32) -> f32 {
  let steps = round(saturate(vec2f(sky, lamp)) * 255);
  return (steps.x * 256 + steps.y) / 65535;
}

// The first of them. The ground sees all of the sky, as long as nobody has worked it out.
fn sky_seen(surface: Surface) -> f32 {
  if (surface.thing & LAND) != 0 { return 1; }
  return select(1, f32(told_of_light(surface) >> 8) / 255, surface.thing >= ON_GROUND);
}

fn lamp_left(surface: Surface) -> f32 {
  if (surface.thing & LAND) != 0 { return 1; }
  return select(1, f32(told_of_light(surface) & 0xff) / 255, surface.thing >= ON_GROUND);
}

fn told_of_light(surface: Surface) -> u32 {
  return u32(round(surface.spot.x * 65535));
}

// Which way a hill faces, in 16 bits. What covers the ground may be drawn with dunes and cracks that its heights do not
// have. Those have light and shade of their own, and throw no shadow. So the shadows go by the hill alone.
fn told_hill(faces: vec3f) -> f32 {
  let steps = round(saturate(on_square(faces) * 0.5 + 0.5) * 255);
  return (steps.x * 256 + steps.y) / 65535;
}

// Which way the ground faces under all that is drawn on it. Where nothing is, the finer number says so.
fn hill_under(surface: Surface) -> vec3f {
  let told = told_of_light(surface);
  let hill = from_square(vec2f(vec2u(told >> 8, told & 0xff)) / 255 * 2 - 1);
  return select(hill, surface.faces, dot(hill, surface.faces) > 0.9999);
}

// Water is told by how smooth it is. All else on the ground is duller than 0.3, and open water is smoother than 0.8. So on
// the edge of water the share of a pixel that it covers can be told as well.
fn wet_in(gloss: f32) -> f32 {
  return saturate((gloss - 0.3) / 0.4);
}

// In ink and colour water is told a little duller beside a shore. This says how near that is, from 0 to 1.
fn gloss_near_shore(near: f32) -> f32 {
  return 0.8 - 0.1 * near;
}

fn near_shore_in(gloss: f32) -> f32 {
  return saturate((0.8 - gloss) / 0.1);
}

// How much deeper the picture holds a ball than it lies, where some of its ground lies so far under it. So the ball never
// hides that ground, which is drawn by itself. The eye looks down on the ball with so much of its way, from 0 to 1.
fn sunk(under: f32, down: f32) -> f32 {
  return under / max(down, 0.05);
}

// The same in 20 bytes. A pass of WebGPU is sure to have room for 32.
struct Filled {
  @location(0) thing: u32,
  @location(1) rest: vec4u,
}

fn packed(surface: Surface) -> Filled {
  let faces = vec2u(round(saturate(on_square(surface.faces) * 0.5 + 0.5) * 4095));
  return Filled(
    surface.thing,
    vec4u(
      in_halves(surface.spot),
      faces.x | (faces.y << 12) | (u32(round(saturate(surface.cover) * 255)) << 24),
      // Dark colours need finer steps than bright ones, so the root is kept.
      in_quarters(vec4f(sqrt(saturate(surface.colour)), surface.gloss)),
      with_one_power(surface.gives),
    ),
  );
}

fn unpacked(thing: u32, rest: vec4u) -> Surface {
  let faces = vec2f(vec2u(rest.y, rest.y >> 12) & vec2u(4095)) / 4095 * 2 - 1;
  let skin = unpack4x8unorm(rest.z);
  return Surface(
    thing,
    unpack2x16unorm(rest.x),
    from_square(faces),
    skin.rgb * skin.rgb,
    skin.a,
    from_one_power(rest.w),
    f32(rest.y >> 24) / 255,
  );
}

// Shares from 0 to 1, side by side in one whole number. WGSL has functions of its own for this. But where a pass writes
// what they give into a picture of whole numbers, Apple's chips lose it, and say nothing.
fn in_halves(shares: vec2f) -> u32 {
  let steps = vec2u(round(saturate(shares) * 65535));
  return steps.x | (steps.y << 16);
}

fn in_quarters(shares: vec4f) -> u32 {
  let steps = vec4u(round(saturate(shares) * 255));
  return steps.x | (steps.y << 8) | (steps.z << 16) | (steps.w << 24);
}

// A direction as a place on a square: the eight faces of a double pyramid, folded open.
fn on_square(way: vec3f) -> vec2f {
  let flat = way.xy / (abs(way.x) + abs(way.y) + abs(way.z));
  let folded = (1 - abs(flat.yx)) * select(vec2f(-1), vec2f(1), flat >= vec2f(0));
  return select(folded, flat, way.z >= 0);
}

fn from_square(place: vec2f) -> vec3f {
  let high = 1 - abs(place.x) - abs(place.y);
  let under = saturate(-high);
  return normalize(vec3f(place - under * select(vec2f(-1), vec2f(1), place >= vec2f(0)), high));
}

// Three amounts of light with one power of 2 between them: 9 bits each, and 5 for the power.
fn with_one_power(light: vec3f) -> u32 {
  let clear = clamp(light, vec3f(0), vec3f(65408));
  let most = max(max(clear.r, clear.g), max(clear.b, 0.0000153));
  let power = clamp(ceil(log2(most / 511 * 512)), -15, 16);
  let steps = vec3u(round(min(clear * exp2(9 - power), vec3f(511))));
  return steps.r | (steps.g << 9) | (steps.b << 18) | (u32(power + 15) << 27);
}

fn from_one_power(given: u32) -> vec3f {
  let steps = vec3u(given, given >> 9, given >> 18) & vec3u(511);
  return vec3f(steps) * exp2(f32(given >> 27) - 24);
}

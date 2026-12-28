// The last step of every picture: from light to what a screen shows, with ink and the marks. The picture of light may
// have fewer pixels than the screen. Ink and marks are drawn at the size of the screen.

struct Finish {
  // How many pixels of the picture of light are drawn, and how many the screen has.
  pixels: vec2f,
  screen: vec2f,
  // How strong the outline round each thing is inked, and how wide it is, in pixels of the screen.
  ink: f32,
  line: f32,
  // How much light reaches the eye, against what the picture holds.
  bright: f32,
  // How far the picture has gone to ink and colour. What is drawn so stands in the picture of light as the screen is to
  // show it, so what a film makes of light goes away with it.
  drawn: f32,
  // How far the upper and the lower edge of the picture are out of focus, in pixels of the picture of light.
  focus: f32,
}

@group(0) @binding(0) var<uniform> finish: Finish;
@group(0) @binding(1) var light: texture_2d<f32>;
@group(0) @binding(2) var things: texture_2d<u32>;
@group(0) @binding(3) var smooth_out: sampler;
@group(0) @binding(4) var<uniform> theme: Theme;

@vertex
fn whole(@builtin(vertex_index) corner: u32) -> @builtin(position) vec4f {
  return vec4f(vec2f(vec2u(corner << 1, corner) & vec2u(2)) * 2 - 1, 0, 1);
}

@fragment
fn show(@builtin(position) pixel: vec4f) -> @location(0) vec4f {
  let at = pixel.xy / finish.screen * finish.pixels;
  // Where the edge of a face runs through a pixel, the picture is read a little aside from it. So both sides show there.
  let cut = textureLoad(light, vec2u(clamp(at, vec2f(0), finish.pixels - 1)), 0).a;
  // There may be room for more pixels than are drawn. What lies beyond those is left from another picture.
  let inside = clamp(at + aside_in(cut), vec2f(0.5), finish.pixels - 0.5) / vec2f(textureDimensions(light));
  var sum = textureSampleLevel(light, smooth_out, inside, 0).rgb;
  let blurred = finish.focus * smoothstep(0.1, 0.5, abs(at.y / finish.pixels.y - 0.5));
  if blurred > 0.5 { sum = out_of_focus(at, blurred); }
  let filmed = space_of(softened(deepened(sum * finish.bright)), theme);
  sum = mix(filmed, sum, finish.drawn);
  // A theme that paints space draws a line round each body there, in its own ink. Near the ground the pass of ink does that.
  let line = max(finish.ink, theme.space.a * theme.ink.a * (1 - finish.drawn));
  if line > 0 { sum = mix(sum, theme.ink.rgb, line * edge_at(at)); }
  let grain = (fine_grain(pixel.xy) - 0.5) / 255;
  return vec4f(as_light(on_screen(clamp(sum, vec3f(0), vec3f(1))) + grain), 1);
}

// The light round a place, evenly from a disc. A small model that is photographed from close by is sharp in the middle alone.
fn out_of_focus(at: vec2f, blurred: f32) -> vec3f {
  let whole = vec2f(textureDimensions(light));
  var sum = vec3f(0);
  for (var next = 0u; next < TAPS; next += 1) {
    let turn = f32(next) * 2.3999632;
    let far = blurred * sqrt((f32(next) + 0.5) / f32(TAPS));
    let place = clamp(at + far * vec2f(cos(turn), sin(turn)), vec2f(0.5), finish.pixels - 0.5);
    sum += textureSampleLevel(light, smooth_out, place / whole, 0).rgb;
  }
  return sum / f32(TAPS);
}
const TAPS = 20u;

// How much of a pixel the outline between two things covers.
fn edge_at(at: vec2f) -> f32 {
  let half = 0.5 * finish.line * finish.pixels / finish.screen;
  let here = thing_at(at);
  var differ = 0.0;
  for (var next = 0u; next < 8; next += 1) {
    let turn = f32(next) * 0.7853982;
    differ += select(0.0, 0.125, thing_at(at + half * vec2f(cos(turn), sin(turn))) != here);
  }
  return saturate(2 * differ);
}

fn thing_at(at: vec2f) -> u32 {
  return textureLoad(things, vec2u(clamp(at, vec2f(0), finish.pixels - 1)), 0).r;
}

// What is dark is shown a little darker than it is, as a film does. Colours grow deeper by that, and what is bright stays.
fn deepened(light: vec3f) -> vec3f {
  return light * (light + 0.006) / (light + 0.02);
}

// Bright light comes near to white and never reaches it, and what is not so bright stays as it is. The colour of the
// brightest places goes toward white, as the eye has it.
fn softened(light: vec3f) -> vec3f {
  let most = max(max(light.r, light.g), light.b);
  if most <= SOFT { return light; }
  let shown = SOFT + (1 - SOFT) * (1 - exp((SOFT - most) / (1 - SOFT)));
  return mix(light * (shown / most), vec3f(shown), 0.35 * (1 - exp((SOFT - most) * 0.5)));
}
const SOFT = 0.62;

// From an amount of light to the number that a screen takes for it, as the standard sRGB has it.
fn on_screen(light: vec3f) -> vec3f {
  return select(1.055 * pow(light, vec3f(1 / 2.4)) - 0.055, 12.92 * light, light <= vec3f(0.0031308));
}

// The way back. The chip turns light into those numbers by itself, and only the grain has to be added to them.
fn as_light(shown: vec3f) -> vec3f {
  return select(pow((shown + 0.055) / 1.055, vec3f(2.4)), shown / 12.92, shown <= vec3f(0.04045));
}

// A fine and even pattern, always the same. It hides the steps between neighbouring colours.
fn fine_grain(pixel: vec2f) -> f32 {
  return fract(52.9829189 * fract(dot(pixel, vec2f(0.06711056, 0.00583715))));
}

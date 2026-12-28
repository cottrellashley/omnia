// Lays the glow and the halos over the picture. Both were worked with fewer pixels and are smooth, so they are read between
// their pixels.

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var glow: texture_2d<f32>;
@group(0) @binding(2) var halos: texture_2d<f32>;
@group(0) @binding(3) var depths: texture_depth_2d;
@group(0) @binding(4) var between: sampler;

@vertex
fn everywhere(@builtin(vertex_index) corner: u32) -> @builtin(position) vec4f {
  return vec4f(vec2f(vec2u(corner << 1, corner) & vec2u(2)) * 2 - 1, 0, 1);
}

@fragment
fn laid(@builtin(position) pixel: vec4f) -> @location(0) vec4f {
  let glow = glow_at(pixel.xy);
  let halo = textureSampleLevel(halos, between, within(pixel.xy / 4, eye.pixels / 4) / vec2f(textureDimensions(halos)), 0);
  return vec4f(stretched(glow.rgb + halo.rgb), glow.a);
}

// Of the four pixels of the glow round a pixel of the picture, those count that lie before a surface as it does, or before
// none as it does. So the glow behind a globe never spills over its edge.
fn glow_at(at: vec2f) -> vec4f {
  let has_surface = textureLoad(depths, vec2u(at), 0) > 0;
  let place = at / 2 - 0.5;
  let first = floor(place);
  let share = place - first;
  var sum = vec4f();
  var counted = 0.0;
  for (var one = 0u; one < 4; one += 1) {
    let step = vec2f(f32(one & 1), f32(one >> 1));
    let spot = vec2u(clamp(first + step, vec2f(0), max(floor(eye.pixels / 2), vec2f(1)) - 1));
    if ((nothing_behind(spot, depths, eye) > 0) != has_surface) { continue; }
    let weights = mix(1 - share, share, step);
    let counts = weights.x * weights.y + 1e-4;
    sum += counts * textureLoad(glow, spot, 0);
    counted += counts;
  }
  // Before the edge of a surface there is nothing to be seen.
  if (counted == 0) { return vec4f(0, 0, 0, 1); }
  return sum / counted;
}

// There may be room for more pixels than are drawn. What lies beyond those is left from another picture.
fn within(at: vec2f, drawn: vec2f) -> vec2f {
  return clamp(at, vec2f(0.5), drawn - 0.5);
}

// Lifts what is faint and holds back what is bright, and keeps the colours of both. Pictures of galaxies are shown so,
// because the middle of one is a thousand times as bright as its arms (R. Lupton and others, "Preparing Red-Green-Blue
// Images from CCD Data", 2004). The faintest veil is held back too, so that the dark between the stars stays dark.
fn stretched(light: vec3f) -> vec3f {
  let bright = max(dot(light, vec3f(0.2126, 0.7152, 0.0722)), 1e-7);
  let shown = asinh(STRETCH * bright * bright / (bright + VEIL)) / SOFTENED;
  // The brightest goes toward white, as it does on film.
  let colour = mix(light / bright, vec3f(1), 0.6 * smoothstep(0.6, 2.2, shown));
  return BRIGHTEST * (1 - exp(-colour * shown));
}

const STRETCH = 8.0;
const SOFTENED = 2.6;
const VEIL = 0.05;
// The brightest glow is as bright as white ground that a lamp shines on from low in its sky.
const BRIGHTEST = 0.6;

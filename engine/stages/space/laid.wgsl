// Lays the glow over the picture. It was worked at a lower size, and is smooth, so it is read between its pixels.

@group(0) @binding(0) var glow: texture_2d<f32>;
@group(0) @binding(1) var between: sampler;
@group(0) @binding(2) var halos: texture_2d<f32>;

struct Everywhere {
  @builtin(position) place: vec4f,
  @location(0) at: vec2f,
}

@vertex
fn everywhere(@builtin(vertex_index) corner: u32) -> Everywhere {
  let at = vec2f(f32(corner & 1) * 2, f32(corner >> 1) * 2);
  return Everywhere(vec4f(at.x * 2 - 1, 1 - at.y * 2, 0, 1), at);
}

@fragment
fn laid(seen: Everywhere) -> @location(0) vec4f {
  let glow = textureSampleLevel(glow, between, seen.at, 0);
  let halo = textureSampleLevel(halos, between, seen.at, 0);
  return vec4f(stretched(glow.rgb + halo.rgb), glow.a);
}

// Lifts what is faint and holds back what is bright, and keeps the colours of both. Pictures of galaxies are shown so,
// because the middle of one is a thousand times as bright as its arms (R. Lupton and others, "Preparing Red-Green-Blue
// Images from CCD Data", 2004). The faintest veil is held back too, so that the dark between the stars stays dark.
fn stretched(light: vec3f) -> vec3f {
  let bright = max(dot(light, vec3f(0.2126, 0.7152, 0.0722)), 1e-7);
  let shown = asinh(STRETCH * bright * bright / (bright + VEIL)) / SOFTENED;
  // The brightest goes toward white, as it does on film.
  let colour = mix(light / bright, vec3f(1), 0.6 * smoothstep(0.6, 2.2, shown));
  return 1 - exp(-colour * shown);
}

const STRETCH = 8.0;
const SOFTENED = 2.6;
const VEIL = 0.05;

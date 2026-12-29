// A point of light: a member of a swarm, or a body that is too far off to show a disc.

struct Point {
  // From the middle of the picture to its edges it goes from -1 to 1.
  at: vec2f,
  // How deep the picture holds it.
  depth: f32,
  // Its colour and its light. It is 0 for whatever is not seen.
  light: u32,
  // Its radius, as a share of the short side of the picture. It is 0 where it has none.
  radius: f32,
  // Which way a galaxy leans, and how round that makes it look.
  lean: u32,
  // How a galaxy is wound, how much of it lies in arms, and whether it is seen from above. It is `SOFT` for a soft glow.
  own: u32,
}
const SOFT = 1u;

struct Lens {
  // How far the core of a point reaches, in pixels.
  core: f32,
  // The light of the glare in the middle of a point, as a share of that of its core.
  glare: f32,
  // How many eighths of cells are laid out.
  eighths: u32,
  // How many times narrower a core is drawn than its light would have it.
  finer: f32,
}

// Three amounts of light in 32 bits: nine for red and for green, eight for blue, and six for how large all of them are.
fn light_packed(light: vec3f) -> u32 {
  let most = clamp(max(light.r, max(light.g, light.b)), 1e-7, MOST_LIGHT);
  let size = max(i32(ceil(log2(most))), -20);
  let parts = vec3u(clamp(light * exp2(-f32(size)) * vec3f(512, 512, 256), vec3f(0), vec3f(511, 511, 255)));
  return parts.r | (parts.g << 9) | (parts.b << 18) | (u32(size + 20) << 26);
}
const MOST_LIGHT = 8796093022208.0;

fn light_unpacked(bits: u32) -> vec3f {
  let parts = vec3f(vec3u(bits, bits >> 9, bits >> 18) & vec3u(511, 511, 255));
  return parts / vec3f(512, 512, 256) * exp2(f32(bits >> 26) - 20);
}

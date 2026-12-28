// The last pass, at the size of the screen. For each pixel it reads nine of what was drawn, one of its colour and one of
// the gas, and inks where the nine differ.

@group(0) @binding(0) var colours: texture_2d<f32>;
@group(0) @binding(1) var identities: texture_2d<u32>;
@group(0) @binding(2) var gas: texture_2d<f32>;
@group(0) @binding(3) var between_pixels: sampler;

struct Seen {
  @builtin(position) place: vec4f,
  // From the upper left of the picture, as shares of its width and its height.
  @location(0) at: vec2f,
}

@vertex
fn everywhere(@builtin(vertex_index) corner: u32) -> Seen {
  let at = vec2f(f32(corner & 1) * 2, f32(corner >> 1) * 2);
  return Seen(vec4f(at.x * 2 - 1, 1 - at.y * 2, 0, 1), at);
}

@fragment
fn inked(seen: Seen) -> @location(0) vec4f {
  let size = vec2i(textureDimensions(identities));
  let here = clamp(vec2i(seen.at * vec2f(size)), vec2i(1), size - 2);
  let own = textureLoad(identities, here, 0).r;
  var others = 0u;
  for (var place = 0; place < 9; place += 1) {
    // The one in the middle is its own, and was read already.
    if place == 4 { continue; }
    let near = textureLoad(identities, here + vec2i(place % 3 - 1, place / 3 - 1), 0).r;
    others += select(0u, 1u, near != own);
  }
  let ink = saturate(f32(others) / 4);
  let colour = textureSampleLevel(colours, between_pixels, seen.at, 0).rgb * (1 - 0.8 * ink);
  let over = textureSampleLevel(gas, between_pixels, seen.at, 0);
  let light = colour * (1 - over.a) + over.rgb;
  return vec4f(pow(light, vec3f(1 / 2.2)), 1);
}

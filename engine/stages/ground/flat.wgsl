// SCRATCH: a flat ground that shows the picture of the cover, until the land is there.
struct Flat { up: vec3f, ball: u32 }
@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var<uniform> flat_ground: Flat;
@group(0) @binding(2) var cover_colours: texture_2d<f32>;
@group(0) @binding(3) var cover_rest: texture_2d<f32>;
@group(0) @binding(4) var cover_between: sampler;
struct Seen { @builtin(position) pixel: vec4f, @location(0) place: vec2f }
@vertex fn whole(@builtin(vertex_index) corner: u32) -> Seen {
  let at = vec2f(vec2u(corner << 1, corner) & vec2u(2)) * 2 - 1;
  return Seen(vec4f(at, 0, 1), at * eye.reach);
}
struct Out { @location(0) thing: u32, @location(1) rest: vec4u, @builtin(frag_depth) depth: f32 }
@fragment fn fill(seen: Seen) -> Out {
  let up = flat_ground.up;
  let point = vec3f(seen.place, -dot(seen.place, up.xy) / up.z);
  let covered = cover_at(point, eye);
  if covered.much < 0.02 { discard; }
  let filled = packed(Surface(flat_ground.ball | ON_GROUND, vec2f(1, 0), up, covered.colour, covered.gloss, vec3f(0), covered.much));
  return Out(filled.thing, filled.rest, depth_of(point.z + 0.0002, eye));
}

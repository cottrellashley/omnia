// What everything thin needs to know of the picture that it is laid over. Thin things are drawn at the size of the
// screen, and the picture may hold fewer pixels than that.

@group(0) @binding(0) var<uniform> eye: Eye;
// How the picture below sees, and how deep each pixel of it lies.
@group(0) @binding(1) var<uniform> below: Eye;
@group(0) @binding(2) var depths: texture_depth_2d;

// How much shows of something thin at a place of the screen: nothing where a surface stands before it.
fn left_of(position: vec4f) -> f32 {
  let pixel = min(position.xy / eye.pixels * below.pixels, below.pixels - 1);
  return select(1.0, 0.0, textureLoad(depths, vec2u(pixel), 0) > position.z);
}

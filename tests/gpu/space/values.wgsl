// Reads a texture or a buffer that a shader is given, so that a test gets every number of it.

@group(0) @binding(0) var picture: texture_2d<f32>;
@group(0) @binding(0) var cube: texture_3d<f32>;
@group(0) @binding(0) var<storage, read> buffer: array<vec4u>;
@group(0) @binding(1) var<storage, read_write> values: array<vec4f>;
@group(0) @binding(1) var<storage, read_write> words: array<vec4u>;

override LEVEL: u32 = 0;

@compute @workgroup_size(4, 4)
fn of_picture(@builtin(global_invocation_id) at: vec3u) {
  let size = textureDimensions(picture);
  if (all(at.xy < size)) { values[at.x + size.x * at.y] = textureLoad(picture, at.xy, 0); }
}

@compute @workgroup_size(4, 4, 4)
fn of_cube(@builtin(global_invocation_id) at: vec3u) {
  let size = textureDimensions(cube, LEVEL);
  values[at.x + size.x * (at.y + size.y * at.z)] = textureLoad(cube, at, LEVEL);
}

@compute @workgroup_size(64)
fn of_buffer(@builtin(global_invocation_id) at: vec3u) {
  if (at.x < arrayLength(&words)) { words[at.x] = buffer[at.x]; }
}

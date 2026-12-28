// Halves a cube of billows, for where they are seen from far away.

@group(0) @binding(0) var larger: texture_3d<f32>;
@group(0) @binding(1) var smaller: texture_storage_3d<rgba8unorm, write>;

@compute @workgroup_size(4, 4, 4)
fn halve(@builtin(global_invocation_id) at: vec3u) {
  var sum = vec4f();
  for (var one = 0u; one < 8; one += 1) {
    sum += textureLoad(larger, 2 * at + vec3u(one & 1, (one >> 1) & 1, one >> 2), 0);
  }
  textureStore(smaller, at, sum / 8);
}

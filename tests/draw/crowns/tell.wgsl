// Hands on the leaves that the crowns keep, so that a test can read them.

@group(0) @binding(0) var<storage, read> shown: array<vec4u>;
@group(0) @binding(1) var<storage, read_write> told: array<vec4u>;

@compute @workgroup_size(64)
fn tell(@builtin(global_invocation_id) at: vec3u) {
  if at.x < arrayLength(&told) { told[at.x] = shown[at.x]; }
}

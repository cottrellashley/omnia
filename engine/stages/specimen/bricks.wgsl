// The bricks of pattern that some looks are made of. `hills.wgsl` in the kit has worked them out beforehand.

@group(3) @binding(0) var brick: texture_3d<f32>;
@group(3) @binding(1) var ranges: texture_3d<f32>;
@group(3) @binding(2) var cells: texture_3d<f32>;
@group(3) @binding(3) var round_again: sampler;

import { LOOKS_OF_GROUNDS, looksBuiltLate } from '../../../kit/looks/cover.ts';
import { drawnLikeLate, numberOfGround } from '../../../kit/looks/grounds.ts';
import { DRAWN, LAID, NOISE, STRIPES } from '../../../kit/shaders/pieces.ts';

const code = (look: number, pixel: number) => `
@group(0) @binding(0) var onto: texture_storage_2d<rgba16float, write>;
@group(0) @binding(1) var second: texture_storage_2d<rgba16float, write>;
@group(0) @binding(2) var round_again: sampler;
@group(0) @binding(3) var brick: texture_3d<f32>;
@group(0) @binding(4) var ranges: texture_3d<f32>;
@group(0) @binding(5) var cells: texture_3d<f32>;
@group(0) @binding(7) var prints: texture_2d_array<f32>;
@group(0) @binding(8) var plates: texture_2d_array<f32>;
struct Asked { middle: vec2f, close: vec2f, further: vec2f, chance: vec2f }
@group(0) @binding(6) var<uniform> asked: Asked;
const PIXEL = ${pixel};
@compute @workgroup_size(8, 8)
fn weigh(@builtin(global_invocation_id) id: vec3u) {
  let from_middle = vec2f(id.xy) * PIXEL;
  let place = asked.middle + from_middle;
  let ground = look_at(${look}u, Spot(place, asked.close + from_middle, place, place, vec2f(PIXEL), 0, 0, PIXEL, asked.chance.x, asked.further, vec2f(0.8, 0.6)));
  textureStore(onto, id.xy, vec4f(ground.colour, ground.ink));
  textureStore(second, id.xy, vec4f(ground.leans, ground.gloss, ground.much));
}
`;
const adapter = (await navigator.gpu.requestAdapter()) as GPUAdapter;
const device = await adapter.requestDevice();
device.addEventListener('uncapturederror', ({ error }) => console.error(error.message));
Object.assign(globalThis, {
  chipIs: `${adapter.info.vendor} ${adapter.info.architecture} ${adapter.info.device} ${adapter.info.description}`,
  async weigh(look: string, pixel: number) {
    const number = numberOfGround(look);
    const looks = drawnLikeLate(number) !== undefined ? looksBuiltLate(number) : LOOKS_OF_GROUNDS;
    const all = [code(number, pixel), ...[LAID, NOISE, STRIPES, DRAWN, looks].map((one) => one.code)].join(
      '\n',
    );
    const module = device.createShaderModule({ code: all });
    const told = (await module.getCompilationInfo()).messages.map(
      ({ message, lineNum }) => `${lineNum}: ${message}`,
    );
    if (told.length > 0) return told.join('\n');
    const pipeline = await device.createComputePipelineAsync({
      layout: 'auto',
      compute: { module, entryPoint: 'weigh' },
    });
    return pipeline.label;
  },
});

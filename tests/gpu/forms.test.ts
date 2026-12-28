import { expect, test } from 'vitest';
import { Forms } from '../../engine/gpu/forms.ts';

/* The ways to draw a pass, some of which come later than the others. The chip is made up. */

type Reads = { readonly of: string; readonly resources: readonly unknown[] };

function made() {
  const device = {
    createRenderPipelineAsync: async ({ label }: { label: string }) => ({
      label,
      getBindGroupLayout: () => label,
    }),
    createBindGroup: ({ layout, entries }: { layout: string; entries: { resource: unknown }[] }): Reads => {
      return { of: layout, resources: entries.map(({ resource }) => resource) };
    },
  };
  const forms = new Forms(device as unknown as GPUDevice);
  const build = (label: string) => forms.build({ label } as GPURenderPipelineDescriptor & { label: string });
  /** What a pass draws with, where it asks for the first of these. */
  const drawnWith = (...labels: readonly string[]) => {
    const set: { pipeline?: string; reads?: Reads } = {};
    const pass = {
      setPipeline({ label }: { label: string }) {
        set.pipeline = label;
      },
      setBindGroup(_: number, reads: Reads) {
        set.reads = reads;
      },
    };
    const isSet = forms.setOn(pass as unknown as GPURenderPassEncoder, ...labels);
    expect(isSet).toBe(set.pipeline !== undefined);
    expect(set.reads?.of).toBe(set.pipeline);
    return set;
  };
  return { forms, build, drawnWith };
}

test('a pass is drawn in the first way that is there', async () => {
  const { forms, build, drawnWith } = made();
  forms.over(1 as never);
  expect(drawnWith('fine', 'plain')).toEqual({});
  await build('plain');
  expect(drawnWith('fine', 'plain').pipeline).toBe('plain');
  await build('fine');
  expect(drawnWith('fine', 'plain').pipeline).toBe('fine');
  expect(drawnWith('plain').pipeline).toBe('plain');
});

test('all ways read the same things, whenever they came', async () => {
  const { forms, build, drawnWith } = made();
  await build('plain');
  forms.over(1 as never, 2 as never);
  await build('fine');
  for (const label of ['plain', 'fine']) expect(drawnWith(label).reads?.resources).toEqual([1, 2]);
  forms.over(3 as never);
  for (const label of ['plain', 'fine']) expect(drawnWith(label).reads?.resources).toEqual([3]);
});

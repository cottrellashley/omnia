/** One way to draw a pass, with what it reads. */
interface Form {
  readonly pipeline: GPURenderPipeline;
  readonly reads: GPUBindGroup;
}

/**
 * The ways to draw one pass, by the labels of their shaders. All of them read the same things, and each may be built later
 * than the others. Until the right one is there, a picture is drawn in one that is.
 */
export class Forms {
  readonly #device: GPUDevice;
  readonly #pipelines = new Map<string, GPURenderPipeline>();
  readonly #forms = new Map<string, Form>();
  #resources: readonly GPUBindingResource[] | undefined;

  constructor(device: GPUDevice) {
    this.#device = device;
  }

  /** Builds one more. */
  async build(how: GPURenderPipelineDescriptor & { readonly label: string }): Promise<void> {
    const pipeline = await this.#device.createRenderPipelineAsync(how);
    this.#pipelines.set(how.label, pipeline);
    this.#bind(how.label, pipeline);
  }

  /** From now on they read these, in the order of their places in the shader. */
  over(...resources: readonly GPUBindingResource[]): void {
    this.#resources = resources;
    for (const [label, pipeline] of this.#pipelines) this.#bind(label, pipeline);
  }

  /** Makes a pass draw in the first of these that is there. Says whether there is one. */
  setOn(pass: GPURenderPassEncoder, ...labels: readonly string[]): boolean {
    const label = labels.find((label) => this.#forms.has(label));
    const form = label === undefined ? undefined : this.#forms.get(label);
    if (!form) return false;
    pass.setPipeline(form.pipeline);
    pass.setBindGroup(0, form.reads);
    return true;
  }

  #bind(label: string, pipeline: GPURenderPipeline): void {
    if (!this.#resources) return;
    const reads = this.#device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: this.#resources.map((resource, binding) => ({ binding, resource })),
    });
    this.#forms.set(label, { pipeline, reads });
  }
}
